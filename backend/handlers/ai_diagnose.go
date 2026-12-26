package handlers

import (
	"context"
	"encoding/json"
	"fmt"
	"github.com/gin-gonic/gin"
	"net/http"
	"strings"
	"time"
)

type DiagnoseRequest struct {
	Content  string `json:"content" binding:"required"`
	Language string `json:"language,omitempty"` // "zh-CN" or "en-US"
	// Optional AI config for unauthenticated users (guest mode)
	Pudding *puddingQuote `json:"pudding,omitempty"`
	ApiUrl  string        `json:"api_url,omitempty"`
	ApiKey  string        `json:"api_key,omitempty"`
	Model   string        `json:"model,omitempty"`
}

type DiagnoseItem struct {
	ID            string `json:"id"`
	OriginalText  string `json:"original_text"`
	Suggestion    string `json:"suggestion"`
	Replacement   string `json:"replacement,omitempty"`
	Severity      string `json:"severity"`   // high | medium | low
	IssueType     string `json:"issue_type"` // overclaim | vague | no_metric | empty_word | weak
	SectionModule string `json:"section_module"`
}

type DiagnoseResponse struct {
	Items []DiagnoseItem `json:"items"`
}

func isEnglishLanguage(language string) bool {
	normalized := strings.ToLower(strings.TrimSpace(language))
	return strings.HasPrefix(normalized, "en")
}

func diagnoseInvalidContentMessage(language string) string {
	if isEnglishLanguage(language) {
		return "Please provide valid resume content"
	}
	return "请提供有效的简历内容"
}

func diagnoseContentTooShortMessage(language string) string {
	if isEnglishLanguage(language) {
		return "The resume content is too short to diagnose"
	}
	return "简历内容过短，无法进行诊断"
}

func diagnoseAIErrorMessage(language string, err error) string {
	if isEnglishLanguage(language) {
		return fmt.Sprintf("AI diagnosis failed: %v", err)
	}
	return fmt.Sprintf("AI 诊断失败: %v", err)
}

func diagnoseParseErrorMessage(language string, err error) string {
	if isEnglishLanguage(language) {
		return fmt.Sprintf("Failed to parse AI diagnosis result: %v", err)
	}
	return fmt.Sprintf("解析 AI 诊断结果失败: %v", err)
}

func diagnoseUserPrompt(language string, content string) string {
	if isEnglishLanguage(language) {
		return "Analyze the following resume content and return expression issues in English:\n\n" + content
	}
	return "请分析以下简历内容中的表达问题：\n\n" + content
}

func parseDiagnosis(content []byte) ([]DiagnoseItem, error) {
	var items []DiagnoseItem
	if err := json.Unmarshal(content, &items); err != nil || items == nil {
		if err == nil {
			err = fmt.Errorf("invalid diagnosis")
		}
		return nil, err
	}

	replaceableItems := make([]DiagnoseItem, 0, len(items))
	for _, item := range items {
		if strings.TrimSpace(item.OriginalText) == "" || strings.TrimSpace(item.Replacement) == "" {
			continue
		}
		replaceableItems = append(replaceableItems, item)
	}

	if len(items) > 0 && len(replaceableItems) == 0 {
		return nil, fmt.Errorf("diagnosis missing original_text or replacement")
	}
	return replaceableItems, nil
}

func DiagnoseResume(c *gin.Context) {
	var req DiagnoseRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, diagnoseInvalidContentMessage(req.Language))
		return
	}

	if len(strings.TrimSpace(req.Content)) < 10 {
		respondError(c, http.StatusBadRequest, diagnoseContentTooShortMessage(req.Language))
		return
	}

	cfg, payment := beginAI(c, "diagnose", req.Pudding, req.ApiUrl, req.ApiKey, req.Model, len(req.Content))
	if payment == nil {
		return
	}
	defer payment.settle(false)

	// Setup SSE response
	c.Writer.Header().Set("Content-Type", "text/event-stream")
	c.Writer.Header().Set("Cache-Control", "no-cache")
	c.Writer.Header().Set("Connection", "keep-alive")
	c.Writer.Header().Set("X-Accel-Buffering", "no") // 禁用 nginx 缓冲
	c.Writer.WriteHeader(http.StatusOK)

	flusher, ok := c.Writer.(http.Flusher)
	if !ok {
		respondError(c, http.StatusInternalServerError, "服务器不支持流式响应")
		return
	}

	// 发送 SSE 事件的辅助函数
	sendSSE := func(typ string, data interface{}) {
		jsonData, _ := json.Marshal(data)
		fmt.Fprintf(c.Writer, "event: %s\ndata: %s\n\n", typ, string(jsonData))
		flusher.Flush()
	}

	// 发送错误 SSE 事件的辅助函数
	sendError := func(message string) {
		sendSSE("error", map[string]string{"message": message})
	}

	startedAt := time.Now()

	// 创建可取消的 context，客户端断开时取消上游 AI 请求
	ctx, cancel := context.WithCancel(c.Request.Context())

	// 心跳 goroutine：每 15 秒发送 SSE 注释保活
	heartbeatDone := make(chan struct{})
	go func() {
		defer close(heartbeatDone)
		ticker := time.NewTicker(15 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				fmt.Fprintf(c.Writer, ": heartbeat\n\n")
				flusher.Flush()
			}
		}
	}()

	// 清理：先取消 context（让心跳 goroutine 退出），再等待 goroutine 结束
	defer func() {
		cancel()
		<-heartbeatDone
	}()

	// 流式调用 AI
	result, err := callAiApiStream(
		ctx,
		cfg.ApiURL, cfg.ApiKey, cfg.Model,
		livePrompt(localizedPromptKey("diagnose", req.Language)),
		diagnoseUserPrompt(req.Language, req.Content),
		90,
		func(accumulated string) {
			// 每收到新的文本片段，推送进度事件
			select {
			case <-ctx.Done():
				return
			default:
			}
			sendSSE("progress", map[string]string{"text": accumulated})
		},
	)

	err = payment.publicError(err)
	recordAIUsage(c, "diagnose", cfg, result.Usage, err == nil, err, time.Since(startedAt))

	if err != nil {
		if ctx.Err() != nil {
			return
		}
		sendError(diagnoseAIErrorMessage(req.Language, err))
		return
	}

	replaceableItems, err := parseDiagnosis(result.Content)
	if err != nil {
		sendError(diagnoseParseErrorMessage(req.Language, err))
		return
	}
	// 为每项生成唯一 ID
	for i := range replaceableItems {
		replaceableItems[i].ID = fmt.Sprintf("diag-%d", time.Now().UnixNano()+int64(i))
	}

	// 发送最终结果
	if !payment.complete(c) {
		sendError("布丁结算失败，请重试")
		return
	}
	sendSSE("result", DiagnoseResponse{Items: replaceableItems})
}

// --- 文本润色相关类型 ---
