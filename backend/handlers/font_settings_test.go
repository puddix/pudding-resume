package handlers

import "testing"

func TestNormalizeFontCDNBaseURL(t *testing.T) {
	tests := []struct {
		name  string
		input string
		want  string
		valid bool
	}{
		{name: "empty disables CDN", input: " ", want: "", valid: true},
		{name: "trims trailing slash", input: "https://cdn.example.com/fonts///", want: "https://cdn.example.com/fonts", valid: true},
		{name: "allows HTTP", input: "http://cdn.example.com", want: "http://cdn.example.com", valid: true},
		{name: "rejects missing scheme", input: "cdn.example.com/fonts", valid: false},
		{name: "rejects query", input: "https://cdn.example.com/fonts?v=1", valid: false},
		{name: "rejects credentials", input: "https://user:pass@cdn.example.com/fonts", valid: false},
		{name: "rejects out of range port", input: "https://cdn.example.com:99999/fonts", valid: false},
		{name: "rejects whitespace", input: "https://cdn.example.com/font files", valid: false},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			got, err := normalizeFontCDNBaseURL(test.input)
			if test.valid {
				if err != nil || got != test.want {
					t.Fatalf("normalizeFontCDNBaseURL(%q) = %q, %v, want %q", test.input, got, err, test.want)
				}
				return
			}
			if err == nil {
				t.Fatalf("normalizeFontCDNBaseURL(%q) unexpectedly succeeded with %q", test.input, got)
			}
		})
	}
}
