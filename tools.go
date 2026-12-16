package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const revision = "37.0.3"

var hashes = map[string]string{
	"linux":   "214548146cadb2ca3508143d8a1d4be4c59de5bb837253e3ede89ed74cf450d1",
	"windows": "89d108360a3bf2924d3bea837239edaccc22fd6ff5befd3787c4348a9fe4f09d",
	"darwin":  "df21339b9371fef9b19264404338dc686f59a88a1dce634b963da344909001d6",
}

func executable(name string) string {
	if runtime.GOOS == "windows" {
		return name + ".exe"
	}
	return name
}
func downloadTools(osName string) ([]byte, error) {
	client := http.Client{Timeout: 2 * time.Minute}
	for _, version := range []string{"_r" + revision, "-latest"} {
		address := "https://dl.google.com/android/repository/platform-tools" + version + "-" + osName + ".zip"
		resp, err := client.Get(address)
		if err != nil {
			return nil, err
		}
		if resp.StatusCode != 200 {
			resp.Body.Close()
			continue
		}
		data, err := io.ReadAll(io.LimitReader(resp.Body, 64<<20))
		resp.Body.Close()
		if err != nil {
			return nil, err
		}
		if fmt.Sprintf("%x", sha256.Sum256(data)) != hashes[osName] {
			return nil, fmt.Errorf("Platform Tools checksum mismatch. Get the latest CeDe installer")
		}
		return data, nil
	}
	return nil, fmt.Errorf("could not download Platform Tools from Google. Check your connection and retry")
}
func extractTools(data []byte, dir string) error {
	reader, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return err
	}
	needed := []string{executable("adb"), "NOTICE.txt", "source.properties"}
	if runtime.GOOS == "windows" {
		needed = append(needed, "AdbWinApi.dll", "AdbWinUsbApi.dll")
	}
	for _, name := range needed {
		f, err := reader.Open("platform-tools/" + name)
		if err != nil {
			return err
		}
		body, err := io.ReadAll(f)
		f.Close()
		if err != nil {
			return err
		}
		if err = os.WriteFile(filepath.Join(dir, name), body, 0700); err != nil {
			return err
		}
	}
	return nil
}
func findTools(root string, confirm func() bool) (string, error) {
	path, err := exec.LookPath("adb")
	if err == nil && filepath.IsAbs(path) && strings.Contains(adbRunner(path)("", "version"), "Android Debug Bridge") {
		return path, nil
	}
	dir := filepath.Join(root, "platform-tools-"+revision)
	binary := filepath.Join(dir, executable("adb"))
	if strings.Contains(adbRunner(binary)("", "version"), "Android Debug Bridge") {
		return binary, nil
	}
	if !confirm() {
		return "", fmt.Errorf("download cancelled")
	}
	fmt.Println("Downloading Android Platform Tools from Google…")
	data, err := downloadTools(runtime.GOOS)
	if err != nil {
		return "", err
	}
	stage, err := os.MkdirTemp(root, ".tools-")
	if err != nil {
		return "", err
	}
	defer os.RemoveAll(stage)
	if err = extractTools(data, stage); err != nil {
		return "", err
	}
	if !strings.Contains(adbRunner(filepath.Join(stage, executable("adb")))("", "version"), "Android Debug Bridge") {
		return "", fmt.Errorf("ADB cannot run on this computer")
	}
	if err = os.Rename(stage, dir); err != nil {
		return "", err
	}
	return binary, nil
}
