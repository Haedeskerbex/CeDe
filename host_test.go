package main

import (
	"bytes"
	"encoding/binary"
	"slices"
	"strings"
	"testing"
)

func TestValidation(t *testing.T) {
	if endpoint("10.1.2.3") != "10.1.2.3:5555" || endpoint("192.168.1.1:37200") == "" {
		t.Fatal("valid endpoint rejected")
	}
	for _, s := range []string{"127.0.0.1", "8.8.8.8", "10.0.0.1:65536", "10.0.0.1;ls"} {
		if endpoint(s) != "" {
			t.Fatal(s)
		}
	}
	for _, s := range []string{"file:///tmp", "javascript:1", "https://a:b@example.org", "https://example.org/\n", "http://", "https://example.org/" + strings.Repeat("a", 33000)} {
		if validURL(s) {
			t.Fatal("bad URL accepted")
		}
	}
}
func TestDiscover(t *testing.T) {
	list := discover(func(_ string, args ...string) string {
		return "10.1.1.1:5555 device\nabc _adb._tcp 10.1.1.1:5555\nabc _adb-tls-pairing._tcp 10.1.1.1:31234"
	})
	if !slices.Equal(list, []string{"10.1.1.1:5555"}) {
		t.Fatal(list)
	}
}
func TestPair(t *testing.T) {
	r := handle(request{Op: "pair", TV: "10.1.1.1:22334", Code: "012345"}, func(input string, args ...string) string {
		if input != "012345" || len(args) != 2 {
			t.Fatal("expected code via stdin")
		}
		return "Successfully paired"
	})
	if r["paired"] != true {
		t.Fatal(r)
	}
}
func TestSend(t *testing.T) {
	var launch string
	run := func(_ string, args ...string) string {
		cmd := args[len(args)-1]
		switch {
		case cmd == "getprop ro.product.manufacturer":
			return "Maker"
		case cmd == "getprop ro.build.version.release":
			return "11"
		case cmd == "get-state":
			return "device"
		case strings.HasPrefix(cmd, "settings"):
			return "abc123"
		case strings.HasPrefix(cmd, "cmd package") && strings.Contains(cmd, "text/html"):
			return "com.example.browser/.Main"
		case strings.HasPrefix(cmd, "am start"):
			launch = cmd
			return "Starting: Intent"
		}
		return ""
	}
	r := request{Op: "inspect", TV: "10.0.0.2", App: "com.example.browser", URL: "https://example.org/a'b?x=1&y=$(echo)#ok"}
	info := handle(r, run)
	if info["manufacturer"] != "Maker" || info["android"] != "11" {
		t.Fatal(info)
	}
	fp := info["fingerprint"].(string)
	r.Op = "send"
	if handle(r, run)["error"] == nil || launch != "" {
		t.Fatal("address reuse")
	}
	r.Fingerprint = fp
	if handle(r, run)["sent"] != true || !strings.HasSuffix(launch, "-t text/html -d 'https://example.org/a'\\''b?x=1&y=$(echo)#ok'") {
		t.Fatal(launch)
	}
	r.App = "com.bad;ls"
	if handle(r, run)["error"] == nil {
		t.Fatal("unknown package accepted")
	}
}
func TestWire(t *testing.T) {
	var in, out bytes.Buffer
	body := `{"op":"discover"}`
	binary.Write(&in, binary.NativeEndian, uint32(len(body)))
	in.WriteString(body)
	if err := nativeSession(&in, &out, "/missing/adb"); err != nil {
		t.Fatal(err)
	}
	if int(binary.NativeEndian.Uint32(out.Bytes())) != out.Len()-4 || out.String()[4:] != `{"devices":[]}` {
		t.Fatal(out.String())
	}
}

func TestMouse(t *testing.T) {
	report, err := mouseReport(request{Op: "move", Buttons: 1, X: -1, Y: 2, Wheel: -2})
	if err != nil || !strings.Contains(report, "[1,255,2,254]") {
		t.Fatal(report, err)
	}
	for _, r := range []request{{Op: "send"}, {Op: "move", Buttons: 8}, {Op: "move", X: 128}, {Op: "move", Wheel: -128}} {
		if _, err := mouseReport(r); err == nil {
			t.Fatal(r)
		}
	}
	res := handle(request{Op: "mouse", TV: "10.1.1.2", Fingerprint: "wrong"}, func(_ string, args ...string) string {
		if args[len(args)-1] == "get-state" {
			return "device"
		}
		return "abc123"
	})
	if res["error"] == nil {
		t.Fatal("mouse allowed on wrong device")
	}
}

func TestKeyboard(t *testing.T) {
	for _, r := range []request{{Op: "keys", Modifiers: 256}, {Op: "keys", Keys: []int{41}}, {Op: "keys", Keys: []int{102}}, {Op: "keys", Keys: []int{4, 5, 6, 7, 8, 9, 10}}} {
		if _, err := keyboardReport(r); err == nil {
			t.Fatal("invalid state accepted")
		}
	}
	for _, c := range []struct {
		r    request
		want string
	}{
		{request{Op: "keys", Modifiers: 2, Keys: []int{4, 80}}, string([]byte{2, 0, 4, 80, 0, 0, 0, 0})},
		{request{Op: "keys"}, string(make([]byte, 8))},
	} {
		report, err := keyboardReport(c.r)
		if err != nil || report != c.want {
			t.Fatal(report, err)
		}
	}
}

func TestLocalModifiers(t *testing.T) {
	for _, tc := range []struct {
		keys []int
		want byte
	}{{nil, 0}, {[]int{4}, 2}} {
		report, err := keyboardReport(request{Op: "keys", Keys: tc.keys, Modifiers: 0x8a})
		if err != nil || report[0] != tc.want {
			t.Fatal("unexpected modifier", err)
		}
	}
}
