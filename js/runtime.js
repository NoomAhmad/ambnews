/* ==========================================================================
   mini-ui.js — a tiny hooks + DOM-diff runtime (no libraries, no build step)
   Provides: h(), Fragment, useState, useEffect, useRef, useMemo, mount()
   ========================================================================== */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var filter = function (s) { return s; };   // optional string post-processor (set via setFilter)
  var Fragment = { fragment: true };
  var SVG_ATTRS = {
    strokeWidth: 'stroke-width', strokeLinecap: 'stroke-linecap', strokeLinejoin: 'stroke-linejoin',
    strokeDasharray: 'stroke-dasharray', strokeDashoffset: 'stroke-dashoffset',
    fillOpacity: 'fill-opacity', strokeOpacity: 'stroke-opacity', fillRule: 'fill-rule',
    clipRule: 'clip-rule', stopColor: 'stop-color', stopOpacity: 'stop-opacity'
  };

  /* ---------- virtual nodes ---------- */
  function h(type, props, key) {
    props = props || {};
    if (type === Fragment) return props.children;
    if (typeof type === 'function') {
      var out = type(props);
      if (key != null && out && typeof out === 'object' && !Array.isArray(out) && out.key == null) out.key = key;
      return out;
    }
    return { type: type, props: props, key: key != null ? key : (props.key != null ? props.key : null) };
  }

  function flatten(children, out) {
    if (children == null || children === false || children === true) return out;
    if (Array.isArray(children)) {
      for (var i = 0; i < children.length; i++) flatten(children[i], out);
    } else if (typeof children === 'object') {
      out.push(children);
    } else {
      out.push({ type: '#text', text: filter(String(children)), key: null });
    }
    return out;
  }
  function kidsOf(v) {
    if (!v.kids) v.kids = flatten(v.props.children, []);
    return v.kids;
  }

  /* ---------- props ---------- */
  function setProp(el, k, val, old, svg) {
    if (k === 'children' || k === 'key' || k === 'ref' || k === 'value') return;
    if (/^on[A-Z]/.test(k)) {
      var ev = k.slice(2).toLowerCase();
      if (ev === 'change' && el.tagName !== 'SELECT') ev = 'input';
      el._h = el._h || {};
      if (!el._h[ev]) {
        el._h[ev] = { fn: null };
        el.addEventListener(ev, (function (slot) { return function (e) { if (slot.fn) slot.fn(e); }; })(el._h[ev]));
      }
      el._h[ev].fn = val;
      return;
    }
    if (k === 'className') { if (val == null || val === false) el.removeAttribute('class'); else el.setAttribute('class', val); return; }
    if (k === 'style') {
      var o = old || {}, n = val || {}, name;
      for (name in o) if (!(name in n)) { if (name.indexOf('--') === 0) el.style.removeProperty(name); else el.style[name] = ''; }
      for (name in n) {
        if (name.indexOf('--') === 0) el.style.setProperty(name, n[name]);
        else el.style[name] = n[name];
      }
      return;
    }
    var attr = k === 'tabIndex' ? 'tabindex' : (svg && SVG_ATTRS[k]) || k;
    if (val === false || val == null) {
      if (/^(aria|data)-/.test(attr) && val === false) el.setAttribute(attr, 'false');
      else el.removeAttribute(attr);
    } else if (val === true) {
      el.setAttribute(attr, /^(aria|data)-/.test(attr) ? 'true' : '');
    } else {
      el.setAttribute(attr, typeof val === 'string' ? filter(val) : val);
    }
  }
  function removeProp(el, k, old, svg) {
    if (k === 'children' || k === 'key' || k === 'ref' || k === 'value') return;
    if (/^on[A-Z]/.test(k)) {
      var ev = k.slice(2).toLowerCase();
      if (ev === 'change' && el.tagName !== 'SELECT') ev = 'input';
      if (el._h && el._h[ev]) el._h[ev].fn = null;
      return;
    }
    if (k === 'style') { setProp(el, 'style', {}, old, svg); return; }
    if (k === 'className') { el.removeAttribute('class'); return; }
    el.removeAttribute(k === 'tabIndex' ? 'tabindex' : (svg && SVG_ATTRS[k]) || k);
  }
  function updateProps(el, oldP, newP, svg) {
    var k;
    for (k in oldP) if (!(k in newP)) removeProp(el, k, oldP[k], svg);
    for (k in newP) if (newP[k] !== oldP[k]) setProp(el, k, newP[k], oldP[k], svg);
    if (newP.ref) newP.ref.current = el;
  }
  function applyValue(el, newP) {
    if (!('value' in newP)) return;
    var v = newP.value == null ? '' : String(newP.value);
    if (el.value !== v) el.value = v;
  }

  /* ---------- create / patch ---------- */
  function create(v, svg) {
    if (v.type === '#text') { v._dom = document.createTextNode(v.text); return v._dom; }
    svg = svg || v.type === 'svg';
    var el = svg ? document.createElementNS(SVG_NS, v.type) : document.createElement(v.type);
    v._dom = el;
    updateProps(el, {}, v.props, svg);
    var kids = kidsOf(v);
    for (var i = 0; i < kids.length; i++) el.appendChild(create(kids[i], svg && v.type !== 'foreignObject'));
    applyValue(el, v.props);
    return el;
  }

  function patch(oldV, newV, svg) {
    var dom = oldV._dom;
    newV._dom = dom;
    if (newV.type === '#text') { if (oldV.text !== newV.text) dom.nodeValue = newV.text; return dom; }
    svg = svg || newV.type === 'svg';
    updateProps(dom, oldV.props, newV.props, svg);
    reconcile(dom, kidsOf(oldV), kidsOf(newV), svg && newV.type !== 'foreignObject');
    applyValue(dom, newV.props);
    return dom;
  }

  function reconcile(parent, oldKids, newKids, svg) {
    var keyed = {}, unkeyed = [], used = [], i;
    for (i = 0; i < oldKids.length; i++) {
      var ok = oldKids[i];
      if (ok.key != null) keyed[ok.key] = ok; else unkeyed.push(ok);
    }
    var ui = 0, doms = [];
    for (i = 0; i < newKids.length; i++) {
      var nk = newKids[i], match = null;
      if (nk.key != null) {
        match = keyed[nk.key];
        if (match) delete keyed[nk.key];
      } else {
        match = unkeyed[ui++] || null;
      }
      if (match && match.type === nk.type) { used.push(match); doms.push(patch(match, nk, svg)); }
      else doms.push(create(nk, svg));
    }
    for (i = 0; i < oldKids.length; i++) {
      if (used.indexOf(oldKids[i]) === -1 && oldKids[i]._dom.parentNode === parent) parent.removeChild(oldKids[i]._dom);
    }
    for (i = 0; i < doms.length; i++) {
      var cur = parent.childNodes[i];
      if (cur !== doms[i]) parent.insertBefore(doms[i], cur || null);
    }
  }

  /* ---------- hooks ---------- */
  var slots = [], idx = 0, pending = [], scheduled = false;
  var rootFn = null, rootEl = null, prev = null;

  function useState(init) {
    var i = idx++;
    if (!slots[i]) {
      var s = { v: typeof init === 'function' ? init() : init };
      s.set = function (nv) {
        var val = typeof nv === 'function' ? nv(s.v) : nv;
        if (Object.is(val, s.v)) return;
        s.v = val; schedule();
      };
      slots[i] = s;
    }
    return [slots[i].v, slots[i].set];
  }
  function useRef(init) {
    var i = idx++;
    if (!slots[i]) slots[i] = { current: init };
    return slots[i];
  }
  function sameDeps(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
    return true;
  }
  function useMemo(fn, deps) {
    var i = idx++, s = slots[i];
    if (!s || !sameDeps(s.deps, deps)) s = slots[i] = { deps: deps, v: fn() };
    return s.v;
  }
  function useEffect(fn, deps) {
    var i = idx++, s = slots[i];
    if (!s) s = slots[i] = { deps: null, cleanup: null, first: true };
    if (s.first || !sameDeps(s.deps, deps)) { s.first = false; s.deps = deps; pending.push(s); s.fn = fn; }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    Promise.resolve().then(function () { scheduled = false; render(); });
  }

  function render() {
    idx = 0; pending = [];
    var tree = rootFn();
    if (!prev) { rootEl.appendChild(create(tree, false)); }
    else patch(prev, tree, false);
    prev = tree;
    var effs = pending; pending = [];
    effs.forEach(function (s) { if (s.cleanup) { s.cleanup(); s.cleanup = null; } });
    effs.forEach(function (s) { var c = s.fn(); s.cleanup = typeof c === 'function' ? c : null; });
  }

  function mount(component, container) { rootFn = component; rootEl = container; render(); }

  global.MiniUI = { setFilter: function (f) { filter = f; }, h: h, Fragment: Fragment, mount: mount,
    hooks: { useState: useState, useEffect: useEffect, useRef: useRef, useMemo: useMemo } };
})(window);
