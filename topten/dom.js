/* Update existing nodes so focus, scroll and unchanged content stay in place. */
(function (root) {
  'use strict';
  const key = node => node.nodeType === 1
    ? node.getAttribute('id') || (node.hasAttribute('data-id') ? `row:${node.getAttribute('data-id')}` : node.hasAttribute('data-player') ? `input:${node.getAttribute('data-player')}` : null)
    : null;
  const compatible = (a, b) => a.nodeType === b.nodeType && a.nodeName === b.nodeName && key(a) === key(b);
  function patchNode(current, next) {
    if (current.nodeType !== 1) {
      if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
      return;
    }
    for (const attr of [...current.attributes]) if (!next.hasAttribute(attr.name)) current.removeAttribute(attr.name);
    for (const attr of [...next.attributes]) if (current.getAttribute(attr.name) !== attr.value) current.setAttribute(attr.name, attr.value);
    patchChildren(current, next);
    if (current.nodeName === 'INPUT') {
      if (current.value !== next.value) current.value = next.value;
      if (current.checked !== next.checked) current.checked = next.checked;
    }
  }
  function patchChildren(parent, nextParent) {
    const desired = [...nextParent.childNodes];
    for (let i = 0; i < desired.length; i++) {
      const next = desired[i];
      let current = parent.childNodes[i];
      if (current && !compatible(current, next) && key(next)) {
        const existing = [...parent.childNodes].slice(i + 1).find(node => compatible(node, next));
        if (existing) { parent.insertBefore(existing, current); current = existing; }
      }
      if (!current) parent.appendChild(next.cloneNode(true));
      else if (!compatible(current, next)) parent.replaceChild(next.cloneNode(true), current);
      else patchNode(current, next);
    }
    while (parent.childNodes.length > desired.length) parent.removeChild(parent.lastChild);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { patchChildren };
  else root.TopTenDOM = { patchChildren };
})(globalThis);
