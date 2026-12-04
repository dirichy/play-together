/* Shared, dependency-free game rules. */
(function (root) {
  'use strict';
  function shuffle(values, random = Math.random) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  function deal(playerCount, captain, captainPlays = false) {
    if (!Number.isInteger(playerCount) || playerCount < 3 || playerCount > 10) throw new Error('需要 3～10 位玩家');
    if (!Number.isInteger(captain) || captain < 0 || captain >= playerCount) throw new Error('队长无效');
    const numbers = shuffle(Array.from({ length: 10 }, (_, i) => i + 1));
    return Array.from({ length: playerCount }, (_, offset) => (captain + offset) % playerCount).filter(id => captainPlays || id !== captain).map((id, i) => ({ id, number: numbers[i] }));
  }
  function score(order, cards) {
    if (order.length !== cards.length || new Set(order).size !== cards.length || order.some(id => !cards.some(c => c.id === id))) throw new Error('排序必须包含全部答题玩家，且不能重复');
    const numbers = new Map(cards.map(c => [c.id, c.number]));
    let correct = 0;
    const total = order.length * (order.length - 1) / 2;
    for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) if (numbers.get(order[i]) < numbers.get(order[j])) correct++;
    return { correct, total, percent: total ? Math.round(correct / total * 100) : 100, perfect: correct === total };
  }
  const api = { shuffle, deal, score };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TopTenGame = api;
})(globalThis);
