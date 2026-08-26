package handlers

import "testing"

func TestGenerateResumeJSONUsesLongRunningTimeout(t *testing.T) {
	var receivedTimeout int
	var receivedMaxTokens int
	caller := func(_, _, _, _, _ string, timeoutSeconds int, maxTokens int) (aiAPIResult, error) {
		receivedTimeout = timeoutSeconds
		receivedMaxTokens = maxTokens
		return aiAPIResult{Content: []byte(`{"personalInfo":{}}`)}, nil
	}

	_, err := generateResumeJSON(resolvedAIConfig{
		ApiURL:       "https://example.com/v1",
		ApiKey:       "key",
		Model:        "model",
		SystemPrompt: "system",
	}, "resume content", caller)
	if err != nil {
		t.Fatalf("generateResumeJSON returned error: %v", err)
	}
	if receivedTimeout != resumeGenerationTimeoutSeconds {
		t.Fatalf("timeout = %d seconds, want %d", receivedTimeout, resumeGenerationTimeoutSeconds)
	}
	if receivedTimeout <= 30 {
		t.Fatalf("resume generation timeout must exceed the former 30-second limit, got %d", receivedTimeout)
	}
	if receivedMaxTokens != resumeGenerationMaxTokens {
		t.Fatalf("max tokens = %d, want %d", receivedMaxTokens, resumeGenerationMaxTokens)
	}
	if receivedMaxTokens <= 4096 {
		t.Fatalf("resume generation token budget must exceed the former 4096-token limit, got %d", receivedMaxTokens)
	}
}
