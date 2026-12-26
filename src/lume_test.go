package main

import (
	"net/http/httptest"
	"net/url"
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
