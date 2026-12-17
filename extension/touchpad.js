const $ = id => document.getElementById(id);
const pad = $('pad');
let port, ready = false, target;
let dx = 0, dy = 0, wheel = 0, buttons = 0, frame;

function message(text, error = false) {
  $('notice').classList.toggle('error', error);
  $('notice').textContent = text;
}

function stop(reason = '', error = false) {
  const current = port;
  port = null;
  ready = false;
  current?.disconnect();
  if (document.pointerLockElement === pad) document.exitPointerLock();
  cancelAnimationFrame(frame);
  frame = dx = dy = wheel = buttons = 0;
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
    ready = true;
    pad.classList.add('active');
    $('action').textContent = 'Controlling ' + (target.model || 'TV');
  });
  session.postMessage({op: 'mouse', tv: target.tv, fingerprint: target.fingerprint});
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
document.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.target) {
    stop();
    location.reload();
  }
});

// Combine high-frequency trackpad events into one report per animation frame.
// Keep fractional motion between frames, but drop excess movement after a stall.
function flush() {
  cancelAnimationFrame(frame);
  frame = 0;
  if (!ready || document.pointerLockElement !== pad) return;
  const clamp = n => Math.max(-127, Math.min(127, Math.trunc(n)));
  const x = clamp(dx), y = clamp(dy), w = clamp(wheel);
  dx %= 1;
  dy %= 1;
  wheel %= 1;
  try {
    port.postMessage({op: 'move', x, y, wheel: w, buttons});
  } catch {
    stop('TV disconnected. Click to retry.', true);
  }
}

pad.onmousemove = event => {
  if (!ready) return;
  dx += event.movementX * $('speed').value / 100;
  dy += event.movementY * $('speed').value / 100;
  frame ||= requestAnimationFrame(flush);
};
pad.onmousedown = pad.onmouseup = event => {
  if (!ready) return;
  event.preventDefault();
  buttons = event.buttons & 7;
  flush();
};
pad.oncontextmenu = event => event.preventDefault();
pad.addEventListener('wheel', event => {
  if (!ready) return;
  event.preventDefault();
  wheel -= event.deltaY / (event.deltaMode ? 1 : 55);
  frame ||= requestAnimationFrame(flush);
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
