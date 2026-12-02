// Builds form fields bound to a settings group of the instrument
// (see src/main/tds/command-map.js). Changes are written immediately.

import { field, select, segmented, toggle, siInput, slider, setSelectValue } from './dom.js';

/**
 * @param {object} ctx  app context
 * @param {object} cfg
 * @param {string} cfg.group  group name in the command map
 * @param {number} [cfg.n]    channel / slot number
 * @param {object[]} cfg.fields [{ key, label, type, options, unit, hint, min, max, step, format }]
 * @param {Function} [cfg.onChange] called with (key, value, allValues) after a successful write
 */
export function groupForm(ctx, { group, n, fields, onChange }) {
  const controls = {};
  const rows = {};
  let values = {};

  const write = async (key, value) => {
    try {
      await ctx.call('writeGroup', group, { [key]: value }, n);
      values[key] = value;
      if (onChange) onChange(key, value, values);
    } catch {
      // error toast is shown by ctx.call; re-read to show the real device state
      await read();
    }
  };

  const els = fields.map((f) => {
    let control;
    switch (f.type) {
      case 'select':
        control = select(f.options, undefined, (v) => write(f.key, v));
        control.setValue = (v) => setSelectValue(control, v);
        control.setDisabled = (d) => (control.disabled = d);
        break;
      case 'segmented':
        control = segmented(f.options, undefined, (v) => write(f.key, v));
        break;
      case 'toggle':
        control = toggle(false, (v) => write(f.key, v), f.toggleLabel);
        break;
      case 'slider':
        control = slider(0, f, (v) => write(f.key, v));
        break;
      case 'si':
      default:
        control = siInput(NaN, f.unit || '', (v) => write(f.key, v));
        break;
    }
    controls[f.key] = control;
    const row = field(f.label, control, f.hint);
    rows[f.key] = row;
    return row;
  });

  const apply = (data) => {
    values = { ...data };
    for (const f of fields) {
      const v = data[f.key];
      if (v !== undefined && controls[f.key].setValue) controls[f.key].setValue(v);
    }
    const errorKeys = new Set((data._errors || []).map((e) => e.key));
    for (const f of fields) {
      rows[f.key].classList.toggle('unavailable', errorKeys.has(f.key));
      rows[f.key].title = errorKeys.has(f.key) ? ctx.t('common.notSupported') : '';
    }
  };

  const read = async () => {
    const data = await ctx.call('readGroup', group, n);
    apply(data);
    return data;
  };

  return { els, controls, rows, read, apply, get values() { return values; } };
}
