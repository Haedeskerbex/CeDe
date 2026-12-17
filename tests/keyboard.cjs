const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const pad = {};
const reports = [];
const context = vm.createContext({
  pad, ready: true, keyboard: true,
  document: {pointerLockElement: pad, hasFocus: () => true},
  sendInput: r => reports.push(structuredClone(r))
});
vm.runInContext(fs.readFileSync('extension/keyboard.js', 'utf8'), context);
function key(code, flags = {}, type = 'keydown') {
  let prevented = false;
  context.forwardKey({code, type, isTrusted: true, preventDefault: () => prevented = true,
    getModifierState: () => false, ...flags});
  return prevented;
}
for (const [code, flags] of [
  ['MetaLeft', {metaKey:true}], ['KeyA', {metaKey:true}], ['MetaRight', {}],
  ['ControlLeft', {ctrlKey:true}], ['Tab', {ctrlKey:true,shiftKey:true}],
  ['AltLeft', {altKey:true}], ['Tab', {altKey:true}], ['PageDown', {ctrlKey:true}],
  ['Digit2', {ctrlKey:true}], ['KeyW', {ctrlKey:true}]
]) {
  assert.equal(key(code,flags),false);
  assert.equal(key(code,{},'keyup'),false);
}
assert.equal(reports.length,0);
for (const [code,flags,usage,modifiers] of [
  ['KeyA',{shiftKey:true},4,2], ['KeyC',{ctrlKey:true},6,1],
  ['Tab',{},43,0], ['ArrowDown',{},81,0]
]) {
  assert(key(code,flags));
  assert.deepEqual(reports.pop(),{op:'keys',keys:[usage],modifiers});
  assert(key(code,{metaKey:true},'keyup'));
  assert.deepEqual(reports.pop(),{op:'keys',keys:[],modifiers:0});
}
