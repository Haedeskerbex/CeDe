package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"
)

func TestCancel(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	if _, err := findTools(t.TempDir(), func() bool { return false }); err == nil {
		t.Fatal("missing consent")
	}
}
func TestDownload(t *testing.T) {
	if os.Getenv("CEDE_TEST_DOWNLOAD") == "" {
		t.Skip("opt-in network test")
	}
	t.Setenv("PATH", t.TempDir())
	root := t.TempDir()
	path, err := findTools(root, func() bool { return true })
	if err != nil {
		t.Fatal(err)
	}
	if !filepath.IsAbs(path) {
		t.Fatal(path)
	}
	if err = exec.Command(path, "version").Run(); err != nil {
		t.Fatal(err)
	}
	if _, err = findTools(root, func() bool { return false }); err != nil {
		t.Fatal(err)
	}
}
