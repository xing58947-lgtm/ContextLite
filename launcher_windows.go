//go:build windows

package main

import (
	_ "embed"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed dist/ContextLite.html
var page []byte

func fail() {
	msg, _ := syscall.UTF16PtrFromString("Could not launch ContextLite. Open ContextLite.html in Microsoft Edge or Chrome.")
	title, _ := syscall.UTF16PtrFromString("ContextLite")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(msg)), uintptr(unsafe.Pointer(title)), 16)
	os.Exit(1)
}

func main() {
	cache, err := os.UserCacheDir()
	if err != nil {
		fail()
	}
	dir := filepath.Join(cache, "ContextLite")
	if os.MkdirAll(dir, 0700) != nil {
		fail()
	}
	path := filepath.Join(dir, "ContextLite-1.1.html")
	if os.WriteFile(path, page, 0600) != nil {
		fail()
	}
	u := url.URL{Scheme: "file", Path: "/" + filepath.ToSlash(path)}
	for _, folder := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		base := os.Getenv(folder)
		if !filepath.IsAbs(base) {
			continue
		}
		for _, exe := range []string{"Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"} {
			if exec.Command(filepath.Join(base, exe), "--app="+u.String()).Start() == nil {
				return
			}
		}
	}
	if exec.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "rundll32.exe"), "url.dll,FileProtocolHandler", path).Start() != nil {
		fail()
	}
}
