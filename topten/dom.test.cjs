const { test } = require('node:test');
const assert = require('node:assert/strict');
const { patchChildren } = require('./dom.js');

const { Node } = require('./test-support/node.cjs');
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
