const $ = id => document.getElementById(id);
const names = {
  'com.internet.tvbrowser': 'BROWSER', 'com.brave.browser': 'Brave',
  'com.android.chrome': 'Chrome', 'com.phlox.tvwebbrowser': 'TV Bro',
  'org.mozilla.firefox': 'Firefox'
};
const phases = ['connection', 'browser', 'details'];
let saved, candidate, lastInfo;
let busy = false;

function notice(message = '', error = false) {
  $('notice').textContent = message;
  $('notice').classList.toggle('error', error);
}

function show(phase) {
  notice();
  const index = phases.indexOf(phase);
  document.querySelectorAll('li').forEach((item, i) => {
    $(phases[i]).hidden = i !== index;
    if (i === index) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
    item.classList.toggle('done', i < index);
    item.firstElementChild.textContent = i < index ? '✓' : i + 1;
  });
  $(phase).querySelector('h1').focus({preventScroll: true});
  window.scrollTo(0, 0);
}

async function request(message, progress, done, failed = () => {}) {
  if (busy) return;
  busy = true;
  const controls = document.querySelectorAll('button,input');
  controls.forEach(el => el.disabled = true);
  notice(progress);
  try {
    const data = await chrome.runtime.sendNativeMessage('org.cede.tv', message);
    if (data.error) {
      failed();
      notice(data.error, true);
    } else {
      notice();
      done(data);
    }
  } catch {
    failed();
    notice('CeDe helper unavailable. Run the installer for this browser and retry.', true);
  } finally {
    controls.forEach(el => el.disabled = false);
    busy = false;
  }
}

function discover() {
  $('nearby').textContent = 'Looking for devices…';
  request({op: 'discover'}, '', ({devices}) => {
    $('nearby').replaceChildren();
    if (!devices.length) $('nearby').textContent = 'No devices found. Enter your TV address below.';
    for (const tv of devices) {
      const button = document.createElement('button');
      button.className = 'device';
      button.textContent = tv;
      button.onclick = () => {
        $('address').value = tv;
        $('connect').focus();
        notice('Confirm this address matches your TV before connecting.');
      };
      $('nearby').append(button);
    }
  }, () => $('nearby').textContent = 'Discovery unavailable.');
}

function connection(tv = '') {
  $('cancel').hidden = !saved;
  $('address').value = tv;
  $('pairing').open = false;
  $('pairForm').reset();
  show('connection');
  discover();
}

$('refresh').onclick = discover;
$('pairForm').onsubmit = event => {
  event.preventDefault();
  const code = $('code').value;
  $('code').value = '';
  request({op: 'pair', tv: $('pairAddress').value, code}, 'Pairing…', () => {
    $('pairing').open = false;
    $('address').value = '';
    notice('Paired. Enter the connection address from the main Wireless debugging screen.');
    requestAnimationFrame(() => $('address').focus());
  });
};

function choose(info) {
  if (!info.apps.length) return notice('Install a browser on your TV and reconnect.', true);
  candidate = info;
  $('model').textContent = [info.model, info.tv].filter(Boolean).join(' · ');
  $('apps').replaceChildren();
  for (const app of info.apps) {
    const row = document.createElement('label');
    const radio = document.createElement('input');
    Object.assign(radio, {type: 'radio', name: 'app', value: app, required: true,
      checked: saved?.fingerprint === info.fingerprint && saved.app === app});
    const caption = document.createElement('span');
    caption.textContent = names[app] || app;
    if (names[app]) {
      const packageName = document.createElement('small');
      packageName.textContent = app;
      caption.append(packageName);
    }
    row.append(radio, caption);
    $('apps').append(row);
  }
  show('browser');
}

$('connectForm').onsubmit = event => {
  event.preventDefault();
  request({op: 'inspect', tv: $('address').value}, 'Connecting… Approve only your computer on the TV.', choose);
};
$('back').onclick = () => connection(candidate.tv);
$('browserForm').onsubmit = async event => {
  event.preventDefault();
  const {model, tv, fingerprint} = candidate;
  const target = {model, tv, fingerprint, app: new FormData(event.target).get('app')};
  try {
    await chrome.storage.local.set({target});
    saved = target;
    lastInfo = candidate;
    details();
    statusText('Connected', true);
  } catch {
    notice('Could not save your selection. Try again.', true);
  }
};

function statusText(text, connected = false) {
  $('state').textContent = text;
  $('state').classList.toggle('online', connected);
}

function details() {
  show('details');
  $('title').textContent = saved.model || 'TV details';
  statusText('Saved TV');
  const [ip, port] = saved.tv.split(':');
  const fields = [
    ['Manufacturer', lastInfo?.manufacturer], ['Android version', lastInfo?.android],
    ['IP address', ip], ['ADB port', port], ['Browser', names[saved.app] || saved.app],
    ['App package', names[saved.app] && saved.app]
  ];
  $('info').replaceChildren();
  for (const [name, value] of fields) {
    if (!value) continue;
    const term = document.createElement('dt');
    const desc = document.createElement('dd');
    term.textContent = name;
    desc.textContent = value;
    $('info').append(term, desc);
  }
}

function check(edit = false) {
  statusText('Checking connection…');
  request({op: 'inspect', tv: saved.tv}, '', info => {
    if (info.fingerprint !== saved.fingerprint) {
      statusText('Device changed');
      return notice('A different TV is using this address. Connect again to confirm it.', true);
    }
    lastInfo = info;
    details();
    statusText('Connected', true);
    if (edit) choose(info);
    else if (!info.apps.includes(saved.app)) notice('Your saved browser is unavailable. Choose another browser.', true);
  }, () => statusText('Connection unverified'));
}

$('check').onclick = () => check();
$('change').onclick = () => check(true);
$('test').onclick = () => request({...saved, op: 'send', url: 'https://example.org/'}, 'Sending test link…', () => {
  statusText('Connected', true);
  notice('Android accepted the link. Look for Example Domain on your TV.');
}, () => statusText('Test failed'));
$('switch').onclick = () => connection();
$('cancel').onclick = () => { details(); check(); };
$('forget').onclick = async () => {
  if (!confirm('Remove this TV from CeDe? Debugging authorization on your TV will stay active.')) return;
  await chrome.storage.local.remove('target');
  saved = candidate = lastInfo = null;
  connection();
};

chrome.storage.local.get('target').then(({target}) => {
  saved = target;
  if (!saved) return connection();
  details();
  check();
});
$('touchpad').onclick = () => chrome.tabs.create({url: chrome.runtime.getURL('touchpad.html')});
