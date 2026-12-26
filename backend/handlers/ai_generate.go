package handlers

import (
	"encoding/json"
	"fmt"
	"github.com/gin-gonic/gin"
	"net/http"
	"strings"
	"time"
)

const (
	resumeGenerationTimeoutSeconds = 180
	resumeGenerationMaxTokens      = 8192
)

type resumeGenerationCaller func(apiBaseURL, apiKey, model, systemPrompt, userMessage string, timeoutSeconds int, maxTokens int) (aiAPIResult, error)

func generateResumeJSON(cfg resolvedAIConfig, prompt string, caller resumeGenerationCaller) (aiAPIResult, error) {
	return caller(
		cfg.ApiURL,
		cfg.ApiKey,
		cfg.Model,
		cfg.SystemPrompt,
		prompt,
		resumeGenerationTimeoutSeconds,
		resumeGenerationMaxTokens,
	)
}

func resumeUserMessage(key, content string) string {
	switch key {
	case "import-en":
		return "Resume text:\n" + content
	case "import-zh":
		return "简历文本内容：\n" + content
	default:
		return "请根据以下描述生成简历 JSON：\n" + content
	}
}

func validGeneratedResume(raw []byte) bool {
	var resume struct {
		PersonalInfo map[string]json.RawMessage `json:"personalInfo"`
	}
	return json.Unmarshal(raw, &resume) == nil && resume.PersonalInfo != nil
}

// AiService handles generation and text import with the same billing code.
func AiService(c *gin.Context) {
	var req AiServiceRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, "请提供有效的描述信息")
		return
	}

	if len(strings.TrimSpace(req.Prompt)) < 5 {
		respondError(c, http.StatusBadRequest, "描述信息过短，请至少输入 5 个字符")
		return
	}

	key := "generate"
	if req.Task == "import" {
		key = localizedPromptKey("import", req.Language)
	} else if req.Task != "" && req.Task != "generate" {
		respondError(c, 400, "未知简历任务")
		return
	}
	cfg, payment := beginAI(c, "service", req.Pudding, req.ApiUrl, req.ApiKey, req.Model, len(req.Prompt))
	if payment == nil {
		return
	}
	defer payment.settle(false)

	cfg.SystemPrompt = livePrompt(key)
	startedAt := time.Now()
	result, err := generateResumeJSON(cfg, resumeUserMessage(key, req.Prompt), callAiApiWithMaxTokens)
	err = payment.publicError(err)
	recordAIUsage(c, "service", cfg, result.Usage, err == nil, err, time.Since(startedAt))
	if err != nil {
		respondError(c, http.StatusInternalServerError, fmt.Sprintf("AI 调用失败: %v", err))
		return
	}

	if !validGeneratedResume(result.Content) {
		respondError(c, http.StatusInternalServerError, "AI 返回的数据格式无效，请重试")
		return
	}

	if !payment.complete(c) {
		respondError(c, 500, "布丁结算失败，请重试")
		return
	}
	c.JSON(http.StatusOK, AiServiceResponse{
		ResumeData: json.RawMessage(result.Content),
	})
}

// TranslateResumeToEnglish handles POST /api/ai/translate-resume (AuthOptional).
// It translates the provided resume JSON and returns the translated JSON without saving it.
