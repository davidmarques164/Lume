// SPDX-License-Identifier: GPL-3.0
package main

import (
	"archive/zip"
	"bufio"
	"context"
	"crypto/sha256"
	"encoding/json"
	"errors"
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

const base = "https://www.redecanaishd.host"

var site = regexp.MustCompile(`^(www\.)?redecanaishd\.(center|win|diy|host)$`)
var pathRE = regexp.MustCompile(`^/(filmes|series)/online/[A-Za-z0-9_./%-]+$`)
var digits = regexp.MustCompile(`^[0-9]{1,10}$`)
var assets = regexp.MustCompile(`^/(index\.html|app\.js|cloudstream\.js|accounts\.js|menus\.js|core\.js|bridge\.js|queue\.js|repositories\.js|cinema\.css|hls\.min\.js|media/([1-4]\.(mp4|jpg)|posters\.png))$`)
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

type pluginInfo struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Class     string `json:"pluginClassName"`
	Version   int    `json:"version"`
	Resources bool   `json:"requiresResources"`
	Enabled   bool   `json:"enabled"`
}

func manifest(file string) (pluginInfo, error) {
	var info pluginInfo
	z, err := zip.OpenReader(file)
	if err != nil {
		return info, err
	}
	defer z.Close()
	f, err := z.Open("manifest.json")
	if err != nil {
		return info, err
	}
	defer f.Close()
	err = json.NewDecoder(io.LimitReader(f, 65536)).Decode(&info)
	if err != nil || info.Resources || !regexp.MustCompile(`^[A-Za-z_$][A-Za-z0-9_$.]{1,240}$`).MatchString(info.Class) {
		return info, fmt.Errorf("Manifesto inválido ou requer recursos Android")
	}
	info.ID = fmt.Sprintf("%x", sha256.Sum256([]byte(info.Class)))
	return info, nil
}
func javaPath() string {
	if runtime.GOOS == "windows" {
		return filepath.Join("runtime", "bin", "java.exe")
	}
	return "java"
}
func restartEngine() {
	if engine != nil {
		input.Close()
		engine.Process.Kill()
		engine.Wait()
		engine = nil
	}
}
func managePlugins(w http.ResponseWriter, r *http.Request) {
	kotlinLock.Lock()
	defer kotlinLock.Unlock()
	dir := "plugins"
	if err := os.MkdirAll(dir, 0700); err != nil {
		http.Error(w, "Sem acesso à pasta de extensões", 500)
		return
	}
	q := r.URL.Query()
	op := q.Get("op")
	if r.Method == "POST" {
		if r.Header.Get("Origin") != "http://"+host || r.Header.Get("X-Lume-Confirm") != "trusted" {
			http.Error(w, "Acesso negado", 403)
			return
		}
		if op == "install" {
			temp, err := os.MkdirTemp(dir, "install-")
			if err != nil {
				http.Error(w, "Sem espaço", 500)
				return
			}
			defer os.RemoveAll(temp)
			raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 32<<20))
			if err != nil || os.WriteFile(filepath.Join(temp, "input.cs3"), raw, 0600) != nil {
				http.Error(w, "Arquivo inválido ou maior que 32 MB", 400)
				return
			}
			src := filepath.Join(temp, "input.cs3")
			info, err := manifest(src)
			if err != nil {
				http.Error(w, "Extensão incompatível ou requer recursos Android", 422)
				return
			}
			z, _ := zip.OpenReader(src)
			if z == nil {
				http.Error(w, "Pacote inválido", 400)
				return
			}
			defer z.Close()
			var size uint64
			for _, f := range z.File {
				if f.UncompressedSize64 > 64<<20 || size+f.UncompressedSize64 > 96<<20 {
					http.Error(w, "Pacote grande demais", 400)
					return
				}
				size += f.UncompressedSize64
			}
			out := filepath.Join(temp, "output.jar")
			ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
			defer cancel()
			cmd := exec.CommandContext(ctx, javaPath(), "-Xmx512m", "-cp", "dex/lib/*", "com.googlecode.dex2jar.tools.Dex2jarCmd", "-dsn", "-cf", "-o", out, src)
			if err = cmd.Run(); err != nil {
				http.Error(w, "Falha na conversão DEX", 422)
				return
			}
			archive, err := zip.OpenReader(out)
			if err != nil {
				http.Error(w, "O conversor não gerou um JAR válido. Extraia o ZIP completo do Lume em uma pasta nova e tente novamente.", 422)
				return
			}
			_, err = archive.Open(strings.ReplaceAll(info.Class, ".", "/") + ".class")
			if err != nil {
				archive.Close()
				http.Error(w, "Classe da extensão ausente", 422)
				return
			}
			dest := filepath.Join(temp, "ready.jar")
			file, err := os.Create(dest)
			if err != nil {
				archive.Close()
				http.Error(w, "Erro de gravação", 500)
				return
			}
			writer := zip.NewWriter(file)
			for _, f := range archive.File {
				if f.Name != "manifest.json" {
					if err = writer.Copy(f); err != nil {
						break
					}
				}
			}
			if err == nil {
				var m io.Writer
				m, err = writer.Create("manifest.json")
				if err == nil {
					err = json.NewEncoder(m).Encode(info)
				}
			}
			archive.Close()
			if errors.Join(err, writer.Close(), file.Close()) != nil {
				http.Error(w, "Falha ao montar pacote", 500)
				return
			}
			restartEngine()
			if os.Rename(dest, filepath.Join(dir, info.ID+".jar")) != nil {
				http.Error(w, "Não foi possível instalar", 500)
				return
			}
			os.Remove(filepath.Join(dir, info.ID+".off"))
		} else {
			id := q.Get("id")
			if !regexp.MustCompile("^[a-f0-9]{64}$").MatchString(id) {
				http.Error(w, "ID inválido", 400)
				return
			}
			base := filepath.Join(dir, id)
			restartEngine()
			var err error
			switch op {
			case "enable":
				err = os.Rename(base+".off", base+".jar")
			case "disable":
				err = os.Rename(base+".jar", base+".off")
			case "remove":
				for _, ext := range []string{".jar", ".off"} {
					if e := os.Remove(base + ext); e != nil && !os.IsNotExist(e) {
						err = e
					}
				}
			default:
				http.Error(w, "Operação inválida", 400)
				return
			}
			if err != nil {
				http.Error(w, "Não foi possível alterar a extensão", 409)
				return
			}
		}
	}
	list := []pluginInfo{}
	entries, _ := os.ReadDir(dir)
	for _, entry := range entries {
		ext := filepath.Ext(entry.Name())
		if ext != ".jar" && ext != ".off" {
			continue
		}
		if info, e := manifest(filepath.Join(dir, entry.Name())); e == nil && entry.Name() == info.ID+ext {
			info.Enabled = ext == ".jar"
			list = append(list, info)
		}
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(list)
}

func queryEngine(body []byte) ([]byte, error) {
	kotlinLock.Lock()
	defer kotlinLock.Unlock()
	if engine == nil {
		cmd := exec.Command(javaPath(), "-Xmx512m", "-cp", "lib/*", "lume.MainKt")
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

type accountQuery struct {
	Service, Token, Key, User, Title, Language string
	Page, Season, Episode, FileID              int
}

func accountRequest(ctx context.Context, a accountQuery) (*http.Request, error) {
	var target, body string
	if a.Page < 0 || a.Page > 500 || strings.ContainsAny(a.Token+a.Key, "\r\n") {
		return nil, fmt.Errorf("entrada inválida")
	}
	switch a.Service {
	case "anilist":
		target = "https://graphql.anilist.co/"
		if a.User == "" {
			return nil, fmt.Errorf("informe o usuário")
		}
		data, _ := json.Marshal(map[string]any{"query": `query($name:String!){MediaListCollection(userName:$name,type:ANIME){lists{entries{status progress media{id title{romaji english} startDate{year}}}}}}`, "variables": map[string]string{"name": a.User}})
		body = string(data)
	case "mal":
		if a.Token == "" {
			return nil, fmt.Errorf("token necessário")
		}
		target = fmt.Sprintf("https://api.myanimelist.net/v2/users/@me/animelist?fields=list_status,start_date&limit=100&offset=%d", a.Page*100)
	case "simkl":
		if a.Token == "" || a.Key == "" {
			return nil, fmt.Errorf("token e ID do cliente necessários")
		}
		target = "https://api.simkl.com/sync/all-items/"
	case "subtitles", "subtitleFile":
		if a.Key == "" {
			return nil, fmt.Errorf("chave necessária")
		}
		target = "https://api.opensubtitles.com/api/v1/"
		if a.Service == "subtitles" {
			values := url.Values{"query": {a.Title}, "languages": {a.Language}}
			if a.Episode > 0 {
				values.Set("episode_number", fmt.Sprint(a.Episode))
				values.Set("season_number", fmt.Sprint(a.Season))
			}
			target += "subtitles?" + values.Encode()
		} else {
			if a.Token == "" || a.FileID < 1 {
				return nil, fmt.Errorf("token e arquivo necessários")
			}
			target += "download"
			body = fmt.Sprintf(`{"file_id":%d}`, a.FileID)
		}
	default:
		return nil, fmt.Errorf("serviço desconhecido")
	}
	method := "GET"
	if body != "" {
		method = "POST"
	}
	req, err := http.NewRequestWithContext(ctx, method, target, strings.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")
	req.Header.Set("User-Agent", "Lume v0.5")
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	if a.Token != "" {
		req.Header.Set("Authorization", "Bearer "+a.Token)
	}
	if a.Service == "simkl" {
		req.Header.Set("simkl-api-key", a.Key)
	}
	if strings.HasPrefix(a.Service, "subtitle") {
		req.Header.Set("Api-Key", a.Key)
	}
	return req, nil
}
func account(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" || r.Header.Get("Origin") != "http://"+host {
		http.Error(w, "Acesso negado", 403)
		return
	}
	var a accountQuery
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384)).Decode(&a) != nil {
		http.Error(w, "Dados inválidos", 400)
		return
	}
	req, err := accountRequest(r.Context(), a)
	if err != nil {
		http.Error(w, err.Error(), 400)
		return
	}
	client := http.Client{Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	res, err := client.Do(req)
	if err != nil {
		http.Error(w, "Serviço indisponível", 502)
		return
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		http.Error(w, fmt.Sprintf("Serviço retornou HTTP %d", res.StatusCode), 502)
		return
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, 16<<20))
	if err != nil || !json.Valid(b) {
		http.Error(w, "Resposta inválida", 502)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(b)
}

func serve(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("Cache-Control", "no-store")
	if r.Host != host || r.Method != "GET" && r.Method != "HEAD" && !(r.Method == "POST" && (r.URL.Path == "/plugins" || r.URL.Path == "/account")) {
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
	if path == "/account" {
		account(w, r)
		return
	}
	if path == "/plugins" {
		managePlugins(w, r)
		return
	}
	if path == "/engine" {
		q := r.URL.Query()
		b := []byte(q.Get("q"))
		if len(b) > 8192 || !json.Valid(b) || strings.ContainsAny(string(b), "\r\n") {
			http.Error(w, "Consulta inválida", 400)
			return
		}
		data, err := queryEngine(b)
		if err != nil || !json.Valid(data) {
			http.Error(w, "Núcleo indisponível. Verifique os arquivos da instalação.", 503)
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
