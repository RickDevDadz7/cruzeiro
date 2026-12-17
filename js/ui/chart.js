// Gráfico de progresso da poupança em SVG feito à mão (sem biblioteca).
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function savingsChart(sc, { w = 640, h = 240 } = {}) {
  const ids = ['otimista', 'realista', 'pessimista'];
  const series = ids.map(id => sc[id]).filter(Boolean);
  const maxM = Math.max(6, ...series.map(s => s.series.length - 1));
  const maxY = Math.max(1, ...series.flatMap(s => s.series.map(p => Math.max(p.saved, p.goal))));
  const pad = { l: 54, r: 12, t: 14, b: 28 };
  const X = m => pad.l + (m / maxM) * (w - pad.l - pad.r);
  const Y = v => h - pad.b - (v / maxY) * (h - pad.t - pad.b);
  const k = v => (v >= 1e6 ? (v / 1e6).toFixed(1) + ' mi' : Math.round(v / 1e3) + ' mil');
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = (maxY * i) / 4;
    g += `<line x1="${pad.l}" x2="${w - pad.r}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${pad.l - 6}" y="${Y(v) + 4}" class="ax" text-anchor="end">R$ ${k(v)}</text>`;
  }
  const passo = maxM > 36 ? 12 : maxM > 12 ? 6 : 3;
  for (let m = 0; m <= maxM; m += passo) g += `<text x="${X(m)}" y="${h - 8}" class="ax" text-anchor="middle">${m}m</text>`;
  const linha = (pts, cls) => `<polyline class="${cls}" points="${pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')}"/>`;
  for (const id of ids) {
    const s = sc[id]; if (!s) continue;
    g += linha(s.series.map(p => [p.m, p.goal]), `goal ${id}`);
    g += linha(s.series.map(p => [p.m, p.saved]), `saved ${id}`);
    if (s.reached) { const last = s.series.at(-1); g += `<circle cx="${X(last.m)}" cy="${Y(last.saved)}" r="4" class="dot ${id}"/>`; }
  }
  const desc = series.map(s => `${s.label}: ${s.months == null ? 'não alcança em 20 anos' : s.months + ' meses'}`).join('; ');
  return `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc('Progresso da poupança. ' + desc)}">${g}</svg>
  <div class="legend" aria-hidden="true"><span class="lg otimista">Otimista</span><span class="lg realista">Realista</span><span class="lg pessimista">Pessimista</span><span class="lg goal">tracejado = meta</span></div>`;
}
