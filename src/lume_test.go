package main

import (
	"context"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
)

func TestRoutes(t *testing.T) {
	for _, raw := range []string{"http://127.0.0.1/filmes/online/a", "https://evil.com/filmes/online/a", "https://www.redecanaishd.win/filmes/online/../admin", "https://www.redecanaishd.win:99/series/online/1"} {
		if route(url.Values{"op": {"detail"}, "url": {raw}}) != "" {
			t.Fatal(raw)
		}
	}
	for _, p := range []string{"/catalog?op=home", "/src/lume.go", "/../index.html", "/VERSION"} {
		req := httptest.NewRequest("GET", home+p[1:], nil)
		res := httptest.NewRecorder()
		serve(res, req)
		if res.Code < 400 {
			t.Fatal(p)
		}
	}
}

func TestPluginGuard(t *testing.T) {
	for _, origin := range []string{"", "https://invalid.example"} {
		req := httptest.NewRequest("POST", home+"plugins?op=install", nil)
		req.Header.Set("X-Lume", "1")
		req.Header.Set("X-Lume-Confirm", "trusted")
		req.Header.Set("Origin", origin)
		res := httptest.NewRecorder()
		serve(res, req)
		if res.Code != 403 {
			t.Fatal(res.Code)
		}
	}
}

func TestAccountEndpoints(t *testing.T) {
	for service, domain := range map[string]string{"anilist": "graphql.anilist.co", "mal": "api.myanimelist.net", "simkl": "api.simkl.com", "subtitles": "api.opensubtitles.com", "subtitleFile": "api.opensubtitles.com"} {
		q := accountQuery{Service: service, User: "fixture", Token: "session-test", Key: "key-test", FileID: 1}
		req, err := accountRequest(context.Background(), q)
		if err != nil || req.URL.Host != domain || req.URL.Scheme != "https" || strings.Contains(req.URL.String(), "session-test") {
			t.Fatalf("erro em %s", service)
		}
	}
	if _, err := accountRequest(context.Background(), accountQuery{Service: "https://example.org"}); err == nil {
		t.Fatal("serviço inválido aceito")
	}
}
