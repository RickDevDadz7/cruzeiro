// Ranking de cidades explicável: cada critério dá uma nota de 0 a 1 com o motivo; o peso vem do seu perfil.
// Critério sem dado numa cidade fica de fora da conta dela e aparece como "sem dado".
// Penalidade de dado pobre: nota final = nota × (0,7 + 0,3 × completude).

import { liquido, minimoAno } from './tax.js';

let TAX = null;
export const setTaxes = t => { TAX = t || null; };

const clamp = x => Math.max(0, Math.min(1, x));
const NF = [0, 1, 2].map(n => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: n, maximumFractionDigits: n }));
const fmt = x => NF[0].format(Math.round(x));
const dec = (x, n) => NF[n].format(Number(x));
const nomeCurto = s => String(s || '').replace(/ \((NSW|Vic\.|Qld|SA|WA|Tas\.|NT|ACT|OT)\)$/, '');
export { nomeCurto };

// "qualquer emprego no começo": Working Holiday (ou quem marcou) conta o salário mínimo e o desemprego
export function modoEntrada(p) {
  const t = p?.objetivo?.trabalho_inicial;
  if (t === 'qualquer') return true;
  if (t === 'minha_area') return false;
  return ['whm462', 'estudante500'].includes(p?.objetivo?.rota);
}
// regime de imposto do perfil: Working Holiday paga a tabela própria; residente permanente paga Medicare levy
export function regimeOf(p) {
  const r = p?.objetivo?.rota;
  if (r === 'whm462') return { regime: 'whm', medicare: false, txt: 'tabela de Working Holiday' };
  if (['skilled189', 'nominated190'].includes(r)) return { regime: 'residente', medicare: true, txt: 'residente fiscal, com Medicare levy de 2%' };
  return { regime: 'residente', medicare: false, txt: 'residente fiscal, isento do Medicare levy com o MES' };
}
export function pisoAno() { return TAX ? minimoAno(TAX) : null; }

// aluguel por semana que a pessoa vai pagar nesta cidade (estimado pelo Censo 2021)
export function moradiaSemana(c, p) {
  if (c.aluguel_sem == null) return null;
  const tipo = p?.moradia?.tipo;
  if (tipo === 'ape' || tipo === 'casa') return { aud: c.aluguel_sem, oque: 'casa/apê inteiro (mediana)', est: true };
  return { aud: Math.round(c.aluguel_sem / 2), oque: 'metade de uma casa/apê (dividindo com mais 1)', est: true };
}

export const CRITERIA = {
  custo: {
    label: 'Custo de moradia', weightKey: 'custo',
    score: (c, p) => {
      const a = c.aluguel_sem;
      if (a == null) return null;
      let s = clamp((550 - a) / 300); // 250/semana ou menos = cheia; 550 ou mais = zero
      const mm = moradiaSemana(c, p), orc = +p?.moradia?.orcamento_aud_semana;
      let why = `aluguel mediano de uma casa/apê inteiro: AUD ${fmt(a)} por semana (Censo 2021). AUD 250 = nota cheia, 550 = zero. Os aluguéis subiram bastante desde 2021: use para comparar cidades, não como preço de hoje`;
      let short = `aluguel ${a <= 330 ? 'barato' : a <= 430 ? 'médio' : 'caro'} (AUD ${fmt(a)}/sem em 2021)`;
      if (orc > 0 && mm) {
        const r = mm.aud / orc;
        if (r > 1) { s *= clamp(1 - (r - 1) / 0.5); why += `. ${mm.oque} ~AUD ${fmt(mm.aud)}/sem passa do seu orçamento de AUD ${fmt(orc)}`; short += ' · acima do seu orçamento'; }
        else why += `. ${mm.oque} ~AUD ${fmt(mm.aud)}/sem cabe no seu orçamento de AUD ${fmt(orc)}`;
      }
      return { s, why, short };
    },
  },
  emprego: {
    label: 'Mercado de trabalho', weightKey: 'emprego',
    score: c => {
      const d = c.desemprego, prox = c.gc_km == null ? null : clamp(1 - c.gc_km / 100);
      if (d == null && prox == null) return null;
      const sd = d == null ? null : clamp((9 - d) / 6); // 3% = cheia, 9% = zero
      const s = sd == null ? prox : prox == null ? sd : 0.6 * sd + 0.4 * prox;
      const perto = c.gc_km == null ? '' : c.gc_km === 0 ? 'é cidade de 100 mil+' : `${c.gc_km} km de ${nomeCurto(c.gc_nome)}`;
      return {
        s,
        why: `${d == null ? 'desemprego sem dado' : `desemprego ${dec(d, 1)}% (Censo de agosto/2021; 3% = cheia, 9% = zero)`} vale 60%; ${perto || 'sem distância'} (perto de cidade grande = mais vagas) vale 40%. Não conta vagas da sua área (sem dado aberto por município ainda).`,
        short: `${d == null ? '' : `desemprego ${d < 4 ? 'baixo' : d < 6 ? 'médio' : 'alto'} (${dec(d, 1)}%)`}${c.gc_km === 0 ? ', cidade grande' : ''}`,
      };
    },
  },
  salario: {
    label: 'Salário menos aluguel', weightKey: 'salario',
    score: (c, p) => {
      const entrada = modoEntrada(p), piso = entrada ? pisoAno() : null;
      const sal = entrada ? piso : c.salario_ano;
      if (sal == null) return null;
      const reg = regimeOf(p), lq = TAX ? liquido(sal, TAX, reg) : null;
      const mm = moradiaSemana(c, p), alAno = mm ? mm.aud * 52 : null;
      const base = lq ? lq.liquido : sal, sobra = alAno == null ? base : base - alAno;
      const [z, f] = entrada ? [20000, 36000] : [25000, 50000];
      const s = clamp((sobra - z) / (f - z));
      const fonte = entrada ? `salário mínimo nacional em tempo integral (AUD ${dec(TAX.salario_minimo_hora.value, 2)}/h × 38 h × 52; Fair Work Commission)` : `renda mediana de empregado no município (ABS, ano fiscal 2022-23)`;
      return {
        s,
        why: `${fonte}: AUD ${fmt(sal)} por ano${lq ? `, ~AUD ${fmt(lq.liquido)} líquido (${reg.txt}; estimativa sem compensações)` : ''}${alAno == null ? '' : ` menos ${mm.oque} (~AUD ${fmt(mm.aud)}/sem × 52 = ${fmt(alAno)})`} = sobra ~AUD ${fmt(sobra)} por ano. AUD ${fmt(z)} = zero, ${fmt(f)} = cheia. ${entrada ? 'É o mínimo da lei: a diferença entre cidades vem quase toda do aluguel.' : 'É a mediana de quem já trabalha lá: no começo costuma ser menos.'}`,
        short: `${entrada ? 'salário mínimo' : 'salário mediano'} ~AUD ${fmt(sal)}/ano${alAno == null ? '' : `, sobra ~AUD ${fmt(sobra)} após aluguel`}`,
      };
    },
  },
  comunidade: {
    label: 'Comunidade brasileira', weightKey: 'comunidade',
    score: c => (c.br_mil == null ? null : {
      s: clamp(c.br_mil / 5),
      why: `${fmt(c.br_n)} pessoas nascidas no Brasil moravam lá no Censo 2021 = ${dec(c.br_mil, 1)} por mil habitantes (ABS). 0 = zero, 5 por mil ou mais = nota cheia. Não conta quem chegou depois de 2021 nem filhos nascidos lá.`,
      short: `${fmt(c.br_n)} brasileiros (${dec(c.br_mil, 1)} por mil hab.)`,
    }),
  },
  internacional: {
    label: 'Ambiente internacional', weightKey: 'internacional',
    score: c => (c.nasc_fora_pct == null ? null : { s: clamp((c.nasc_fora_pct - 10) / 40), why: `${dec(c.nasc_fora_pct, 1)}% dos moradores nasceram fora da Austrália${c.outra_lingua_pct != null ? `; ${dec(c.outra_lingua_pct, 1)}% falam outra língua em casa` : ''} (Censo 2021). 10% = zero, 50% = cheia`, short: `${dec(c.nasc_fora_pct, 0)}% nascidos fora` }),
  },
  transporte: {
    label: 'Transporte público', weightKey: 'transporte',
    score: c => (c.transp_pct == null ? null : { s: clamp((c.transp_pct - 2) / 23), why: `${dec(c.transp_pct, 1)}% de quem trabalha ia de trem, bonde, ônibus ou balsa (Censo 2016, antes da pandemia). 2% = zero, 25% = cheia. Abaixo de 5%: na prática precisa de carro`, short: c.transp_pct >= 15 ? `dá para viver sem carro (${dec(c.transp_pct, 0)}% vão de transporte público)` : c.transp_pct >= 6 ? `transporte público razoável (${dec(c.transp_pct, 0)}%)` : `depende de carro (${dec(c.transp_pct, 0)}% de transporte público)` }),
  },
  universidade: {
    label: 'Universidades por perto', weightKey: 'universidade',
    score: c => (c.uni_km == null ? null : { s: clamp(0.6 * (1 - c.uni_km / 60) + 0.4 * Math.min(c.uni_25km / 5, 1)), why: `universidade mais perto: ${c.uni_nome} a ${dec(c.uni_km, 0)} km; ${c.uni_25km} universidade(s) a até 25 km (Wikidata, linha reta)`, short: c.uni_25km ? `${c.uni_25km} universidade(s) a até 25 km` : `universidade mais perto a ${fmt(c.uni_km)} km` }),
  },
  aeroporto: {
    label: 'Aeroporto grande perto', weightKey: 'aeroporto',
    score: c => (c.aero_km == null ? null : { s: clamp(1 - c.aero_km / 200), why: `${c.aero_km} km até ${c.aero_iata} (linha reta)`, short: `aeroporto ${c.aero_iata} a ${c.aero_km} km` }),
  },
  tamanho: {
    label: 'Tamanho da cidade', weightKey: '_tamanho',
    score: (c, p) => {
      const pref = p?.estilo?.tamanho;
      if (!pref || pref === 'tanto_faz' || c.pop == null) return null;
      const pop = c.pop, faixa = pop >= 300000 ? 'g' : pop >= 100000 ? 'm1' : pop >= 20000 ? 'm2' : 'p';
      const tabela = { grande: { g: 1, m1: 0.8, m2: 0.3, p: 0.05 }, media: { g: 0.3, m1: 0.8, m2: 1, p: 0.4 }, pequena: { g: 0.05, m1: 0.2, m2: 0.6, p: 1 } }[pref];
      const nome = { grande: 'grande', media: 'média', pequena: 'pequena' }[pref];
      return tabela ? { s: tabela[faixa], why: `${fmt(pop)} habitantes no município (2025); você prefere cidade ${nome}. Nas metrópoles cada bairro grande é um município (Sydney tem mais de 30)`, short: `${fmt(pop)} habitantes` } : null;
    },
  },
  // pedidos no perfil, sem dado aberto conferido ainda: aparecem como "sem dado" (nunca inventados)
  clima: { label: 'Clima', weightKey: 'clima', score: () => null },
  seguranca: { label: 'Segurança', weightKey: 'seguranca', score: () => null },
};

export const RELIABLE_MIN = 50; // % de completude

export function toCity(fields, row) {
  const c = {};
  fields.forEach((f, i) => { c[f] = row[i]; });
  return c;
}

export function weightsOf(profile) {
  const p = profile?.prioridades || {};
  const w = {};
  for (const [id, cr] of Object.entries(CRITERIA)) {
    w[id] = cr.weightKey === '_tamanho' ? (['grande', 'media', 'pequena'].includes(profile?.estilo?.tamanho) ? 5 : 0)
      : cr.weightKey === 'salario' && p.salario == null ? Math.max(+(p.custo ?? 5), +(p.emprego ?? 5))
      : cr.weightKey === 'transporte' && p.transporte == null ? (profile?.estilo?.transporte === 'carro' ? 2 : ['transporte', 'a_pe', 'bicicleta'].includes(profile?.estilo?.transporte) ? 7 : 4)
      : cr.weightKey === 'comunidade' && p.comunidade == null ? (profile?.estilo?.comunidade_br === true ? 7 : profile?.estilo?.comunidade_br === false ? 0 : 3)
      : +(p[cr.weightKey] ?? 5);
  }
  return w;
}

export function scoreCity(c, profile, weights = weightsOf(profile)) {
  const parts = [];
  let soma = 0, pesos = 0, pedidos = 0;
  for (const [id, cr] of Object.entries(CRITERIA)) {
    const w = weights[id] || 0;
    if (!w) continue;
    pedidos += w;
    const r = cr.score(c, profile);
    if (!r) { parts.push({ id, label: cr.label, weight: w, score: null, why: 'sem dado ainda' }); continue; }
    soma += w * r.s; pesos += w;
    parts.push({ id, label: cr.label, weight: w, score: r.s, why: r.why, short: r.short || r.why, points: w * r.s });
  }
  const completeness = c.completeness || 0;
  const raw = pesos ? soma / pesos : 0;
  const factor = 0.7 + 0.3 * (completeness / 100);
  return { raw, factor, final: raw * factor, coverage: pedidos ? pesos / pedidos : 0, completeness, parts };
}

export function rank(base, profile, { onlyReliable = true, state = '', size = '', query = '', limit = 50 } = {}) {
  const weights = weightsOf(profile);
  const q = query.trim().toLowerCase();
  const out = [];
  for (const row of base.rows) {
    const c = toCity(base.fields, row);
    if (onlyReliable && c.completeness < RELIABLE_MIN) continue;
    if (state && c.uf !== state) continue;
    if (size === 'grande' && !(c.pop >= 100000)) continue;
    if (size === 'media' && !(c.pop >= 20000 && c.pop < 100000)) continue;
    if (size === 'pequena' && !(c.pop < 20000)) continue;
    if (q && !c.nome.toLowerCase().includes(q)) continue;
    out.push({ city: c, ...scoreCity(c, profile, weights) });
  }
  out.sort((a, b) => b.final - a.final || (b.city.pop || 0) - (a.city.pop || 0));
  return { total: out.length, items: out.slice(0, limit), weights };
}

export function reasons(it, max = 3) {
  const comDado = it.parts.filter(p => p.score != null);
  const pros = comDado.filter(p => p.score >= 0.6).sort((a, b) => b.points - a.points).slice(0, max).map(p => p.short);
  const cons = comDado.filter(p => p.score < 0.35).sort((a, b) => b.weight - a.weight).slice(0, 2).map(p => p.short);
  const semDado = it.parts.filter(p => p.score == null).map(p => p.label);
  return { pros, cons, semDado };
}
