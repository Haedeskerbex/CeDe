const $ = id => document.getElementById(id);
const pad = $('pad');
let port, ready = false, target;
let dx = 0, dy = 0, wheel = 0, buttons = 0, timer;
let keyboard = false, raw = false, lastSend = -Infinity;

function message(text, error = false) {
  $('notice').classList.toggle('error', error);
  $('notice').textContent = text;
}

function stop(reason = '', error = false) {
  const current = port;
  port = null;
  ready = false;
  if (keyboard) {
    document.removeEventListener('keydown', forwardKey, true);
    document.removeEventListener('keyup', forwardKey, true);
    pressed.clear();
  }
  keyboard = raw = false;
  lastSend = -Infinity;
  current?.disconnect();
  if (document.pointerLockElement === pad) document.exitPointerLock();
  clearTimeout(timer);
  timer = dx = dy = wheel = buttons = 0;
  pad.classList.remove('active');
  $('action').textContent = 'Click to control the TV';
  message(reason, error);
}

function connect() {
  if (port || !target) return;
  const session = chrome.runtime.connectNative('org.cede.tv');
  port = session;
  $('action').textContent = 'Connecting…';
  session.onDisconnect.addListener(() => {
    const error = chrome.runtime.lastError;
    if (session === port) stop(error ? 'Check the CeDe helper installation.' : 'TV disconnected.', true);
  });
  session.onMessage.addListener(data => {
    if (session !== port) return;
    if (!data.ready) return stop(data.error || 'Update the desktop helper to use the touchpad.', true);
    if (document.pointerLockElement !== pad || !document.hasFocus()) return stop();
    ready = true;
    keyboard = Boolean(data.keyboard);
    if (keyboard) {
      document.addEventListener('keydown', forwardKey, true);
      document.addEventListener('keyup', forwardKey, true);
      message('Keyboard and pointer connected. Press Esc to return to this computer.');
    } else {
      message('Pointer only. Update the helper or check TV keyboard support.', true);
    }
    pad.classList.add('active');
    $('action').textContent = 'Controlling ' + (target.model || 'TV');
  });
  session.postMessage({op: 'mouse', keyboard: true, tv: target.tv, fingerprint: target.fingerprint});
}

function capture() {
  try {
    const lock = pad.requestPointerLock();
    lock?.catch(() => stop('Pointer capture failed. Wait a moment and click again.', true));
  } catch {
    stop('Your browser blocked pointer capture.', true);
  }
}
pad.onclick = () => {
  if (!port && !document.pointerLockElement && target) capture();
};
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === pad && document.hasFocus()) connect();
  else if (port || document.pointerLockElement) stop();
});
window.addEventListener('blur', () => stop());
window.addEventListener('pagehide', () => stop());
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.target) {
    stop();
    location.reload();
  }
});

function sendInput(report) {
  try {
    port.postMessage(report);
  } catch {
    stop('TV disconnected. Click to retry.', true);
  }
}

// Send the leading delta immediately. Limit continuous motion to 125 Hz.
// Buttons bypass the timer so dragging starts and stops at the right point.
function schedule() {
  const delay = 8 - (performance.now() - lastSend);
  if (delay <= 0) flush();
  else timer ||= setTimeout(flush, delay);
}

function flush(force = false) {
  clearTimeout(timer);
  timer = 0;
  if (!ready || document.pointerLockElement !== pad) return;
  const clamp = n => Math.max(-127, Math.min(127, Math.trunc(n)));
  const x = clamp(dx), y = clamp(dy), w = clamp(wheel);
  if (!force && !x && !y && !w) return;
  dx %= 1;
  dy %= 1;
  wheel %= 1;
  lastSend = performance.now();
  sendInput({op: 'move', x, y, wheel: w, buttons});
}

function motion(event) {
  if (!ready) return;
  const scale = $('speed').valueAsNumber / 100;
  dx += event.movementX * scale;
  dy += event.movementY * scale;
  schedule();
}
// Prefer pre-frame input where available, without double-counting mousemove.
pad.onpointerrawupdate = event => {
  if (ready && event.pointerType === 'mouse' && (event.movementX || event.movementY)) {
    raw = true;
    motion(event);
  }
};
pad.onmousemove = event => { if (!raw) motion(event); };
pad.onmousedown = pad.onmouseup = event => {
  if (!ready) return;
  event.preventDefault();
  buttons = event.buttons & 7;
  flush(true);
};
pad.oncontextmenu = event => event.preventDefault();
pad.addEventListener('wheel', event => {
  if (!ready) return;
  event.preventDefault();
  wheel -= event.deltaY / (event.deltaMode ? 1 : 55);
  schedule();
}, {passive: false});

$('settings').onclick = () => chrome.runtime.openOptionsPage();
$('speed').oninput = () => $('value').textContent = $('speed').value + '%';
$('speed').onchange = () => chrome.storage.local.set({speed: $('speed').value});
chrome.storage.local.get(['target', 'speed']).then(data => {
  target = data.target;
  $('speed').value = data.speed || 100;
  $('speed').oninput();
  if (!target) {
    $('tv').textContent = 'Choose a TV in TV settings first.';
    return;
  }
  $('tv').textContent = [target.model, target.tv].filter(Boolean).join(' · ');
  pad.disabled = false;
});
