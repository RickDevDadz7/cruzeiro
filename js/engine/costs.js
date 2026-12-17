// Montador de custos: soma os itens de data/costs/items.json para a cidade e a rota escolhidas (tudo em AUD).
// Cada linha diz de onde veio o número: oficial | calculado | seu | faltando.

const num = x => (x === '' || x === null || x === undefined || !Number.isFinite(+x) ? null : +x);
export const semanaParaMes = s => Math.round(s * 52 / 12);

export function buildCosts({ items, official, route, city, user = {}, profile = {} }) {
  const linhas = [];
  // aluguel do mês: o que você digitou > o da cidade (estimado pelo Censo)
  const aluguelMes = num(user.aluguel) ?? num(city?.room?.value);
  const aluguelFonte = num(user.aluguel) !== null ? 'voce' : city?.room?.source_id || null;
  for (const it of items) {
    if (it.routes && route && !it.routes.includes(route.id)) continue;
    if (it.if_profile === 'pets' && !profile?.pessoal?.animais?.tem) continue;
    const l = { id: it.id, phase: it.phase, label: it.label, notes: it.notes || '', kept: !!it.kept, aud: null, kind: 'faltando', source_id: null, verify: false, estimated: false };
    const manual = num(user[it.id]);
    if (manual !== null) Object.assign(l, { aud: manual, kind: 'seu', source_id: 'voce' });
    else if (it.ref) {
      const v = official[it.ref];
      if (v && v.value !== null) Object.assign(l, { aud: v.value, kind: 'oficial', source_id: v.source_id, verify: !!v.verify_before_use, notes: l.notes || v.notes || '' });
    } else if (it.calc === 'taxa_rota') {
      const v = route?.fee_ref ? official[route.fee_ref] : null;
      if (v?.value != null) Object.assign(l, { aud: v.value, kind: 'oficial', source_id: v.source_id, verify: true, notes: `${v.label}: valor "a partir de" do candidato principal. Familiares pagam à parte.` });
      else if (v) l.notes = v.notes || l.notes;
    } else if (it.calc === 'fundos_rota') {
      const v = route?.funds_ref ? official[route.funds_ref] : null;
      if (route && !route.funds_ref) Object.assign(l, { aud: 0, kind: 'calculado', notes: 'Esta rota não tem valor fixo publicado de dinheiro mínimo (o sustento vem do salário ou de você). Leve uma reserva mesmo assim.' });
      else if (v) Object.assign(l, { aud: v.value * (route.funds_months || 1), kind: 'calculado', source_id: v.source_id, verify: true, notes: `${v.label}: ${v.notes}` });
    } else if (it.calc === 'aluguel') {
      if (aluguelMes !== null) Object.assign(l, { aud: aluguelMes, kind: aluguelFonte === 'voce' ? 'seu' : 'calculado', source_id: aluguelFonte });
      if (aluguelFonte !== 'voce' && city?.room?.estimated) Object.assign(l, { estimated: true, verify: true, notes: city.room.notes || l.notes });
    } else if (it.calc === 'bond') {
      const k = official.bond_max_semanas;
      const sem = num(user.aluguel) !== null ? num(user.aluguel) * 12 / 52 : num(city?.room?.semana);
      if (sem !== null && k) Object.assign(l, { aud: Math.round(sem * k.value), kind: 'calculado', source_id: k.source_id, estimated: true, notes: `Teto em NSW: ${k.value} semanas de aluguel. Em quarto dividido costuma ser menos; outros estados têm regra própria.` });
    }
    linhas.push(l);
  }
  const soma = f => linhas.filter(f).reduce((s, l) => s + (l.aud || 0), 0);
  const antes = soma(l => l.phase === 'antes'), chegada = soma(l => l.phase === 'chegada'), mensal = soma(l => l.phase === 'mensal');
  const faltando = linhas.filter(l => l.kind === 'faltando');
  return {
    linhas,
    totais: { antes, chegada, mensal, meta: antes + chegada },
    faltando: faltando.map(l => l.id),
    completo: faltando.length === 0,
    maiores: [...linhas].filter(l => l.aud).sort((a, b) => b.aud - a.aud).slice(0, 3),
  };
}
