// SPDX-License-Identifier: GPL-3.0
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

var host = "127.0.0.1:17642"
var home = "http://" + host + "/"

const base = "https://www.redecanaishd.win"

var site = regexp.MustCompile(`^(www\.)?redecanaishd\.(center|win|diy)$`)
var pathRE = regexp.MustCompile(`^/(filmes|series)/online/[A-Za-z0-9_./%-]+$`)
var digits = regexp.MustCompile(`^[0-9]{1,10}$`)
var assets = regexp.MustCompile(`^/(index\.html|app\.js|cloudstream\.js|menus\.js|core\.js|bridge\.js|queue\.js|repositories\.js|cinema\.css|hls\.light\.min\.js|media/([1-4]\.(mp4|jpg)|posters\.png))$`)
var alive atomic.Int64

func allowed(u *url.URL) bool {
	return u.Scheme == "https" && u.User == nil && site.MatchString(u.Host)
}

var client = &http.Client{Timeout: 18 * time.Second, CheckRedirect: func(r *http.Request, prev []*http.Request) error {
	if len(prev) > 5 || !allowed(r.URL) {
		return fmt.Errorf("destino inválido")
	}
	return nil
}}

func route(q url.Values) string {
	page := q.Get("page")
	if !digits.MatchString(page) {
		page = "1"
	}
	args := url.Values{"app": {"videobox"}, "module": {"video"}, "controller": {"index"}, "page": {page}, "genre": {""}, "year": {""}}
	switch q.Get("op") {
	case "home":
		return base + "/"
	case "detail":
		u, err := url.Parse(q.Get("url"))
		if err != nil || !allowed(u) || !pathRE.MatchString(u.Path) || strings.Contains(u.Path, "..") {
			return ""
		}
		return "https://" + u.Host + u.EscapedPath()
	case "list":
		kind := q.Get("kind")
		if kind != "filmes" && kind != "series" {
			return ""
		}
		args.Set("type", kind)
		args.Set("do", "filterContent")
		args.Set("audio", "")
		args.Set("sort", "altas")
	case "search":
		term := q.Get("q")
		if len(term) < 2 || len(term) > 160 {
			return ""
		}
		args.Set("do", "buscarContent")
		args.Set("q", term)
		args.Set("type", "todos")
	case "episodes":
		id, season := q.Get("id"), q.Get("season")
		if !digits.MatchString(id) || !digits.MatchString(season) {
			return ""
		}
		audio := "Dublado"
		if q.Get("audio") == "Legendado" {
			audio = "Legendado"
		}
		args = url.Values{"app": {"videobox"}, "module": {"video"}, "controller": {"view"}, "do": {"episodesList"}, "id": {id}, "season": {season}, "audio": {audio}}
	default:
		return ""
	}
	return base + "/index.php?" + args.Encode()
}

var kotlinLock sync.Mutex
var engine *exec.Cmd
var input io.WriteCloser
var output *bufio.Reader

func queryEngine(body []byte, android bool) ([]byte, error) {
	if android {
		c, err := net.DialTimeout("tcp", "127.0.0.1:17649", 2*time.Second)
		if err != nil {
			return nil, err
		}
		defer c.Close()
		c.SetDeadline(time.Now().Add(40 * time.Second))
		if _, err = c.Write(append(body, '\n')); err != nil {
			return nil, err
		}
		return bufio.NewReader(io.LimitReader(c, 16<<20)).ReadBytes('\n')
	}
	kotlinLock.Lock()
	defer kotlinLock.Unlock()
	if engine == nil {
		cmd := exec.Command(filepath.Join("runtime", "bin", "java.exe"), "-Xmx512m", "-cp", "lib/*", "lume.MainKt")
		in, err := cmd.StdinPipe()
		if err != nil {
			return nil, err
		}
		out, err := cmd.StdoutPipe()
		if err != nil {
			return nil, err
		}
		if err = cmd.Start(); err != nil {
			return nil, err
		}
		engine, input, output = cmd, in, bufio.NewReader(out)
	}
	p := engine.Process
	timer := time.AfterFunc(45*time.Second, func() { p.Kill() })
	defer timer.Stop()
	_, err := input.Write(append(body, '\n'))
	var data []byte
	if err == nil {
		data, err = output.ReadBytes('\n')
	}
	if err != nil {
		p.Kill()
		engine.Wait()
		engine = nil
	}
	return data, err
}

func serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Cache-Control", "no-store")
	if r.Host != host || r.Method != "GET" && r.Method != "HEAD" {
		http.Error(w, "Acesso negado", 403)
		return
	}
	path := r.URL.Path
	if path == "/" {
		path = "/index.html"
	}
	if assets.MatchString(path) {
		http.ServeFile(w, r, "."+path)
		return
	}
	if r.Header.Get("X-Lume") != "1" || r.Header.Get("Sec-Fetch-Site") == "cross-site" {
		http.Error(w, "Acesso negado", 403)
		return
	}
	if path == "/engine" {
		q := r.URL.Query()
		b := []byte(q.Get("q"))
		if len(b) > 8192 || !json.Valid(b) || strings.ContainsAny(string(b), "\r\n") {
			http.Error(w, "Consulta inválida", 400)
			return
		}
		data, err := queryEngine(b, q.Get("runtime") == "android")
		if err != nil || !json.Valid(data) {
			http.Error(w, "Núcleo indisponível. Verifique o pacote ou a conexão Android.", 503)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(data)
		return
	}
	if path == "/alive" {
		alive.Store(time.Now().Unix())
		fmt.Fprint(w, "Lume")
		return
	}
	if path != "/catalog" {
		http.NotFound(w, r)
		return
	}
	target := route(r.URL.Query())
	if target == "" {
		http.Error(w, "Dados inválidos", 400)
		return
	}
	req, err := http.NewRequestWithContext(r.Context(), "GET", target, nil)
	if err != nil {
		http.Error(w, "URL inválida", 400)
		return
	}
	req.Header.Set("Accept-Language", "pt-BR,pt;q=0.9")
	if strings.Contains(target, "index.php") {
		req.Header.Set("X-Requested-With", "XMLHttpRequest")
		req.Header.Set("Accept", "application/json")
	}
	res, err := client.Do(req)
	if err != nil {
		http.Error(w, "Não foi possível acessar a fonte.", 502)
		return
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		http.Error(w, "Fonte indisponível", res.StatusCode)
		return
	}
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	io.Copy(w, io.LimitReader(res.Body, 5<<20))
}
func launch() {
	if runtime.GOOS != "windows" {
		return
	}
	for _, key := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		root := os.Getenv(key)
		if root == "" {
			continue
		}
		for _, name := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
			if exec.Command(filepath.Join(root, name), "--app="+home).Start() == nil {
				return
			}
		}
	}
	exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", home).Start()
}
func main() {
	exe, _ := os.Executable()
	os.Chdir(filepath.Dir(exe))
	var l net.Listener
	var err error
	for _, port := range []string{"17642", "17643", "17644"} {
		host = "127.0.0.1:" + port
		home = "http://" + host + "/"
		l, err = net.Listen("tcp4", host)
		if err == nil {
			break
		}

		if err != nil {
			req, _ := http.NewRequest("GET", home+"alive", nil)
			req.Header.Set("X-Lume", "1")
			if res, e := (&http.Client{Timeout: 2 * time.Second}).Do(req); e == nil {
				defer res.Body.Close()
				b, _ := io.ReadAll(io.LimitReader(res.Body, 10))
				if string(b) == "Lume" {
					launch()
					return
				}
			}
		}
	}
	if err != nil {
		if runtime.GOOS == "windows" {
			exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", filepath.Join(filepath.Dir(exe), "index.html")).Start()
		}
		return
	}
	alive.Store(time.Now().Unix())
	server := &http.Server{Handler: http.HandlerFunc(serve), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 45 * time.Second}
	go func() {
		for range time.Tick(time.Minute) {
			if time.Now().Unix()-alive.Load() > 600 {
				server.Shutdown(context.Background())
				return
			}
		}
	}()
	go launch()
	server.Serve(l)
}
