// Carrega os JSON de data/ e o câmbio do dia (BCE). A base de municípios (~100 KB) só carrega quando precisa.
const cache = {};
async function get(path) {
  if (!cache[path]) cache[path] = fetch(path).then(r => { if (!r.ok) throw new Error(path + ' ' + r.status); return r.json(); });
  return cache[path];
}

export async function loadCore() {
  const [meta, sources, official, items, detail, routes, consulates, checklists, impostos] = await Promise.all([
    'data/meta.json', 'data/sources.json', 'data/costs/official.json', 'data/costs/items.json',
    'data/cities/detail.json', 'data/visas/routes.json', 'data/consulates/brazil.json', 'data/daily-life/checklists.json', 'data/work/impostos.json',
  ].map(get));
  return {
    meta, sources: sources.sources, official: official.values, items: items.items, phases: items.phases,
    detail: detail.cities,
    routes: routes.routes, routeCats: routes.categories, routesNotIncluded: routes.not_included, routesDisclaimer: routes.disclaimer, longTerm: routes.long_term, consulates, checklists: checklists.lists, impostos,
  };
}

export const loadBase = () => get('data/cities/base.json');

// câmbio AUD→BRL: BCE do dia via frankfurter; sem internet usa a reserva do official.json
const FX_KEY = 'cz:fx';
export async function loadFx(official) {
  const reserva = official.cambio_aud_brl_reserva;
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(FX_KEY) || 'null'); } catch (e) { }
  const hoje = new Date().toISOString().slice(0, 10);
  if (salvo && salvo.fetched === hoje) return salvo;
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 6000);
    const j = await (await fetch('https://api.frankfurter.dev/v1/latest?base=AUD&symbols=BRL', { signal: ctl.signal })).json();
    if (j?.rates?.BRL) {
      const fx = { value: j.rates.BRL, retrieved_at: j.date, fetched: hoje, source_id: 'ecb-frankfurter', confidence: 'high', ttl_days: 1 };
      localStorage.setItem(FX_KEY, JSON.stringify(fx));
      return fx;
    }
  } catch (e) { }
  return salvo || { value: reserva.value, retrieved_at: reserva.retrieved_at, source_id: reserva.source_id, confidence: reserva.confidence, ttl_days: 1, offline: true };
}
