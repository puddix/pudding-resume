package handlers

import (
	"encoding/json"
	"fmt"
	"github.com/gin-gonic/gin"
	"strings"
)

type AiServiceRequest struct {
	Task     string `json:"task,omitempty"`
	Language string `json:"language,omitempty"`
	Prompt   string `json:"prompt" binding:"required"`
	// Optional AI config for unauthenticated users (guest mode)
	Pudding *puddingQuote `json:"pudding,omitempty"`
	ApiUrl  string        `json:"api_url,omitempty"`
	ApiKey  string        `json:"api_key,omitempty"`
	Model   string        `json:"model,omitempty"`
}

type AiServiceResponse struct {
	ResumeData json.RawMessage `json:"resume_data"`
}

type TranslateResumeRequest struct {
	ResumeData json.RawMessage `json:"resume_data" binding:"required"`
	// Optional AI config for unauthenticated users (guest mode)
	Pudding *puddingQuote `json:"pudding,omitempty"`
	ApiUrl  string        `json:"api_url,omitempty"`
	ApiKey  string        `json:"api_key,omitempty"`
	Model   string        `json:"model,omitempty"`
}

type translateResumeStreamEvent struct {
	Type          string          `json:"type"`
	Stage         string          `json:"stage,omitempty"`
	Message       string          `json:"message,omitempty"`
	Progress      int             `json:"progress,omitempty"`
	ReceivedChars int             `json:"received_chars,omitempty"`
	ResumeData    json.RawMessage `json:"resume_data,omitempty"`
}

type resolvedAIConfig struct {
	PuddingTransactionID string
	ApiURL               string
	ApiKey               string
	Model                string
	SystemPrompt         string
	Provider             string
}

func validateCustomAIConfig(apiUrl, apiKey, model string, requireModel bool) error {
	if strings.TrimSpace(apiUrl) == "" {
		return fmt.Errorf("请先配置 API 地址")
	}
	if strings.TrimSpace(apiKey) == "" {
		return fmt.Errorf("请先配置 API Key")
	}
	if requireModel && strings.TrimSpace(model) == "" {
		return fmt.Errorf("请先配置模型名称")
	}
	return nil
}

func extractAIConfig(_ *gin.Context, reqApiUrl, reqApiKey, reqModel string) (resolvedAIConfig, error) {
	reqApiUrl = strings.TrimSpace(reqApiUrl)
	reqApiKey = strings.TrimSpace(reqApiKey)
	reqModel = strings.TrimSpace(reqModel)

	// Prefer the latest request configuration so local debounced saves cannot be
	// overwritten by an older cloud value.
	if err := validateCustomAIConfig(reqApiUrl, reqApiKey, reqModel, true); err != nil {
		return resolvedAIConfig{}, err
	}
	return resolvedAIConfig{
		ApiURL:   reqApiUrl,
		ApiKey:   reqApiKey,
		Model:    reqModel,
		Provider: detectAIProvider(reqApiUrl, reqModel),
	}, nil
}
