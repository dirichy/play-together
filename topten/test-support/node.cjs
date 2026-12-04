// Minimal DOM fixture: node identity, form state and movement. No browser layout engine.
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
module.exports={Node};
