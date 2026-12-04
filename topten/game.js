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
  const PLAYER_COLORS = [
    { id: 'green', name: '森林绿', color: '#32694d', tint: '#e6f0e8' },
    { id: 'orange', name: '橘子橙', color: '#b65d20', tint: '#fbecdf' },
    { id: 'blue', name: '海洋蓝', color: '#356bb3', tint: '#e6eefb' },
    { id: 'pink', name: '莓果粉', color: '#b34b7d', tint: '#f9e6ef' },
    { id: 'purple', name: '葡萄紫', color: '#8053a8', tint: '#eee6f7' },
    { id: 'gold', name: '蜂蜜金', color: '#97700d', tint: '#f8f0d3' },
    { id: 'teal', name: '湖水青', color: '#217b7b', tint: '#def1ef' },
    { id: 'red', name: '番茄红', color: '#bb4444', tint: '#fbe6e3' },
    { id: 'slate', name: '石板灰', color: '#536477', tint: '#e8edf1' },
    { id: 'olive', name: '橄榄绿', color: '#6c762e', tint: '#eff1dd' },
  ];
  function normalizeColors(count, preferred = []) {
    const available = PLAYER_COLORS.map(c => c.id);
    // Reserve valid existing choices before filling empty or duplicate slots.
    const used = new Set();
    const result = Array.from({ length: count }, (_, i) => {
      const id = preferred[i];
      if (available.includes(id) && !used.has(id)) { used.add(id); return id; }
      return null;
    });
    return result.map(id => {
      if (id) return id;
      const free = available.find(candidate => !used.has(candidate));
      used.add(free); return free;
    });
  }
  const api = { shuffle, deal, score, PLAYER_COLORS, normalizeColors };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TopTenGame = api;
})(globalThis);
