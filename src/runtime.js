// A small renderer for the screens in src/screens. Each screen is a template plus a class with
// renderVals(); {{ name }} is looked up in what that returns. Only changed parts of the page are touched.
(() => {
  const defs = {}, waiting = new Set(), SVG = 'http://www.w3.org/2000/svg';
  const camel = (s) => s.replace(/-(\w)/g, (m, c) => c.toUpperCase());

  class DCLogic {
    constructor(props) { this.props = props; this.state = {}; }
    setState(o) { this.state = Object.assign({}, this.state, typeof o === 'function' ? o(this.state) : o); if (this.__draw) this.__draw(); }
    renderVals() { return {}; }
  }

  // ---- templates
  const parts = (s) => { const out = []; let i = 0; s.replace(/\{\{\s*([\s\S]*?)\s*\}\}/g, (m, e, at) => { if (at > i) out.push(s.slice(i, at)); out.push([e]); i = at + m.length; }); if (i < s.length) out.push(s.slice(i)); return out; };
  const look = (path, sc) => {
    if (path === 'true') return true; if (path === 'false') return false; if (/^-?\d/.test(path)) return +path;
    let v = sc; for (const k of path.split('.')) { if (v === undefined || v === null) return undefined; v = v[k]; } return v;
  };
  const value = (p, sc) => p.length === 1 ? (typeof p[0] === 'string' ? p[0] : look(p[0][0], sc)) : p.map((x) => { if (typeof x === 'string') return x; const v = look(x[0], sc); return v === undefined || v === null ? '' : v; }).join('');
  const compile = (n) => {
    if (n.nodeType === 3) return { k: 't', p: parts(n.nodeValue) };
    if (n.nodeType !== 1) return null;
    const tag = n.localName, kids = () => [...n.childNodes].map(compile).filter(Boolean), at = (a) => parts(n.getAttribute(a) || '');
    if (tag === 'sc-if') return { k: 'if', v: at('value'), c: kids() };
    if (tag === 'sc-for') return { k: 'for', v: at('list'), as: n.getAttribute('as'), c: kids() };
    const attrs = [...n.attributes].filter((a) => !/^hint-/.test(a.name));
    if (tag === 'dc-import') return { k: 'c', name: n.getAttribute('name'), a: attrs.filter((a) => a.name !== 'name').map((a) => [camel(a.name), parts(a.value)]) };
    return { k: 'e', tag, svg: n.namespaceURI === SVG, a: attrs.filter((a) => !/^on/.test(a.name)).map((a) => [a.name, parts(a.value)]), on: attrs.filter((a) => /^on/.test(a.name)).map((a) => [a.name.slice(2), parts(a.value)]), c: kids() };
  };
  const tpl = (d) => { if (!d.ast) { const t = document.createElement('template'); t.innerHTML = d.html; d.ast = [...t.content.childNodes].map(compile).filter(Boolean); } return d.ast; };

  // ---- template + values -> nodes to draw
  const tree = (list, sc) => list.map((n) => {
    if (n.k === 't') { const v = value(n.p, sc); return { k: 't', v: v === undefined || v === null || v === false ? '' : String(v) }; }
    if (n.k === 'if') return { k: 'f', c: value(n.v, sc) ? tree(n.c, sc) : [] };
    if (n.k === 'for') return { k: 'f', c: (value(n.v, sc) || []).map((x) => ({ k: 'f', c: tree(n.c, Object.assign({}, sc, { [n.as]: x })) })) };
    if (n.k === 'c') { const p = {}; for (const [a, v] of n.a) { const x = value(v, sc); if (x !== undefined) p[a] = x; } return { k: 'c', name: n.name, p }; }
    const a = {}, on = {};
    for (const [k, v] of n.a) { let x = value(v, sc); if (x === undefined || x === null || (x === false && !/^aria-/.test(k))) continue; x = String(x); if (k === 'href' && /\.dc\.html/.test(x)) x = '#' + x; a[k] = x; }
    for (const [k, v] of n.on) on[k] = value(v, sc);
    return { k: 'e', tag: n.tag, svg: n.svg, a, on, c: tree(n.c, sc) };
  });

  // ---- drawing
  const born = [];
  const listen = (el, k) => el.addEventListener(k.replace(/capture$/, ''), (e) => { const f = el.__on[k]; if (f) f(e); }, /capture$/.test(k));
  const mount = (v, par, before) => {
    if (v.k === 't') par.insertBefore(v.el = document.createTextNode(v.v), before);
    else if (v.k === 'e') {
      const el = v.el = v.svg ? document.createElementNS(SVG, v.tag) : document.createElement(v.tag);
      for (const k in v.a) el.setAttribute(k, v.a[k]);
      el.__on = v.on; for (const k in v.on) listen(el, k);
      v.c.forEach((x) => mount(x, el, null)); par.insertBefore(el, before);
    } else if (v.k === 'f') { par.insertBefore(v.end = document.createComment(''), before); v.c.forEach((x) => mount(x, par, v.end)); }
    else { par.insertBefore(v.end = document.createComment(''), before); start(v); }
  };
  const start = (v) => {
    const d = defs[v.name]; if (!d) { waiting.add(v); return; }
    const o = v.o = new d.Comp(v.p); let due = false; v.on = true;
    v.c = tree(tpl(d), o.renderVals()); v.c.forEach((x) => mount(x, v.end.parentNode, v.end));
    o.__draw = () => { if (due || !v.on) return; due = true; queueMicrotask(() => { due = false; if (v.on) redraw(v); }); };
    born.push(o);
  };
  const redraw = (v) => { const c = tree(tpl(defs[v.name]), v.o.renderVals()); pair(v.c, c, v.end); v.c = c; settle(); };
  const drop = (v) => {
    v = v.live || v;
    if (v.k === 'c') { v.on = false; waiting.delete(v); if (v.o && v.o.componentWillUnmount) v.o.componentWillUnmount(); (v.c || []).forEach(drop); v.end.remove(); }
    else if (v.k === 'f') { v.c.forEach(drop); v.end.remove(); }
    else { if (v.c) v.c.forEach(inside); v.el.remove(); }
  };
  // parts that go away with their parent still need to be told
  const inside = (v) => { v = v.live || v; if (v.k === 'c') { v.on = false; waiting.delete(v); if (v.o && v.o.componentWillUnmount) v.o.componentWillUnmount(); } if (v.c) v.c.forEach(inside); };
  const pair = (a, b, end) => {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i++) patch(a[i], b[i]);
    for (let i = n; i < a.length; i++) drop(a[i]);
    for (let i = n; i < b.length; i++) mount(b[i], end.parentNode, end);
  };
  const same = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every((x) => a[x] === b[x]); };
  const patch = (a, b) => {
    if (a.k === 't') { b.el = a.el; if (a.v !== b.v) b.el.nodeValue = b.v; }
    else if (a.k === 'f') { b.end = a.end; pair(a.c, b.c, b.end); }
    else if (a.k === 'e') {
      const el = b.el = a.el; el.__on = b.on;
      for (const k in b.a) if (a.a[k] !== b.a[k]) el.setAttribute(k, b.a[k]);
      for (const k in a.a) if (!(k in b.a)) el.removeAttribute(k);
      a.c.forEach((x, i) => patch(x, b.c[i]));
    } else {
      // a screen keeps its own state: the live record moves to the new tree
      const old = a.live || a; b.live = old;
      if (!old.o) { old.p = b.p; return; }
      if (!same(old.p, b.p)) { old.p = old.o.props = b.p; redraw(old); }
    }
  };
  const settle = () => { while (born.length) { const o = born.shift(); if (o.componentDidMount) o.componentDidMount(); } };

  window.BeERP = {
    add(name, html, make) { defs[name] = { html, Comp: make(DCLogic) }; },
    show(name, el) { el.textContent = ''; mount({ k: 'c', name, p: {} }, el, null); settle(); },
    ready() { [...waiting].forEach((v) => { if (defs[v.name]) { waiting.delete(v); start(v); } }); settle(); },
  };
})();
