const $ = id => document.getElementById(id);
const names = {'com.internet.tvbrowser':'BROWSER','com.brave.browser':'Brave',
  'com.android.chrome':'Chrome','com.phlox.tvwebbrowser':'TV Bro','org.mozilla.firefox':'Firefox'};
let candidate;
function notice(text, error=false) {
  $('notice').classList.toggle('error', error);
  $('notice').textContent = text;
}
async function request(message, done) {
  const controls = document.querySelectorAll('button,input,select');
  controls.forEach(el=>el.disabled=true);
  notice('Working… Check your TV for an authorization prompt.');
  try {
    const result = await chrome.runtime.sendNativeMessage('org.cede.tv',message);
    if (result.error) notice(result.error,true);
    else done(result);
  } catch {
    notice('CeDe helper unavailable. Run the installer for this browser and retry.',true);
  } finally {
    controls.forEach(el=>el.disabled=false);
  }
}
function resetChoice() {
  candidate = null;
  $('choose').hidden = true;
}
$('address').oninput = resetChoice;
$('refresh').onclick = () => request({op:'discover'}, ({devices})=>{
  $('nearby').replaceChildren();
  for (const tv of devices) {
    const button = document.createElement('button');
    button.textContent = tv;
    button.onclick = () => {
      resetChoice();
      $('address').value = tv;
      $('connect').focus();
      notice('Confirm the address on your TV before connecting.');
    };
    $('nearby').append(button);
  }
  notice(devices.length ? 'Select your TV’s address, then connect.' : 'No devices advertised yet. Retry or type the address.');
});
$('pair').onclick = () => {
  const code = $('code').value;
  $('code').value = '';
  request({op:'pair',tv:$('pairAddress').value,code},()=>{
    notice('Paired. Enter the connection address from Wireless debugging below.');
    $('address').focus();
  });
};
$('connect').onclick = () => {
  resetChoice();
  request({op:'inspect',tv:$('address').value},({tv,model,apps,fingerprint})=>{
    if (!apps.length) return notice('No web handlers found. Install a browser on the TV.',true);
    candidate = {tv,model,fingerprint};
    $('model').textContent = model+' · '+tv;
    $('apps').replaceChildren(new Option('Select a trusted browser',''));
    for (const app of apps) $('apps').add(new Option(names[app] ? names[app]+' · '+app : app,app));
    $('choose').hidden=false;
    $('choose').scrollIntoView();
    notice('Check the TV model and select a trusted browser.');
  });
};
function current(target) {
  $('current').hidden = !target;
  if (target) {
    $('summary').textContent = [target.model,target.tv,names[target.app] || target.app].join(' · ');
    $('address').value = target.tv;
    $('test').onclick = () => request({...target,op:'send',url:'https://example.org/'},()=>{
      notice('Android accepted the link. Check the TV for Example Domain.');
    });
  }
}
$('save').onclick = async () => {
  const app = $('apps').value;
  if (!app || !candidate) return notice('Choose a browser first.',true);
  const target = {...candidate,app};
  await chrome.storage.local.set({target});
  current(target);
  resetChoice();
  window.scrollTo(0,0);
  notice('Saved. Try a test link or click CeDe on any webpage.');
};
$('forget').onclick = async () => {
  await chrome.storage.local.remove('target');
  location.reload();
};
chrome.storage.local.get('target').then(({target})=>{
  current(target);
  if (!target) $('refresh').click();
});
