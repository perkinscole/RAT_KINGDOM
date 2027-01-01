// Copies the words and meters on the screen to friends elsewhere, so they stay sharp instead of being part of the video.
// Everything gets a number the first time it is sent. After that only changes go out.
const SKIP = new Set(['SCRIPT', 'CANVAS', 'VIDEO', 'STYLE', 'LINK']);
const skip = (n) => (n.nodeType !== 1 && n.nodeType !== 3) || SKIP.has(n.nodeName) || n.id === 'loading' || n.id === 'dim' || n.id === 'handy' || n.classList?.contains('online');
const hollow = (n) => n.classList?.contains('qr'); // friends get a code of their own in here

export class Mirror {
  constructor(root, send) {
    this.root = root; this.send = send; this.ids = new WeakMap(); this.nodes = new Map(); this.next = 1; this.last = 0;
    this.seen = new MutationObserver((list) => this.take(list)); this.clear();
  }
  clear() { this.attrs = new Map(); this.texts = new Set(); this.kids = new Set(); }
  start() { if (this.on) return; this.on = true; this.seen.observe(this.root, { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true }); }
  stop() { this.on = false; this.seen.disconnect(); this.clear(); this.nodes.clear(); this.ids = new WeakMap(); }
  take(list) {
    for (const m of list) {
      const n = m.target; if (!this.ids.has(n)) continue;
      if (m.type === 'childList') { if (!hollow(n)) this.kids.add(n); }
      else if (m.type === 'characterData') this.texts.add(n);
      else { let a = this.attrs.get(n); if (!a) this.attrs.set(n, a = new Map()); const was = a.get(m.attributeName); if (was) was.n++; else a.set(m.attributeName, { old: m.oldValue, n: 1 }); }
    }
  }
  pack(n) {
    const id = this.next++; this.ids.set(n, id); this.nodes.set(id, n); if (n.nodeType === 3) return { i: id, x: n.data };
    const a = {}; for (const { name, value } of n.attributes) a[name] = value;
    return { i: id, g: n.localName, s: n.namespaceURI.endsWith('svg') ? 1 : undefined, a, k: hollow(n) ? [] : this.children(n) };
  }
  children(n) { return [...n.childNodes].filter((c) => !skip(c)).map((c) => (this.ids.has(c) ? this.ids.get(c) : this.pack(c))); }
  whole() { this.stop(); this.start(); return { t: 'page', body: this.pack(this.root) }; }
  // Gathers what changed since the last time. Null if nothing did.
  changes() {
    this.take(this.seen.takeRecords()); const out = [];
    for (const n of this.kids) if (n.isConnected) out.push(['k', this.ids.get(n), this.children(n)]);
    for (const [n, a] of this.attrs) if (n.isConnected) for (const [name, { old, n: times }] of a) {
      const v = n.getAttribute(name); if (v !== old) out.push(['a', this.ids.get(n), name, v]); else if (name === 'class' && times > 1) out.push(['r', this.ids.get(n)]); // taken off and put back: play its animation again
    }
    for (const n of this.texts) if (n.isConnected) out.push(['x', this.ids.get(n), n.data]);
    this.clear(); if (this.kids.size || out.length) for (const [id, n] of this.nodes) if (!n.isConnected) { this.nodes.delete(id); this.ids.delete(n); }
    return out.length ? { t: 'diff', d: out } : null;
  }
}
