package main

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestOrigin(t *testing.T) {
	data, e := assets.ReadFile("extension/manifest.json")
	if e != nil {
		t.Fatal(e)
	}
	var m struct{ Key string }
	if e = json.Unmarshal(data, &m); e != nil {
		t.Fatal(e)
	}
	b, e := base64.StdEncoding.DecodeString(m.Key)
	if e != nil {
		t.Fatal(e)
	}
	id := ""
	for _, v := range fmt.Sprintf("%x", sha256.Sum256(b))[:32] {
		id += string('a' + rune(strings.IndexRune("0123456789abcdef", v)))
	}
	if "chrome-extension://"+id+"/" != origin {
		t.Fatal("extension ID mismatch")
	}
}
func TestRegistration(t *testing.T) {
	if runtime.GOOS != "linux" {
		t.Skip("Linux temporary profile")
	}
	dir := t.TempDir()
	t.Setenv("XDG_CONFIG_HOME", dir)
	for _, remove := range []bool{false, false, true} {
		if err := register(dir, remove); err != nil {
			t.Fatal(err)
		}
		b, err := os.ReadFile(filepath.Join(dir, "BraveSoftware", "Brave-Browser", "NativeMessagingHosts", hostName+".json"))
		if remove {
			if !os.IsNotExist(err) {
				t.Fatal("registration left behind")
			}
		} else if err != nil || !strings.Contains(string(b), origin) {
			t.Fatal("invalid registration")
		}
	}
}
