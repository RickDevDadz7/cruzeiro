// Simulador de poupança e prazo (peça central). Funções puras: sem DOM, testáveis no Node.
// Dinheiro guardado em BRL; meta em AUD convertida pelo câmbio (BRL por 1 AUD).

export const SCENARIOS = {
  otimista: { label: 'Otimista', fx: -0.05, cost: 0, delay: 0 },
  realista: { label: 'Realista', fx: 0, cost: 0, delay: 0 },
  pessimista: { label: 'Pessimista', fx: 0.10, cost: 0.15, delay: 2 },
};

const n = (x, d = 0) => (Number.isFinite(+x) ? +x : d);

// meta em BRL no mês m (a inflação brasileira corrói o poder de compra do que você guarda)
export function goalBRL({ goalAUD, fx, bufferPct = 0, inflationPct = 0 }, m = 0) {
  return n(goalAUD) * (1 + n(bufferPct) / 100) * n(fx) * Math.pow(1 + n(inflationPct) / 100, m / 12);
}

// mês a mês até alcançar a meta (ou maxMonths)
export function simulate(inp) {
  const { reserveBRL = 0, monthlyBRL = 0, growthPct = 0, maxMonths = 240 } = inp;
  const g = Math.pow(1 + n(growthPct) / 100, 1 / 12); // crescimento anual do aporte, aplicado por mês
  let saved = n(reserveBRL), aporte = n(monthlyBRL);
  const series = [{ m: 0, saved, goal: goalBRL(inp, 0) }];
  if (saved >= series[0].goal) return { months: 0, reached: true, series, goalBRL: series[0].goal };
  for (let m = 1; m <= maxMonths; m++) {
    saved += aporte;
    aporte *= g;
    const goal = goalBRL(inp, m);
    series.push({ m, saved, goal });
    if (saved >= goal) return { months: m, reached: true, series, goalBRL: goal };
  }
  return { months: null, reached: false, series, goalBRL: goalBRL(inp, maxMonths) };
}

// quanto guardar por mês para chegar em `months` meses (busca binária no aporte inicial)
export function requiredMonthly(inp, months) {
  months = Math.max(0, Math.round(n(months)));
  if (months === 0) return Math.max(0, goalBRL(inp, 0) - n(inp.reserveBRL)) > 0 ? null : 0;
  const ok = x => { const r = simulate({ ...inp, monthlyBRL: x, maxMonths: months }); return r.reached; };
  if (ok(0)) return 0;
  let lo = 0, hi = Math.max(1, goalBRL(inp, months));
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
  return Math.ceil(hi);
}

// "2027-12-01" vira data LOCAL (new Date("2027-12-01") seria meia-noite UTC = 30/11 no Brasil)
export function toDate(x) {
  if (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)) { const [y, m, d] = x.split('-').map(Number); return new Date(y, m - 1, d); }
  if (typeof x === 'string' && /^\d{4}-\d{2}$/.test(x)) { const [y, m] = x.split('-').map(Number); return new Date(y, m - 1, 1); }
  return new Date(x);
}

export function monthsBetween(from, to) {
  const a = toDate(from), b = toDate(to);
  return (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
}

export function addMonths(date, k) {
  const d = toDate(date);
  const dia = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + k);
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(dia, ultimo));
  return d;
}

// três cenários: câmbio pior/melhor, custo acima do previsto e visto demorando (meses a mais)
export function scenarios(inp, today = new Date(), sc = SCENARIOS) {
  const out = {};
  for (const [id, s] of Object.entries(sc)) {
    const x = { ...inp, fx: n(inp.fx) * (1 + s.fx), goalAUD: n(inp.goalAUD) * (1 + s.cost) };
    const r = simulate(x);
    const months = r.reached ? r.months + s.delay : null;
    out[id] = {
      ...s, ...r, months, fxUsed: x.fx, goalAUDUsed: x.goalAUD,
      date: months === null ? null : addMonths(today, months),
      needMonthly: inp.targetDate ? requiredMonthly(x, monthsBetween(today, inp.targetDate) - s.delay) : null,
    };
  }
  return out;
}
