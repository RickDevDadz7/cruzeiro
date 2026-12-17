// Recomendador de rotas de visto: compara o perfil com os requisitos publicados.
// Resultado por requisito: 'atende' | 'falta' | 'incerto'. Nunca promete aprovação.

export const CEFR = ['nenhum', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
// níveis do inglês nos vistos australianos (do menor para o maior)
export const EN_AU = ['nenhum', 'functional', 'vocational', 'competent', 'proficient', 'superior'];

// perfil aninhado → campos usados nas regras
export function flat(p = {}) {
  const n = x => (Number.isFinite(+x) && x !== null && x !== '' ? +x : null);
  return {
    idade: n(p.pessoal?.idade),
    estado_civil: p.pessoal?.estado_civil || null,
    dependentes: n(p.pessoal?.dependentes),
    parceiro_au: p.pessoal?.parceiro_au ?? null,
    wh_usado: p.pessoal?.wh_usado ?? null,
    naati_ccl: p.pessoal?.naati_ccl ?? null,
    formacao: p.formacao?.nivel || null,
    anos_superior: n(p.formacao?.anos_superior),
    experiencia_anos: n(p.formacao?.experiencia_anos),
    experiencia_au_anos: n(p.formacao?.experiencia_au_anos) ?? 0,
    estudou_australia: p.formacao?.estudou_australia ?? null,
    skills_assessment: p.formacao?.skills_assessment ?? null,
    ingles: p.idiomas?.ingles || null,
    ingles_teste: p.idiomas?.ingles_teste || null,
    oferta_emprego: p.objetivo?.oferta_emprego ?? null,
    salario_anual: n(p.objetivo?.salario_desejado) > 0 ? n(p.objetivo.salario_desejado) : null,
  };
}

function cmp(a, op, b) {
  const lang = typeof b === 'string' && CEFR.includes(b);
  const x = lang ? CEFR.indexOf(a) : a, y = lang ? CEFR.indexOf(b) : b;
  switch (op) {
    case '>=': return x >= y;
    case '>': return x > y;
    case '<=': return x <= y;
    case '<': return x < y;
    case '==': return x === y;
    case 'in': return b.includes(a);
    default: return false;
  }
}

// devolve true | false | null (null = falta informação no perfil)
export function test(check, f) {
  if (check.any) { const r = check.any.map(c => test(c, f)); return r.includes(true) ? true : r.includes(null) ? null : false; }
  if (check.all) { const r = check.all.map(c => test(c, f)); return r.includes(false) ? false : r.includes(null) ? null : true; }
  const v = f[check.field];
  if (v === null || v === undefined || v === '' || v === 'nao_sei') return null;
  return cmp(v, check.op, check.value);
}

// teste de pontos (189/190/491): experiência (fora + na Austrália) soma no máximo route.points.max_experiencia
export function pontos(route, f) {
  const itens = route.points?.items || [];
  let total = 0, exp = 0;
  const cap = route.points?.max_experiencia ?? Infinity;
  const detalhe = itens.map(i => {
    const ok = test(i.check, f) === true;
    if (ok) { if (/Experiência/i.test(i.text)) exp += i.points; else total += i.points; }
    return { ...i, ok };
  });
  total += Math.min(exp, cap);
  const faltam = ['idade', 'ingles_teste', 'experiencia_anos', 'formacao'].filter(k => f[k] == null || f[k] === 'nao_sei');
  return { total, detalhe, faltam };
}

const STATUS = { true: 'atende', false: 'falta', null: 'incerto' };
const fmt = x => Math.round(x).toLocaleString('pt-BR');

// ctx.fundosAUD: quanto você terá (em AUD) na data-alvo, vindo do simulador; ctx.extraAUD: custos que somam (ex.: curso)
export function evaluate(route, profile, official, ctx = {}) {
  const f = flat(profile);
  const reqs = route.requirements.map(r => {
    const c = r.check || {};
    let status, why = '';
    if (c.manual) {
      status = 'incerto';
      why = 'Depende de documento ou decisão de terceiros: confira na fonte.';
      if (c.hint) { const h = test(c.hint, f); why += h === false ? ' Pelo seu perfil, ainda pode faltar.' : h === true ? ' Pelo seu perfil, parece encaminhado.' : ''; }
    } else if (c.calc === 'aberto') {
      const v = official[c.ref];
      status = v?.value === 'aberta' ? 'atende' : v?.value ? 'falta' : 'incerto';
      why = v ? `Situação: ${v.value} (conferido em ${v.retrieved_at.split('-').reverse().join('/')}). ${v.notes || ''}` : 'Sem dado.';
    } else if (c.calc === 'pontos') {
      const p = pontos(route, f);
      status = p.total >= c.min ? 'atende' : p.faltam.length ? 'incerto' : 'falta';
      why = `${p.total} pontos com o que você respondeu; mínimo ${c.min}.${p.faltam.length ? ' Faltam respostas no perfil (idade, teste de inglês, experiência ou formação).' : ''} Mínimo não garante convite.`;
    } else if (c.calc === 'min_ref') {
      const v = official[c.ref]?.value, x = f[c.field];
      if (v == null || x == null) { status = 'incerto'; why = 'Informe o salário anual que espera (bloco D) para comparar.'; }
      else { status = x >= v ? 'atende' : 'falta'; why = `Você informou AUD ${fmt(x)} por ano; o mínimo é AUD ${fmt(v)}.`; }
    } else if (c.calc === 'fundos') {
      const v = official[c.ref]?.value;
      const precisa = v ? v * (c.meses ?? 1) + (c.mais ? ctx.extraAUD?.[c.mais] || 0 : 0) : null;
      if (!precisa || ctx.fundosAUD == null) { status = 'incerto'; why = 'Preencha o simulador (quanto tem, quanto guarda e a data) para comparar.'; }
      else { status = ctx.fundosAUD >= precisa ? 'atende' : 'falta'; why = `Precisa de ~AUD ${fmt(precisa)}; o simulador prevê ~AUD ${fmt(ctx.fundosAUD)} sobrando para isso na data-alvo.`; }
    } else {
      status = STATUS[test(c, f)];
      if (status === 'incerto') why = 'Falta essa informação no seu perfil.';
    }
    return { ...r, status, why };
  });
  const sts = reqs.map(r => r.status);
  const overall = sts.includes('falta') ? 'falta' : sts.every(s => s === 'atende') ? 'atende' : 'incerto';
  const score = reqs.reduce((s, r) => s + (r.status === 'atende' ? 1 : r.status === 'incerto' ? 0.5 : 0), 0) / reqs.length;
  return { id: route.id, name: route.name, overall, score, reqs };
}

export function recommend(routes, profile, official, ctx = {}) {
  return routes.map(r => evaluate(r, profile, official, ctx)).sort((a, b) => b.score - a.score);
}
