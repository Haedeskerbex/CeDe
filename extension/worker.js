const title = 'CeDe · Send to TV';
chrome.runtime.onInstalled.addListener(({reason}) => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({id:'send', title, contexts:['link','page']});
    chrome.contextMenus.create({id:'touchpad', title:'Open TV touchpad', contexts:['action']});
    chrome.contextMenus.create({id:'setup', title:'Choose TV or browser', contexts:['action']});
  });
  if (reason === 'install') chrome.runtime.openOptionsPage();
});

async function send(url, tabId) {
  const {target} = await chrome.storage.local.get('target');
  if (!target) return chrome.runtime.openOptionsPage();
  async function status(text, color, message) {
    await chrome.action.setBadgeBackgroundColor({tabId,color});
    await chrome.action.setBadgeText({tabId,text});
    await chrome.action.setTitle({tabId,title:message});
  }
  await status('…','#43526b','Connecting to TV');
  let error = 'Choose an HTTP or HTTPS page';
  if (/^https?:\/\//i.test(url || '')) {
    try {
      const result = await chrome.runtime.sendNativeMessage('org.cede.tv',{...target,op:'send',url});
      error = result.sent ? '' : result.error || 'Could not send link';
    } catch {
      error = 'Install the CeDe helper, then retry';
    }
  }
  await status(error?'!':'OK',error?'#ae3131':'#08766f',error || 'Sent to '+target.model);
  setTimeout(()=>status('', '#43526b',title).catch(()=>{}),9000);
}
chrome.action.onClicked.addListener(tab=>send(tab.url,tab.id));
chrome.contextMenus.onClicked.addListener((info,tab)=>{
  if (info.menuItemId === 'setup') chrome.runtime.openOptionsPage();
  else if (info.menuItemId === 'touchpad') openTouchpad();
  else send(info.linkUrl || info.pageUrl,tab.id);
});

function openTouchpad() {
  chrome.tabs.create({url: chrome.runtime.getURL('touchpad.html')});
}
chrome.commands.onCommand.addListener(command => {
  if (command === 'touchpad') openTouchpad();
});
