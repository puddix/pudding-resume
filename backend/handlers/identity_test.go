//go:build cgo

package handlers

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"

	"github.com/fxamacker/cbor/v2"
	"github.com/gin-gonic/gin"
	"golang.org/x/oauth2"
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"pudding-resume-backend/config"
	"pudding-resume-backend/database"
	"pudding-resume-backend/models"
	"pudding-resume-backend/utils"
)

func identityTestRouter(t *testing.T) (*gin.Engine, models.UUID) {
	t.Helper()
	old := database.DB
	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatal(err)
	}
	pool, _ := db.DB()
	pool.SetMaxOpenConns(1)
	database.DB = db
	t.Cleanup(func() { database.DB = old; pool.Close() })
	if err = db.AutoMigrate(&models.User{}, &models.UserIdentity{}, &models.UserPasskey{}, &models.AuthFlow{}); err != nil {
		t.Fatal(err)
	}
	id := models.NewUUID()
	if err = db.Create(&models.User{ID: id, Email: "test@example.org", Username: "Test"}).Error; err != nil {
		t.Fatal(err)
	}
	r := gin.New()
	user := r.Group("/api/user", func(c *gin.Context) { c.Set("userID", string(id)) })
	RegisterIdentityRoutes(r.Group("/api/auth"), user, &config.Config{JWTSecret: "test", GitHubEnabled: true, GitHubOrigin: "https://example.org", PasskeyEnabled: true, PasskeyRPID: "example.org", PasskeyRPName: "Test", PasskeyOrigin: "https://example.org"})
	return r, id
}

func TestUnlinkPasswordVerification(t *testing.T) {
	r, id := identityTestRouter(t)
	link := models.UserIdentity{ID: models.NewUUID(), UserID: id, Provider: "github", Subject: "123"}
	if err := database.DB.Create(&link).Error; err != nil {
		t.Fatal(err)
	}
	remove := func(password string, want int) {
		w := httptest.NewRecorder()
		body, _ := json.Marshal(gin.H{"password": password})
		r.ServeHTTP(w, httptest.NewRequest("DELETE", "/api/user/identities/"+string(link.ID), bytes.NewReader(body)))
		if w.Code != want {
			t.Fatalf("remove: %d %s", w.Code, w.Body)
		}
	}
	remove("", 403)
	hash, err := utils.HashPassword("correct")
	if err != nil {
		t.Fatal(err)
	}
	if err := database.DB.Model(&models.User{}).Where("id = ?", id).Update("password", hash).Error; err != nil {
		t.Fatal(err)
	}
	remove("wrong", 403)
	remove("correct", 200)
}

func TestPasskeyRoundTrip(t *testing.T) {
	r, id := identityTestRouter(t)
	post := func(path string, body any, status int) []byte {
		t.Helper()
		data, _ := json.Marshal(body)
		req := httptest.NewRequest(http.MethodPost, "/api/"+path, bytes.NewReader(data))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", "https://example.org")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		if w.Code != status {
			t.Fatalf("%s: %d %s", path, w.Code, w.Body)
		}
		return w.Body.Bytes()
	}
	begin := func(prefix, kind string) (string, []byte) {
		var flow struct {
			ID      string
			Options struct{ PublicKey struct{ Challenge string } }
		}
		if err := json.Unmarshal(post(prefix+"/passkey/start", nil, 200), &flow); err != nil {
			t.Fatal(err)
		}
		client, _ := json.Marshal(gin.H{"type": "webauthn." + kind, "origin": "https://example.org", "challenge": flow.Options.PublicKey.Challenge})
		return prefix + "/passkey/finish/" + flow.ID, client
	}
	// Simulate a discoverable ES256 authenticator with user verification.
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	cose, err := cbor.Marshal(map[int]any{1: 2, 3: -7, -1: 1, -2: key.X.FillBytes(make([]byte, 32)), -3: key.Y.FillBytes(make([]byte, 32))})
	if err != nil {
		t.Fatal(err)
	}
	rp := sha256.Sum256([]byte("example.org"))
	raw := []byte("credential")
	enc := base64.RawURLEncoding.EncodeToString
	credential := gin.H{"id": enc(raw), "rawId": enc(raw), "type": "public-key"}
	path, client := begin("user", "create")
	data := append(rp[:], 0x45, 0, 0, 0, 0)
	data = append(data, make([]byte, 16)...)
	data = append(data, 0, byte(len(raw)))
	data = append(append(data, raw...), cose...)
	att, err := cbor.Marshal(gin.H{"fmt": "none", "attStmt": gin.H{}, "authData": data})
	if err != nil {
		t.Fatal(err)
	}
	credential["response"] = gin.H{"clientDataJSON": enc(client), "attestationObject": enc(att)}
	post(path, credential, 200)
	post(path, credential, 400)
	path, client = begin("auth", "get")
	data = append(rp[:], 5, 0, 0, 0, 1)
	hash := sha256.Sum256(client)
	message := sha256.Sum256(append(data, hash[:]...))
	signature, err := ecdsa.SignASN1(rand.Reader, key, message[:])
	if err != nil {
		t.Fatal(err)
	}
	credential["response"] = gin.H{"clientDataJSON": enc(client), "authenticatorData": enc(data), "signature": enc(signature), "userHandle": enc([]byte(id))}
	if !bytes.Contains(post(path, credential, 200), []byte(`"token":"`)) {
		t.Fatal("missing login token")
	}
	post(path, credential, 400)

	keyID := models.NewUUID()
	if err := database.DB.Model(&models.UserPasskey{}).Where("user_id = ?", id).Update("id", keyID).Error; err != nil {
		t.Fatal(err)
	}
	unlink := func(target models.UUID, counter byte, want int) {
		path := "user/identities/" + string(target)
		var flow struct {
			ID      string
			Options struct{ PublicKey struct{ Challenge string } }
		}
		if err := json.Unmarshal(post(path+"/verify", nil, 200), &flow); err != nil {
			t.Fatal(err)
		}
		client, _ := json.Marshal(gin.H{"type": "webauthn.get", "origin": "https://example.org", "challenge": flow.Options.PublicKey.Challenge})
		data := append(rp[:], 5, 0, 0, 0, counter)
		hash := sha256.Sum256(client)
		message := sha256.Sum256(append(data, hash[:]...))
		signature, err := ecdsa.SignASN1(rand.Reader, key, message[:])
		if err != nil {
			t.Fatal(err)
		}
		credential["response"] = gin.H{"clientDataJSON": enc(client), "authenticatorData": enc(data), "signature": enc(signature), "userHandle": enc([]byte(id))}
		payload, _ := json.Marshal(credential)
		for _, status := range []int{want, 403} {
			req := httptest.NewRequest("DELETE", "/api/"+path+"?challenge="+flow.ID, bytes.NewReader(payload))
			req.Header.Set("Origin", "https://example.org")
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			if w.Code != status {
				t.Fatalf("unlink: want %d got %d %s", status, w.Code, w.Body)
			}
		}
	}
	unlink(keyID, 2, 409)
	link := models.UserIdentity{ID: models.NewUUID(), UserID: id, Provider: "github", Subject: "123"}
	if err := database.DB.Create(&link).Error; err != nil {
		t.Fatal(err)
	}
	unlink(link.ID, 3, 200)
}

type githubTransport func(*http.Request) (*http.Response, error)

func (f githubTransport) RoundTrip(req *http.Request) (*http.Response, error) { return f(req) }

func TestGitHubExplicitLink(t *testing.T) {
	r, id := identityTestRouter(t)
	client := &http.Client{Transport: githubTransport(func(req *http.Request) (*http.Response, error) {
		var body string
		switch req.URL.Path {
		case "/login/oauth/access_token":
			if req.FormValue("code_verifier") == "" {
				t.Fatal("missing PKCE verifier")
			}
			body = `{"access_token":"test","token_type":"bearer"}`
		case "/user":
			body = `{"id":123,"login":"developer"}`
		case "/user/emails":
			body = `[{"email":"Test@example.org","primary":true,"verified":true}]`
		default:
			t.Fatal(req.URL)
		}
		return &http.Response{StatusCode: 200, Header: http.Header{"Content-Type": []string{"application/json"}}, Body: io.NopCloser(strings.NewReader(body))}, nil
	})}
	run := func(prefix, want string) {
		req := httptest.NewRequest("POST", "/api/"+prefix+"/github/start", nil)
		req.Header.Set("Origin", "https://example.org")
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		var start struct{ URL string }
		if err := json.Unmarshal(w.Body.Bytes(), &start); err != nil {
			t.Fatal(err)
		}
		u, err := url.Parse(start.URL)
		if err != nil || u.Query().Get("code_challenge_method") != "S256" || u.Query().Get("scope") != "user:email" {
			t.Fatal(start)
		}
		cookie := w.Result().Cookies()[0]
		callback := func(state, expected string) {
			req = httptest.NewRequest("GET", githubPath+"?code=test&state="+state, nil)
			req.AddCookie(cookie)
			req = req.WithContext(context.WithValue(req.Context(), oauth2.HTTPClient, client))
			w = httptest.NewRecorder()
			r.ServeHTTP(w, req)
			if w.Code != 303 || !strings.HasSuffix(w.Header().Get("Location"), "github="+expected) {
				t.Fatalf("want %s, got %d %s", expected, w.Code, w.Header().Get("Location"))
			}
		}
		callback("wrong", "failed")
		callback(u.Query().Get("state"), want)
		callback(u.Query().Get("state"), "failed")
	}
	run("auth", "existing")
	run("user", "linked")
	var link models.UserIdentity
	if database.DB.First(&link).Error != nil || link.UserID != id || link.Subject != "123" {
		t.Fatal("missing explicit link")
	}
	run("auth", "success")
}

func TestRenameOwnPasskey(t *testing.T) {
	r, uid := identityTestRouter(t)
	key := models.UserPasskey{ID: models.NewUUID(), UserID: uid, CredentialHash: "abc", Credential: "secret"}
	if err := database.DB.Create(&key).Error; err != nil {
		t.Fatal(err)
	}
	rename := func(id models.UUID, name string, want int) {
		body, _ := json.Marshal(gin.H{"name": name})
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("PUT", "/api/user/passkeys/"+string(id), bytes.NewReader(body)))
		if w.Code != want {
			t.Fatalf("rename: %d %s", w.Code, w.Body)
		}
	}
	rename(key.ID, "  ", 400)
	rename(key.ID, strings.Repeat("a", 41), 400)
	rename(key.ID, "  Laptop ", 200)
	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest("GET", "/api/user/identities", nil))
	if !strings.Contains(w.Body.String(), `"name":"Laptop"`) || strings.Contains(w.Body.String(), "secret") {
		t.Fatal(w.Body)
	}
	if err := database.DB.Model(&key).Update("user_id", models.NewUUID()).Error; err != nil {
		t.Fatal(err)
	}
	rename(key.ID, "Other", 404)
}
