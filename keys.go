package main

import (
	"bufio"
	_ "embed"
	"fmt"
	"io"
	"os/exec"
	"time"
)

//go:embed android/keys.dex
var keyBridge []byte

// Android restarts some activities when a physical keyboard appears or
// disappears. Use the existing virtual keyboard instead of a USB descriptor.
func keyboardReport(r request) (string, error) {
	if r.Op != "keys" || r.Modifiers < 0 || r.Modifiers > 255 || len(r.Keys) > 6 {
		return "", fmt.Errorf("invalid keyboard state")
	}
	var state [8]byte
	// Older extension builds may still send standalone modifiers or Meta.
	if len(r.Keys) > 0 {
		state[0] = byte(r.Modifiers) &^ 0x88
	}
	for i, k := range r.Keys {
		if k < 4 || k > 101 || k == 41 {
			return "", fmt.Errorf("invalid key usage")
		}
		state[i+2] = byte(k)
	}
	return string(state[:]), nil
}

type keySession struct {
	pipe io.WriteCloser
	done chan struct{}
	cmd  *exec.Cmd
}

func (k *keySession) close() {
	k.pipe.Close()
	select {
	case <-k.done:
	case <-time.After(2 * time.Second):
		k.cmd.Process.Kill()
	}
}

func startKeys(path, tv string) *keySession {
	// Only the embedded program's length is interpolated. After READY, stdin
	// carries fixed-size binary reports. No key contents enter a shell command.
	script := fmt.Sprintf(`f=$(mktemp /data/local/tmp/cede.XXXXXXXX) || exit 1
trap 'rm -f "$f"' EXIT
head -c %d > "$f" && chmod 400 "$f" && CLASSPATH="$f" app_process / CeDeKeys`, len(keyBridge))
	cmd := exec.Command(path, "-s", tv, "shell", "-T", script)
	hideWindow(cmd)
	out, err := cmd.StdoutPipe()
	if err != nil {
		return nil
	}
	pipe, err := cmd.StdinPipe()
	if err != nil {
		return nil
	}
	if cmd.Start() != nil {
		return nil
	}
	k := &keySession{pipe, make(chan struct{}), cmd}
	ready := make(chan bool, 1)
	go func() {
		line, _ := bufio.NewReader(out).ReadString('\n')
		ready <- line == "READY\n"
		cmd.Wait()
		close(k.done)
	}()
	if _, err = pipe.Write(keyBridge); err == nil {
		select {
		case ok := <-ready:
			if ok {
				return k
			}
		case <-time.After(4 * time.Second):
		}
	}
	k.close()
	return nil
}
