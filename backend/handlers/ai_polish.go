package handlers

import (
	"encoding/json"
	"fmt"
	"github.com/gin-gonic/gin"
	"net/http"
	"strings"
	"time"
)

type PolishRequest struct {
	Text          string `json:"text" binding:"required"`
	SectionModule string `json:"section_module,omitempty"`
	// Optional AI config for unauthenticated users (guest mode)
	Pudding *puddingQuote `json:"pudding,omitempty"`
	ApiUrl  string        `json:"api_url,omitempty"`
	ApiKey  string        `json:"api_key,omitempty"`
	Model   string        `json:"model,omitempty"`
}

type PolishResponse struct {
	Text string `json:"text"`
}

func validPolish(raw []byte) bool {
	text := strings.TrimSpace(string(raw))
	return text != "" && !((strings.HasPrefix(text, "{") || strings.HasPrefix(text, "[")) && json.Valid(raw))
}

func normalizePolishMeaning(text string) string {
	return strings.Join(strings.Fields(strings.TrimSpace(text)), "")
}

func polishUserMessage(text, section string) string {
	userMessage := "请优化以下简历文本：\n\n" + text
	if strings.TrimSpace(section) != "" {
		userMessage = "[模块：" + section + "]\n" + userMessage
	}

	return userMessage
}

// PolishText handles POST /api/ai/polish (AuthOptional)
// 对单段简历长文本进行 AI 润色优化，输入输出均为 Markdown 纯文本。
func PolishText(c *gin.Context) {
	var req PolishRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		respondError(c, http.StatusBadRequest, "请提供有效的文本内容")
		return
	}

	if len(strings.TrimSpace(req.Text)) < 5 {
		respondError(c, http.StatusBadRequest, "文本内容过短，请至少输入 5 个字符")
		return
	}

	cfg, payment := beginAI(c, "polish", req.Pudding, req.ApiUrl, req.ApiKey, req.Model, len(req.Text)+len(req.SectionModule))
	if payment == nil {
		return
	}
	defer payment.settle(false)

	// 构造用户消息：附带模块类型上下文
	userMessage := polishUserMessage(req.Text, req.SectionModule)

	// 调用 AI（润色文本可能较长，超时设为 60 秒）
	startedAt := time.Now()
	result, err := callAiApi(cfg.ApiURL, cfg.ApiKey, cfg.Model, livePrompt("polish"), userMessage, 60)
	err = payment.publicError(err)
	recordAIUsage(c, "polish", cfg, result.Usage, err == nil, err, time.Since(startedAt))
	if err != nil {
		respondError(c, http.StatusInternalServerError, fmt.Sprintf("AI 润色失败: %v", err))
		return
	}

	// AI 返回纯文本，去除可能的代码块包裹并 trim
	polishedText := strings.TrimSpace(stripJSONCodeBlock(string(result.Content)))

	if !validPolish([]byte(polishedText)) {
		respondError(c, http.StatusInternalServerError, "AI 返回的内容为空或格式错误，请重试")
		return
	}

	if normalizePolishMeaning(polishedText) == normalizePolishMeaning(req.Text) {
		polishedText = strings.TrimSpace(req.Text)
	}

	if !payment.complete(c) {
		respondError(c, 500, "布丁结算失败，请重试")
		return
	}
	c.JSON(http.StatusOK, PolishResponse{Text: polishedText})
}
