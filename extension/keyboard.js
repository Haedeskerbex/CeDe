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
addKeys(224, 'ControlLeft ShiftLeft AltLeft MetaLeft ControlRight ShiftRight AltRight MetaRight');

const pressed = new Set();
function forwardKey(event) {
  if (!event.isTrusted || document.pointerLockElement !== pad || !document.hasFocus()) return;
  if (event.key === 'Escape') {
    stop();
    return;
  }
  if (!ready || !keyboard) return;
  const usage = usages.get(event.code);
  if (!usage) return;
  event.preventDefault();
  if (event.type === 'keydown') {
    if (event.repeat || pressed.has(usage)) return;
    pressed.add(usage);
  } else if (!pressed.delete(usage)) return;

  let modifiers = 0;
  const keys = [];
  for (const code of pressed) {
    if (code >= 224) modifiers |= 1 << (code - 224);
    else if (keys.length < 6) keys.push(code);
  }
  sendInput({op: 'keys', modifiers, keys});
}
