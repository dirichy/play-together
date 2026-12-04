const { test } = require('node:test');
const assert = require('node:assert/strict');
const { patchChildren } = require('./dom.js');

// Minimal DOM fixture for verifying node identity and form state without a browser.
class Node {
  constructor(tag, attrs = {}, children = []) {
    this.nodeName = tag.toUpperCase(); this.nodeType = tag === '#text' ? 3 : 1;
    this.attrs = { ...attrs }; this.childNodes = []; this.parentNode = null;
    this.value = attrs.value || ''; this.checked = 'checked' in attrs;
    children.forEach(child => this.appendChild(child));
  }
  get attributes() { return Object.entries(this.attrs).map(([name, value]) => ({name, value})); }
  get lastChild() { return this.childNodes.at(-1); }
  getAttribute(name) { return this.attrs[name] ?? null; }
  hasAttribute(name) { return name in this.attrs; }
  setAttribute(name, value) { this.attrs[name] = value; }
  removeAttribute(name) { delete this.attrs[name]; }
  appendChild(node) { return this.insertBefore(node, null); }
  insertBefore(node, target) {
    if (node.parentNode) node.parentNode.removeChild(node);
    const index = target ? this.childNodes.indexOf(target) : this.childNodes.length;
    this.childNodes.splice(index, 0, node); node.parentNode = this; return node;
  }
  removeChild(node) { this.childNodes.splice(this.childNodes.indexOf(node), 1); node.parentNode = null; }
  replaceChild(node, old) { const index = this.childNodes.indexOf(old); this.removeChild(old); this.childNodes.splice(index, 0, node); node.parentNode = this; }
  cloneNode() { const node = new Node(this.nodeName, this.attrs, this.childNodes.map(child => child.cloneNode())); node.nodeType = this.nodeType; node.nodeValue = this.nodeValue; node.value = this.value; node.checked = this.checked; return node; }
}
const text = value => Object.assign(new Node('#text'), {nodeValue: value});
const root = children => new Node('main', {}, children);

test('changing a secret preserves the question, card and button nodes while removing old secret text', () => {
  const current = root([new Node('section', {id:'question'}, [text('题目')]), new Node('div', {id:'card'}, [text('隐藏')]), new Node('button', {}, [text('查看')])]);
  const [question, card, button] = current.childNodes;
  patchChildren(current, root([new Node('section', {id:'question'}, [text('题目')]), new Node('div', {id:'card'}, [text('7')]), new Node('button', {}, [text('隐藏')])]));
  assert.deepEqual(current.childNodes, [question, card, button]);
  assert.equal(card.childNodes[0].nodeValue, '7');
  patchChildren(current, root([new Node('section', {id:'question'}, [text('题目')]), new Node('div', {id:'card'}, [text('隐藏')]), new Node('button', {}, [text('查看')])]));
  assert.equal(card.childNodes[0].nodeValue, '隐藏');
});
test('sorting moves existing keyed player rows instead of replacing them', () => {
  const rows = [0,1,2].map(id => new Node('li', {'data-id': String(id)}, [text(`玩家 ${id}`)]));
  const current = root(rows);
  patchChildren(current, root([2,0,1].map(id => new Node('li', {'data-id': String(id)}, [text(`玩家 ${id}`)]))));
  assert.deepEqual(current.childNodes, [rows[2], rows[0], rows[1]]);
});
test('editing another setting preserves name inputs', () => {
  const input = new Node('input', {'data-player':'0', value:'小明'});
  const current = root([input]);
  patchChildren(current, root([new Node('input', {'data-player':'0', value:'小明'})]));
  assert.equal(current.childNodes[0], input);
  assert.equal(input.value, '小明');
});
