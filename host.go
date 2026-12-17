package main

import (
	"context"
	"crypto/sha256"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/netip"
	"net/url"
	"os/exec"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
)

type request struct {
	Op, TV, Code, Fingerprint, App, URL string
	X, Y, Wheel, Buttons                int
}
type result map[string]any
type runner func(input string, args ...string) string

func adbRunner(path string) runner {
	return func(input string, args ...string) string {
		ctx, cancel := context.WithTimeout(context.Background(), 12*time.Second)
		defer cancel()
		cmd := exec.CommandContext(ctx, path, args...)
		cmd.Stdin = strings.NewReader(input + "\n")
		cmd.WaitDelay = time.Second
		hideWindow(cmd)
		out, err := cmd.CombinedOutput()
		if err != nil {
			return ""
		}
		return strings.TrimSpace(string(out))
	}
}
func endpoint(raw string) string {
	ip, p, has := strings.Cut(strings.TrimSpace(raw), ":")
	addr, err := netip.ParseAddr(ip)
	if err != nil || !addr.Is4() || !addr.IsPrivate() {
		return ""
	}
	if !has {
		p = "5555"
	}
	port, err := strconv.ParseUint(p, 10, 16)
	if err != nil || port == 0 {
		return ""
	}
	return netip.AddrPortFrom(addr, uint16(port)).String()
}
func discover(run runner) []string {
	devices := []string{}
	for _, cmd := range [][]string{{"devices"}, {"mdns", "services"}} {
		for _, line := range strings.Split(run("", cmd...), "\n") {
			fields := strings.Fields(line)
			if len(fields) < 2 || strings.Contains(line, "pairing") {
				continue
			}
			raw := fields[0]
			if strings.Contains(line, "_adb") {
				raw = fields[len(fields)-1]
			}
			if tv := endpoint(raw); tv != "" && !slices.Contains(devices, tv) {
				devices = append(devices, tv)
			}
		}
	}
	slices.Sort(devices)
	return devices
}

var component = regexp.MustCompile("^([A-Za-z][A-Za-z0-9_]*(?:[.][A-Za-z0-9_]+)+)/[.A-Za-z0-9_$]+$")
var identity = regexp.MustCompile("^[a-fA-F0-9]{1,16}$")
var pairCode = regexp.MustCompile("^[0-9]{6}$")

const view = "android.intent.action.VIEW"

func browsers(shell func(string) string) map[string]bool {
	apps := map[string]bool{}
	for _, suffix := range []string{"", " -t text/html", " -t text/html -p com.internet.tvbrowser"} {
		for _, line := range strings.Split(shell("cmd package query-activities --components -a "+view+" -d https://example.org"+suffix), "\n") {
			if m := component.FindStringSubmatch(strings.TrimSpace(line)); m != nil {
				if _, exists := apps[m[1]]; !exists {
					apps[m[1]] = suffix != ""
				}
			}
		}
	}
	return apps
}
func validURL(raw string) bool {
	u, e := url.Parse(raw)
	return e == nil && (u.Scheme == "https" || u.Scheme == "http") && u.Hostname() != "" && u.User == nil && len(raw) <= 32768 && !strings.ContainsAny(raw, " \\")
}
func failure(s string) result { return result{"error": s} }
func handle(r request, run runner) result {
	if r.Op == "discover" {
		return result{"devices": discover(run)}
	}
	tv := endpoint(r.TV)
	if tv == "" {
		return failure("Enter a private IPv4 address and optional port.")
	}
	switch r.Op {
	case "pair":
		if !pairCode.MatchString(r.Code) || !strings.Contains(run(r.Code, "pair", tv), "Successfully paired") {
			return failure("Check the pairing port and request a fresh six-digit code.")
		}
		return result{"paired": true}
	case "send":
		if !validURL(r.URL) {
			return failure("Choose an HTTP or HTTPS link without embedded credentials (32 KB max).")
		}
	case "inspect", "mouse":
	default:
		return failure("Unknown request.")
	}
	if run("", "-s", tv, "get-state") != "device" {
		run("", "connect", tv)
		if run("", "-s", tv, "get-state") != "device" {
			return failure("Check the connection port, approve debugging on the TV and retry.")
		}
	}
	shell := func(cmd string) string { return run("", "-s", tv, "shell", cmd) }
	id := shell("settings get secure android_id")
	if !identity.MatchString(id) {
		return failure("Could not identify the TV. Check debugging authorization.")
	}
	fp := fmt.Sprintf("%x", sha256.Sum256([]byte(id)))
	if r.Op == "inspect" {
		names := []string{}
		for name := range browsers(shell) {
			names = append(names, name)
		}
		slices.Sort(names)
		return result{
			"tv": tv, "model": shell("getprop ro.product.model"),
			"manufacturer": shell("getprop ro.product.manufacturer"),
			"android":      shell("getprop ro.build.version.release"),
			"fingerprint":  fp, "apps": names,
		}
	}
	if fp != r.Fingerprint {
		return failure("Device changed. Reconnect in CeDe settings.")
	}
	if r.Op == "mouse" {
		return result{"authorized": true}
	}
	mime, ok := browsers(shell)[r.App]
	if !ok {
		return failure("Select an available browser in settings.")
	}
	cmd := "am start -a " + view + " -p " + r.App
	if mime {
		cmd += " -t text/html"
	}
	// adb shell parses a POSIX shell command even on Windows hosts.
	out := shell(cmd + " -d '" + strings.ReplaceAll(r.URL, "'", "'\\''") + "'")
	if !strings.Contains(out, "Starting: Intent") || strings.Contains(out, "Error") || strings.Contains(out, "Exception") {
		return failure("Android could not open the link. Try another browser.")
	}
	return result{"sent": true}
}

func readMessage(in io.Reader, r *request) error {
	var size uint32
	if err := binary.Read(in, binary.NativeEndian, &size); err != nil {
		return err
	}
	if size > 256000 {
		return errors.New("message too large")
	}
	data := make([]byte, size)
	if _, err := io.ReadFull(in, data); err != nil {
		return err
	}
	return json.Unmarshal(data, r)
}
func serve(in io.Reader, out io.Writer, run runner) error {
	var r request
	if err := readMessage(in, &r); err != nil {
		return err
	}
	return writeMessage(out, handle(r, run))
}
func writeMessage(out io.Writer, res result) error {
	reply, err := json.Marshal(res)
	if err != nil {
		return err
	}
	if err = binary.Write(out, binary.NativeEndian, uint32(len(reply))); err != nil {
		return err
	}
	_, err = out.Write(reply)
	return err
}
