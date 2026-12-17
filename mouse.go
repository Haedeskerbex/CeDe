package main

import (
	"fmt"
	"io"
	"os/exec"
	"strings"
	"time"
)

// Android's hid tool registers a relative USB mouse with three buttons,
// signed X/Y movement and a vertical wheel. Closing stdin detaches it.
const mouseDescriptor = `{"id":1,"command":"register","name":"CeDe Mouse","bus":"usb","vid":4617,"pid":101,"descriptor":[5,1,9,2,161,1,9,1,161,0,5,9,25,1,41,3,21,0,37,1,149,3,117,1,129,2,149,1,117,5,129,3,5,1,9,48,9,49,9,56,21,129,37,127,117,8,149,3,129,6,192,192]}`

func mouseReport(r request) (string, error) {
	if r.Op != "move" || r.Buttons < 0 || r.Buttons > 7 {
		return "", fmt.Errorf("invalid mouse event")
	}
	for _, n := range []int{r.X, r.Y, r.Wheel} {
		if n < -127 || n > 127 {
			return "", fmt.Errorf("invalid mouse delta")
		}
	}
	return fmt.Sprintf("{\"id\":1,\"command\":\"report\",\"report\":[%d,%d,%d,%d]}\n", r.Buttons, byte(r.X), byte(r.Y), byte(r.Wheel)), nil
}

func nativeSession(in io.Reader, out io.Writer, path string) error {
	var first request
	if err := readMessage(in, &first); err != nil {
		return err
	}
	run := adbRunner(path)
	res := handle(first, run)
	if first.Op != "mouse" || res["authorized"] != true {
		return writeMessage(out, res)
	}
	tv := endpoint(first.TV)
	cmd := exec.Command(path, "-s", tv, "shell", "-T", "hid", "-")
	hideWindow(cmd)
	pipe, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	if err = cmd.Start(); err != nil {
		return err
	}
	done := make(chan struct{})
	go func() { cmd.Wait(); close(done) }()
	defer func() {
		pipe.Close()
		select {
		case <-done:
		case <-time.After(2 * time.Second):
			cmd.Process.Kill()
		}
	}()
	if _, err = fmt.Fprintln(pipe, mouseDescriptor); err != nil {
		return err
	}
	unsupported := failure("Could not start the TV mouse. Check the connection and Android HID support.")
	ready := false
	for i := 0; i < 6; i++ {
		select {
		case <-done:
			return writeMessage(out, unsupported)
		case <-time.After(300 * time.Millisecond):
		}
		if strings.Contains(run("", "-s", tv, "shell", "dumpsys input | grep -F 'CeDe Mouse'"), "CeDe Mouse") {
			ready = true
			break
		}
	}
	if !ready {
		return writeMessage(out, unsupported)
	}
	if err = writeMessage(out, result{"ready": true}); err != nil {
		return err
	}
	// Only bounded mouse reports can enter this stream. No arbitrary commands.
	events := make(chan request)
	stop := make(chan struct{})
	defer close(stop)
	go func() {
		defer close(events)
		for {
			var r request
			if readMessage(in, &r) != nil {
				return
			}
			select {
			case events <- r:
			case <-stop:
				return
			}
		}
	}()
	for {
		select {
		case <-done:
			return writeMessage(out, failure("TV mouse disconnected."))
		case r, ok := <-events:
			if !ok {
				return nil
			}
			report, err := mouseReport(r)
			if err != nil {
				return err
			}
			if _, err = io.WriteString(pipe, report); err != nil {
				return err
			}
		}
	}
}
