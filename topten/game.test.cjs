const { test } = require('node:test');
const assert = require('node:assert/strict');
const game=require('./game.js');
const { deal, score } = game;

test('all supported player counts and captains get unique, valid numbers without captain', () => {
  for (let count = 3; count <= 10; count++) for (let captain = 0; captain < count; captain++) {
    const cards = deal(count, captain);
    assert.equal(cards.length, count - 1);
    assert.equal(new Set(cards.map(c => c.number)).size, count - 1);
    assert.equal(new Set(cards.map(c => c.id)).size, count - 1);
    assert.ok(cards.every(c => c.id !== captain && c.number >= 1 && c.number <= 10));
  }
});
test('scores complete, reversed and partially correct relative orders', () => {
  const cards = [{ id: 0, number: 2 }, { id: 1, number: 6 }, { id: 2, number: 9 }];
  assert.deepEqual(score([0, 1, 2], cards), { correct: 3, total: 3, percent: 100, perfect: true });
  assert.deepEqual(score([2, 1, 0], cards), { correct: 0, total: 3, percent: 0, perfect: false });
  assert.deepEqual(score([0, 2, 1], cards), { correct: 2, total: 3, percent: 67, perfect: false });
});
test('rejects missing or duplicate players in a submitted order', () => {
  const cards = deal(4, 0);
  assert.throws(() => score([1, 1, 2], cards));
  assert.throws(() => score([1, 2], cards));
  assert.throws(() => score([1, 2, 9], cards));
});
test('three-player games still score a meaningful comparison', () => {
  const cards = [{ id: 1, number: 3 }, { id: 2, number: 7 }];
  assert.equal(score([1, 2], cards).percent, 100);
  assert.equal(score([2, 1], cards).percent, 0);
});

test('captain participation includes everyone with unique numbers for every supported table size', () => {
  for (let count = 3; count <= 10; count++) for (let captain = 0; captain < count; captain++) {
    const cards = deal(count, captain, true);
    assert.equal(cards.length, count);
    assert.equal(new Set(cards.map(c => c.number)).size, count);
    assert.equal(new Set(cards.map(c => c.id)).size, count);
    assert.ok(cards.some(c => c.id === captain));
    assert.ok(cards.every(c => c.number >= 1 && c.number <= 10));
    if (count === 10) assert.deepEqual(cards.map(c => c.number).sort((a, b) => a - b), [1,2,3,4,5,6,7,8,9,10]);
  }
});
test('both captain modes score every participant, including a ten-person round', () => {
  for (const captainPlays of [true, false]) {
    const cards = deal(10, 4, captainPlays);
    const order = [...cards].sort((a, b) => a.number - b.number).map(c => c.id);
    const result = score(order, cards);
    assert.equal(result.perfect, true);
    assert.equal(result.total, captainPlays ? 45 : 36);
    assert.equal(score(order.reverse(), cards).percent, 0);
  }
});

test('dealing starts with the captain or next player and wraps around the player list', () => {
  assert.deepEqual(deal(4, 2, true).map(c => c.id), [2, 3, 0, 1]);
  assert.deepEqual(deal(4, 2, false).map(c => c.id), [3, 0, 1]);
  assert.deepEqual(deal(4, 3, true).map(c => c.id), [3, 0, 1, 2]);
  assert.deepEqual(deal(4, 3, false).map(c => c.id), [0, 1, 2]);
});

test('player colors migrate old settings and preserve valid unique choices', () => {
  const { normalizeColors, PLAYER_COLORS } = require('./game.js');
  assert.equal(new Set(normalizeColors(10)).size, 10);
  assert.deepEqual(normalizeColors(3, ['blue','orange','blue']), ['blue','orange','green']);
  assert.deepEqual(normalizeColors(3, ['invalid','green','red']), ['orange','green','red']);
  const choices = PLAYER_COLORS.map(c => c.id).reverse();
  assert.deepEqual(normalizeColors(10, choices), choices);
  assert.deepEqual(normalizeColors(3, choices), choices.slice(0,3));
});

test('personal devices generate stable questions and a number for every seat independent of captain participation',()=>{
  const questions=require('../data/questions/scale/general.js');
  for(let playerCount=3;playerCount<=10;playerCount++){
    const config={date:'2026-12-05',offset:0,playerCount,categories:['普通']};
    const a=game.personalRound(questions,config),b=game.personalRound(questions,config);
    assert.deepEqual(a,b);assert.equal(a.cards.length,playerCount);assert.equal(new Set(a.cards.map(c=>c.number)).size,playerCount);
    assert.ok(a.cards.every(c=>c.number>=1&&c.number<=10));
    const skipped=game.personalRound(questions,{...config,offset:playerCount});
    assert.notEqual(skipped.question.id,a.question.id);assert.notEqual(skipped.signature,a.signature);
    assert.equal(config.offset%playerCount,playerCount%playerCount);
  }
});
test('shared personal settings validate names, date and categories before replacing settings',()=>{
  const config={date:'2026-12-05',offset:3,names:['甲','乙','丙'],categories:['普通']};
  const imported=game.personalConfig(JSON.stringify(config),['普通']);assert.equal(imported.colors.length,3);
  for(const patch of [{names:['甲','甲','丙']},{date:'2026-02-29'},{offset:-1},{categories:['missing']},{names:['甲']}])assert.throws(()=>game.personalConfig({...config,...patch},['普通']));
});
