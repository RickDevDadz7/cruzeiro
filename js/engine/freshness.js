// Alerta de dado vencido: cada valor tem retrieved_at e ttl_days (câmbio 1 dia, custos 90 dias...).

export const DEFAULT_TTL = 90;

export function age(retrievedAt, today = new Date()) {
  const d = new Date(retrievedAt + 'T00:00:00');
  return Math.floor((today - d) / 86400000);
}

export function freshness(v, today = new Date()) {
  if (!v || !v.retrieved_at) return { days: null, ttl: null, stale: true };
  const ttl = v.ttl_days || DEFAULT_TTL;
  const days = age(v.retrieved_at, today);
  return { days, ttl, stale: days > ttl, verify: !!v.verify_before_use };
}

export function staleList(values, today = new Date()) {
  return Object.entries(values)
    .map(([id, v]) => ({ id, label: v.label || id, ...freshness(v, today) }))
    .filter(x => x.stale);
}
