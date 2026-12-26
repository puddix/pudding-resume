package handlers

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type promptPreview struct {
	Content  string `json:"content"`
	Input    string `json:"input"`
	Job      string `json:"job"`
	Section  string `json:"section"`
	Official bool   `json:"official"`
	ApiURL   string `json:"api_url"`
	ApiKey   string `json:"api_key"`
	Model    string `json:"model"`
}

type previewCall struct {
	message string
	timeout int
	tokens  int
	stream  bool
	valid   func([]byte) bool
}

func (p promptPreview) prepare(key string) (previewCall, bool) {
	length := len(strings.TrimSpace(p.Input))
	switch key {
	case "polish":
		return previewCall{polishUserMessage(p.Input, p.Section), 60, 4096, false, validPolish}, length >= 5
	case "translate":
		original := json.RawMessage(p.Input)
		projection, err := buildResumeTranslationProjection(original)
		if err != nil || !strings.HasPrefix(strings.TrimSpace(p.Input), "{") {
			return previewCall{}, false
		}
		return previewCall{translationUserMessage(string(projection)), 120, 8192, true, func(raw []byte) bool {
			_, err := mergeResumeTranslation(original, projection, raw)
			return err == nil
		}}, true
	case "ats-zh", "ats-en":
		resume := atsResume(json.RawMessage(p.Input))
		if resume == nil || len(strings.TrimSpace(p.Job)) < 20 {
			return previewCall{}, false
		}
		compact, _ := json.Marshal(resume)
		return previewCall{atsUserMessage(string(compact), p.Job), 150, 3072, true, func(raw []byte) bool {
			_, err := parseAtsAnalysisResult(raw)
			return err == nil
		}}, true
	case "diagnose-zh", "diagnose-en":
		lang := strings.TrimPrefix(key, "diagnose-")
		return previewCall{diagnoseUserPrompt(lang, p.Input), 90, 8192, true, func(raw []byte) bool {
			_, err := parseDiagnosis(raw)
			return err == nil
		}}, length >= 10
	case "generate", "import-zh", "import-en":
		return previewCall{resumeUserMessage(key, p.Input), resumeGenerationTimeoutSeconds, resumeGenerationMaxTokens, false, validGeneratedResume}, length >= 5
	}
	return previewCall{}, false
}

// Admin previews never enter the wallet or user usage pipeline, or persist sample resumes.
func PreviewAIPrompt(c *gin.Context) {
	d, ok := findPrompt(c.Param("key"))
	if !ok {
		respondError(c, 404, "未知提示词")
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 512<<10)
	var req promptPreview
	if c.ShouldBindJSON(&req) != nil || !validPrompt(req.Content) || len(req.Input)+len(req.Job)+len(req.Section) > 256<<10 {
		respondError(c, 400, "请检查提示词和测试内容")
		return
	}
	call, ok := req.prepare(d.Key)
	if !ok {
		respondError(c, 400, "测试内容过短或格式无效，请检查简历和岗位描述")
		return
	}
	var cfg resolvedAIConfig
	if req.Official {
		if req.ApiURL != "" || req.ApiKey != "" || req.Model != "" {
			respondError(c, 400, "官方测试不能覆盖模型配置")
			return
		}
		cfg, ok = officialConfig()
		if !ok {
			respondError(c, 503, "官方 AI 尚未启用")
			return
		}
	} else {
		var err error
		cfg, err = extractAIConfig(c, req.ApiURL, req.ApiKey, req.Model)
		if err != nil {
			respondError(c, 400, err.Error())
			return
		}
	}
	system := d.compose(req.Content)
	started := time.Now()
	var result aiAPIResult
	var err error
	if call.stream {
		ctx, cancel := context.WithTimeout(c.Request.Context(), time.Duration(call.timeout)*time.Second)
		defer cancel()
		result, err = callAiApiStreamWithMaxTokens(ctx, cfg.ApiURL, cfg.ApiKey, cfg.Model, system, call.message, call.timeout, call.tokens, func(string) {})
	} else {
		result, err = callAiApiWithMaxTokens(cfg.ApiURL, cfg.ApiKey, cfg.Model, system, call.message, call.timeout, call.tokens)
	}
	if err != nil {
		respondError(c, 502, "模型调用失败，请检查服务配置或稍后重试")
		return
	}
	c.JSON(200, gin.H{"output": string(result.Content), "valid": call.valid(result.Content),
		"latency_ms": time.Since(started).Milliseconds(), "total_tokens": result.Usage.TotalTokens,
		"usage_known": result.Usage.Status == "known", "model": cfg.Model})
}
