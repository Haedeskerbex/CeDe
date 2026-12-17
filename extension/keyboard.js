// USB usages are translated to Android virtual key events by the TV bridge.
const usages = new Map();
function addKeys(start, codes) {
  codes.split(' ').forEach((code, i) => usages.set(code, start + i));
}
addKeys(4, Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', c => 'Key' + c).join(' '));
addKeys(30, 'Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Enter');
addKeys(42, 'Backspace Tab Space Minus Equal BracketLeft BracketRight Backslash');
addKeys(51, 'Semicolon Quote Backquote Comma Period Slash CapsLock');
addKeys(58, 'F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 PrintScreen ScrollLock Pause');
addKeys(73, 'Insert Home PageUp Delete End PageDown ArrowRight ArrowLeft ArrowDown ArrowUp');
addKeys(83, 'NumLock NumpadDivide NumpadMultiply NumpadSubtract NumpadAdd NumpadEnter');
addKeys(89, 'Numpad1 Numpad2 Numpad3 Numpad4 Numpad5 Numpad6 Numpad7 Numpad8 Numpad9 Numpad0 NumpadDecimal IntlBackslash ContextMenu');
// Keep OS shortcuts local. Android can launch Assistant on a bare Meta
// release, including the release synthesized when a session closes.
function localShortcut(event) {
  if (event.metaKey || event.code.startsWith('Meta')) return true;
  if (event.code === 'Tab' && (event.ctrlKey || event.altKey)) return true;
  if (event.ctrlKey && /^(PageUp|PageDown|Digit[0-9]|Key[WTN])$/.test(event.code)) return true;
  return event.altKey && (event.code === 'F4' || event.code === 'Backquote');
}

const pressed = new Set();
function forwardKey(event) {
  if (!event.isTrusted || document.pointerLockElement !== pad || !document.hasFocus()) return;
  if (event.key === 'Escape') {
    stop();
    return;
  }
  if (!ready || !keyboard) return;
  const usage = usages.get(event.code);
  // Modifiers travel only with a non-modifier key, never by themselves.
  if (!usage) return;
  if (event.type === 'keydown') {
    if (localShortcut(event)) return;
    event.preventDefault();
    if (event.repeat || pressed.has(usage)) return;
    pressed.add(usage);
  } else {
    // Always release previously sent keys, even if modifiers changed.
    if (!pressed.delete(usage)) return;
    event.preventDefault();
  }
  const keys = Array.from(pressed).slice(0, 6);
  let modifiers = 0;
  if (keys.length) {
    if (event.shiftKey) modifiers |= 2;
    if (event.ctrlKey) modifiers |= 1;
    if (event.altKey) modifiers |= event.getModifierState('AltGraph') ? 64 : 4;
  }
  sendInput({op: 'keys', modifiers, keys});
}
