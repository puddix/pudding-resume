package handlers

import (
	"bytes"
	"image"
	"image/jpeg"
	"image/png"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAvatarSources(t *testing.T) {
	urls := avatarSources(" 123456@QQ.COM ")
	if len(urls) != 2 || urls[0] != "https://q1.qlogo.cn/g?b=qq&nk=123456&s=100" || urls[1] != avatarSources("123456@qq.com")[1] {
		t.Fatal(urls)
	}
	for _, email := range []string{"name@qq.com", "123456@qq.com.example", "123456@example.com"} {
		urls := avatarSources(email)
		if len(urls) != 1 || !strings.HasPrefix(urls[0], "https://www.gravatar.com/avatar/") || strings.Contains(urls[0], "@") || !strings.Contains(urls[0], "d=404") {
			t.Fatal(urls)
		}
	}
}

func TestFetchAvatar(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/bad":
			w.Write([]byte("<html>"))
		case "/large":
			png.Encode(w, image.NewRGBA(image.Rect(0, 0, 1025, 1)))
		case "/missing":
			w.WriteHeader(http.StatusNotFound)
			fallthrough
		default:
			png.Encode(w, image.NewRGBA(image.Rect(0, 0, 100, 100)))
		}
	}))
	defer server.Close()
	for _, path := range []string{"/bad", "/large", "/missing"} {
		if fetchAvatar(t.Context(), server.Client(), server.URL+path) != nil {
			t.Fatal(path)
		}
	}
	data := fetchAvatar(t.Context(), server.Client(), server.URL)
	if _, err := jpeg.Decode(bytes.NewReader(data)); err != nil {
		t.Fatal(err)
	}
}
