// Tiny DOM helpers – no framework, just functions that build elements.

import { icon } from './icons.js';
import { parseSI, formatSI } from '../../shared/format.js';

/**
 * Creates an element. h('div', { class: 'x', onClick: fn }, 'text', child)
 * Attributes starting with "on" become event listeners.
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [prop, val] of Object.entries(v)) {
        if (prop.startsWith('--')) el.style.setProperty(prop, val);
        else el.style[prop] = val;
      }
    }
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === undefined || c === null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function card({ title, sub, actions, cls = '', style } = {}, ...body) {
  return h(
    'div',
    { class: `card ${cls}`, style },
    title || actions
      ? h('div', { class: 'card-head' },
        h('div', {}, title ? h('div', { class: 'card-title' }, title) : null, sub ? h('div', { class: 'card-sub' }, sub) : null),
        actions ? h('div', { class: 'actions' }, actions) : null)
      : null,
    ...body
  );
}

export function field(label, control, hint) {
  return h('div', { class: 'field' }, h('label', {}, label), control, hint ? h('div', { class: 'hint' }, hint) : null);
}

export function button(label, onClick, { variant = '', iconName, title, small = false, disabled = false, id } = {}) {
  return h(
    'button',
    {
      class: `btn ${variant} ${small ? 'small' : ''} ${label ? '' : 'icon-only'}`,
      onClick,
      title,
      disabled,
      id,
      type: 'button'
    },
    iconName ? icon(iconName) : null,
    label || null
  );
}

/**
 * <select> with options [{ value, label }] (or plain values).
 */
export function select(options, value, onChange, { disabled = false } = {}) {
  const el = h('select', { disabled, onChange: () => onChange && onChange(decode(el.value)) });
  setOptions(el, options, value);
  return el;
}

export function setOptions(el, options, value) {
  clear(el);
  for (const o of options) {
    const opt = typeof o === 'object' ? o : { value: o, label: String(o) };
    el.append(h('option', { value: encode(opt.value) }, opt.label));
  }
  if (value !== undefined) el.value = encode(value);
}

function encode(v) {
  return typeof v === 'number' ? `n:${v}` : `s:${v}`;
}

function decode(v) {
  if (v.startsWith('n:')) return Number(v.slice(2));
  return v.startsWith('s:') ? v.slice(2) : v;
}

/** Sets the value of a select created by select(). */
export function setSelectValue(el, value) {
  if (value === undefined || value === null) return;
  const enc = encode(value);
  if (![...el.options].some((o) => o.value === enc)) {
    // keep unknown device values visible
    el.append(h('option', { value: enc }, String(value)));
  }
  el.value = enc;
}

export function segmented(options, value, onChange) {
  const wrap = h('div', { class: 'segmented' });
  const buttons = options.map((o) => {
    const opt = typeof o === 'object' ? o : { value: o, label: String(o) };
    const b = h('button', { type: 'button', title: opt.title || '' }, opt.label);
    b.dataset.value = encode(opt.value);
    b.addEventListener('click', () => {
      set(opt.value);
      if (onChange) onChange(opt.value);
    });
    wrap.append(b);
    return b;
  });
  const set = (v) => {
    for (const b of buttons) b.classList.toggle('active', b.dataset.value === encode(v));
  };
  set(value);
  wrap.setValue = set;
  wrap.setDisabled = (d) => buttons.forEach((b) => (b.disabled = d));
  return wrap;
}

export function toggle(checked, onChange, label) {
  const input = h('input', { type: 'checkbox', checked: Boolean(checked) });
  input.addEventListener('change', () => onChange && onChange(input.checked));
  const el = h('label', { class: 'toggle' }, input, h('span', { class: 'track' }), label ? h('span', {}, label) : null);
  el.input = input;
  el.setValue = (v) => (input.checked = Boolean(v));
  el.setDisabled = (d) => (input.disabled = d);
  return el;
}

/**
 * Text input for numbers with SI prefixes ("2m", "500u"). Commits on Enter/blur.
 */
export function siInput(value, unit, onCommit, { digits = 4, placeholder = '' } = {}) {
  const input = h('input', { type: 'text', placeholder, spellcheck: false });
  const show = (v) => {
    input.value = Number.isFinite(v) ? formatSI(v, '', digits).trim() : '';
    input.dataset.value = String(v);
  };
  const commit = () => {
    const v = parseSI(input.value);
    if (!Number.isFinite(v)) {
      show(Number(input.dataset.value));
      return;
    }
    if (String(v) !== input.dataset.value) {
      input.dataset.value = String(v);
      if (onCommit) onCommit(v);
    }
    show(v);
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input.blur();
  });
  input.addEventListener('blur', commit);
  show(value);
  const wrap = h('div', { class: 'input-unit' }, input, h('span', { class: 'unit' }, unit));
  wrap.input = input;
  wrap.setValue = (v) => {
    if (document.activeElement !== input) show(v);
  };
  wrap.setDisabled = (d) => (input.disabled = d);
  return wrap;
}

/** Range slider with a numeric read-out. */
export function slider(value, { min, max, step, unit = '', format = (v) => v }, onCommit) {
  const out = h('span', { class: 'mono', style: { minWidth: '72px', textAlign: 'right' } });
  const input = h('input', { type: 'range', min, max, step, value });
  const show = () => (out.textContent = `${format(Number(input.value))}${unit}`);
  input.addEventListener('input', show);
  input.addEventListener('change', () => onCommit && onCommit(Number(input.value)));
  show();
  const wrap = h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, input, out);
  wrap.setValue = (v) => {
    if (document.activeElement !== input && Number.isFinite(v)) {
      input.value = v;
      show();
    }
  };
  wrap.setDisabled = (d) => (input.disabled = d);
  return wrap;
}

export function notice(content, type = '') {
  return h('div', { class: `notice ${type}` }, icon(type === 'warn' || type === 'err' ? 'alert' : 'info'), h('div', {}, content));
}

export function progressBar() {
  const inner = h('div');
  const el = h('div', { class: 'progress' }, inner);
  el.set = (fraction) => {
    el.classList.toggle('indeterminate', fraction === null);
    inner.style.width = fraction === null ? '' : `${Math.max(0, Math.min(1, fraction)) * 100}%`;
  };
  return el;
}

/** Escapes text for safe use in innerHTML. */
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

/** base64 <-> bytes helpers */
export function base64ToBlob(b64, mime) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function dataUrlToBase64(dataUrl) {
  return String(dataUrl).split(',')[1] || '';
}

export function textToBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
