// Export helpers for waveform data and measurement logs (pure functions).

/**
 * Builds a CSV table from transferred waveforms. Waveforms with the same
 * time base share one time column; otherwise each gets its own column pair.
 * @param {object[]} waves results of getWaveforms()
 * @param {string} sep column separator
 */
export function wavesToCsv(waves, sep = ',') {
  const valid = (waves || []).filter((w) => w && !w.skipped && w.values);
  if (!valid.length) return '';
  const sameBase = valid.every(
    (w) => w.values.length === valid[0].values.length && w.dx === valid[0].dx && w.x0 === valid[0].x0
  );
  const lines = [];
  const fmt = (v) => (Number.isFinite(v) ? Number(v.toPrecision(7)).toString() : '');
  if (sameBase) {
    lines.push([`Time (${valid[0].xUnit || 's'})`, ...valid.map((w) => `${w.source} (${w.yUnit || 'V'})`)].join(sep));
    const n = valid[0].values.length;
    for (let i = 0; i < n; i++) {
      const row = [fmt(valid[0].x0 + i * valid[0].dx)];
      for (const w of valid) row.push(fmt(w.values[i]));
      lines.push(row.join(sep));
    }
  } else {
    lines.push(valid.flatMap((w) => [`${w.source} time (${w.xUnit || 's'})`, `${w.source} (${w.yUnit || 'V'})`]).join(sep));
    const n = Math.max(...valid.map((w) => w.values.length));
    for (let i = 0; i < n; i++) {
      const row = [];
      for (const w of valid) {
        if (i < w.values.length) row.push(fmt(w.x0 + i * w.dx), fmt(w.values[i]));
        else row.push('', '');
      }
      lines.push(row.join(sep));
    }
  }
  return `${lines.join('\n')}\n`;
}

/** JSON export including the preamble (scaling) information. */
export function wavesToJson(waves, meta = {}) {
  const valid = (waves || []).filter((w) => w && !w.skipped && w.values);
  return JSON.stringify(
    {
      ...meta,
      waveforms: valid.map((w) => ({
        source: w.source,
        points: w.values.length,
        x0: w.x0,
        dx: w.dx,
        xUnit: w.xUnit,
        yUnit: w.yUnit,
        wfid: w.wfid,
        preamble: w.preamble,
        values: Array.from(w.values, (v) => Number(v.toPrecision(7)))
      }))
    },
    null,
    2
  );
}

/**
 * Measurement log as CSV.
 * @param {object[]} rows [{ time: Date|number, values: [{label, value, unit}] }]
 */
export function measurementLogToCsv(rows, sep = ',') {
  if (!rows.length) return '';
  const head = ['Timestamp', ...rows[0].values.map((v) => `${v.label}${v.unit ? ` (${v.unit})` : ''}`)];
  const lines = [head.join(sep)];
  for (const r of rows) {
    const ts = new Date(r.time).toISOString();
    lines.push([ts, ...r.values.map((v) => (Number.isFinite(v.value) && Math.abs(v.value) < 9e37 ? v.value : ''))].join(sep));
  }
  return `${lines.join('\n')}\n`;
}
