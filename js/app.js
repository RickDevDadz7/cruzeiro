// Cruzeiro — app (telas). by Riktarov
import { loadCore, loadBase, loadFx } from './data.js';
import { loadProfile, saveProfile, clearProfile, loadState, saveState, emptyProfile, getPath, setPath, exportProfile, importProfile } from './store.js';
import { scenarios, simulate, toDate } from './engine/savings.js';
import { buildCosts, semanaParaMes } from './engine/costs.js';
import { liquido } from './engine/tax.js';
import { rank, CRITERIA, RELIABLE_MIN, toCity, scoreCity, reasons, setTaxes, modoEntrada, regimeOf, pisoAno, moradiaSemana, nomeCurto } from './engine/ranking.js';
import { recommend, pontos, flat } from './engine/routes.js';
import { initTheme, setScene } from './ui/theme.js';
import { timeline } from './engine/timeline.js';
import { freshness, staleList } from './engine/freshness.js';
import { BLOCKS, KEY_FIELDS, nsLabel, NS_VALUE } from './ui/interview.js';
import { savingsChart } from './ui/chart.js';
import { NATIVE, UPD, updLabel, updNew, updAuto, updStart, updCheck, updOpen, updDismiss, updDismissed, onUpdate, registerSW } from './update.js';

const $ = s => document.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (x, d = 0) => (x == null || !Number.isFinite(+x) ? '—' : (+x).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const aud = (x, d = 0) => (x == null ? '—' : `AUD ${nf(x, d)}`);
const brl = x => (x == null ? '—' : `R$ ${nf(x)}`);
const dt = d => (d ? toDate(d).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }) : '—');
const dia = s => (s ? toDate(s).toLocaleDateString('pt-BR') : '—');
const CONF = { high: 'alta', medium: 'média', low: 'baixa' };
const CAPITAIS = ['17200', '24600', '31000', '57080', '40070', '89399', '62810', '71000', '33430'];

let D, P, S, FX, BASE = null, baseLoading = null;
const example = () => fetch('profile.example.json').then(r => r.json()).then(p => { delete p._aviso; return p; });

// ---------- pedacinhos de interface
function src(id) {
  if (!id) return '<span class="src none">sem fonte</span>';
  if (id === 'voce') return '<span class="src you">valor seu</span>';
  const s = D.sources[id];
  return s?.url ? `<a class="src" href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : `<span class="src">${esc(s?.name || id)}</span>`;
}
function stamp(v) {
  if (!v) return '';
  if (v.value === null || v.value === undefined) return '<span class="badge warn">dado incompleto</span>';
  const f = freshness(v);
  return `<span class="stamp">coletado em ${dia(v.retrieved_at)} · confiança ${CONF[v.confidence] || '?'}${v.verify_before_use ? ' · <b>conferir antes de usar</b>' : ''}${f.stale ? ' · <span class="badge warn">vencido</span>' : ''}</span>`;
}
const fmtVal = v => (v.value == null ? '<span class="badge warn">dado incompleto</span>' : v.currency === 'AUD' ? aud(v.value, v.value % 1 ? 2 : 0) : esc(typeof v.value === 'number' ? nf(v.value, v.value % 1 ? 2 : 0) : v.value));
const ST = { atende: ['ok', '✓ atende'], falta: ['no', '✕ falta'], incerto: ['maybe', '? incerto'] };
const pill = s => `<span class="pill ${ST[s][0]}">${ST[s][1]}</span>`;
const card = (inner, cls = '') => `<section class="card ${cls}">${inner}</section>`;
const sign = (t, sub = '') => `<header class="sign"><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</header>`;
function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
const estado = uf => BASE?.siglas?.[uf] || uf;
const cityName = c => `${nomeCurto(c.nome)} (${estado(c.uf)})`;

// ---------- cálculo do plano (usado no painel, simulador, rotas e impressão)
const OUTRA = { code: 'outra', name: 'Outra cidade', room: null };
const cityLabel = p => p.city.code === 'outra' ? 'outra cidade (você digita o aluguel)' : p.cityDefault ? `${p.city.name} (a que mais combina, troque no Plano)` : p.city.name;
const ROTA_PERFIL = () => { const r = P?.objetivo?.rota; return r && !['decidindo', 'nao_sei'].includes(r) && D.routes.some(x => x.id === r) ? r : null; };
function currentRoute() {
  let id = S.route || ROTA_PERFIL();
  if (!id) { const ev = recommend(D.routes, P || emptyProfile(), D.official, {}); id = (ev.find(x => x.overall !== 'falta') || ev[0]).id; }
  return D.routes.find(r => r.id === id) || D.routes[0];
}
const routeWhy = () => (S.route ? 'escolha sua' : ROTA_PERFIL() ? 'a que você marcou na entrevista' : 'a que mais combina com o seu perfil');
// cidade para o cálculo: qualquer município da base, com o aluguel estimado pelo Censo 2021
function cityFor(code) {
  if (!code) return null;
  if (code === 'outra') return OUTRA;
  const row = BASE?.rows.find(r => r[0] === code);
  if (!row) return null;
  const c = toCity(BASE.fields, row), m = moradiaSemana(c, P);
  return { code, name: cityName(c), room: m == null ? null : { value: semanaParaMes(m.aud), semana: m.aud, source_id: 'abs-regional', estimated: true,
    notes: `Estimativa: ${m.oque}, pela mediana do Censo 2021 nesta cidade (AUD ${nf(c.aluguel_sem)} por semana a casa/apê inteiro). Os aluguéis subiram bastante desde 2021: procure anúncios (Flatmates, Domain, realestate.com.au) e digite o valor real.` } };
}
// a cidade que mais combina com o perfil (recalcula só quando o perfil muda)
let AUTO = { key: null, code: null };
function autoCity() {
  if (!BASE) return null;
  const key = JSON.stringify(P || null);
  if (AUTO.key !== key) AUTO = { key, code: rank(BASE, P || emptyProfile(), { limit: 1 }).items[0]?.city.code || null };
  return AUTO.code;
}
function plan() {
  const route = currentRoute();
  const city = (S.cityChosen || S.city === 'outra' ? cityFor(S.city) : cityFor(autoCity())) || OUTRA;
  const cityDefault = !S.cityChosen && S.city !== 'outra';
  const costs = buildCosts({ items: D.items, official: D.official, route, city, user: S.costs, profile: P });
  const f = P?.financeiro || {};
  const fx = +S.fxManual || FX.value;
  const inp = {
    goalAUD: costs.totais.meta, fx, reserveBRL: +f.reserva_brl || 0, monthlyBRL: +f.aporte_brl || 0,
    growthPct: +f.crescimento_pct || 0, inflationPct: +f.inflacao_pct || 0, bufferPct: +f.buffer_pct || 0,
    targetDate: P?.objetivo?.chegada || null,
  };
  const sc = scenarios(inp);
  // quanto você terá na data-alvo (realista), descontando os outros custos: vai para a regra "fundos"
  let fundosAUD = null;
  if (inp.targetDate && (inp.reserveBRL || inp.monthlyBRL)) {
    const meses = Math.max(0, (toDate(inp.targetDate).getFullYear() - new Date().getFullYear()) * 12 + toDate(inp.targetDate).getMonth() - new Date().getMonth());
    const r = simulate({ ...inp, goalAUD: 1e12, maxMonths: meses });
    const comp = costs.linhas.find(l => l.id === 'comprovacao')?.aud || 0, curso = costs.linhas.find(l => l.id === 'curso')?.aud || 0;
    fundosAUD = r.series.at(-1).saved / fx - (costs.totais.meta - comp - curso);
  }
  const rotas = recommend(D.routes, P || emptyProfile(), D.official, { fundosAUD, extraAUD: { curso: +S.costs.curso || 0 } });
  return { route, city, cityDefault, costs, inp, sc, fx, rotas, fundosAUD };
}
const naoSei = (prof, path) => getPath(prof, path) === NS_VALUE || (prof?.naosei || []).includes(path);
function gaps() { return P ? KEY_FIELDS.filter(k => { const v = getPath(P, k); return !naoSei(P, k) && (v === null || v === undefined || v === ''); }) : KEY_FIELDS; }
const qLabel = path => BLOCKS.flatMap(b => b.qs.map(q => ({ ...q, b: b.id }))).find(q => q.p === path);

// aviso fixo: a cota do Brasil no Work and Holiday
function avisoCota() {
  const v = D.official.whm_status_brasil;
  if (!v || v.value === 'aberta') return '';
  return card(`<p class="warnline"><b>Work and Holiday para brasileiros: cota ${esc(v.value).toUpperCase()}</b> (conferido em ${dia(v.retrieved_at)}). O Brasil tem ${nf(D.official.whm_cota_brasil?.value)} vagas por ano e hoje não aceita pedidos novos. Pode reabrir: confira antes de gastar com isso. ${src(v.source_id)}</p>`, 'slim');
}

// ---------- telas
const views = {};

views.painel = () => {
  if (!P) return sign('Cruzeiro', 'Seu guia do sonho australiano: do perfil ao plano, com números que têm fonte.') +
    avisoCota() +
    card(`<h2>Comece pela entrevista</h2><p>São 10 blocos curtos (A a J). Suas respostas ficam <b>só neste aparelho</b>. No fim você vê quanto juntar, em quanto tempo, qual visto combina e quais cidades olhar primeiro.</p>
    <div class="row"><a class="btn primary" href="#entrevista">Começar entrevista</a><button class="btn" data-act="exemplo">Ver com perfil de exemplo</button></div>
    <label class="btn ghost file">Carregar meu profile.json<input type="file" accept="application/json" data-act="import" hidden></label>`) + legal();
  const p = plan(), r = p.sc.realista, g = gaps(), velhos = staleList(D.official).filter(x => x.id !== 'cambio_aud_brl_reserva');
  const prox = timeline(P.objetivo.chegada || new Date(Date.now() + 3e10), p.route.id, S.timeline).find(m => !S.done['tl:' + m.id]);
  return sign(`Olá! Rumo à Austrália ${P.objetivo.chegada ? 'em ' + dt(P.objetivo.chegada) : ''}`, `Visto: <b>${esc(p.route.name)}</b> · Custos calculados com: <b>${esc(cityLabel(p))}</b>`) +
    updBanner() + avisoCota() +
    `<div class="kpis">
      <div class="kpi"><small>Meta total</small><b>${aud(p.costs.totais.meta)}</b><span>${brl(p.costs.totais.meta * p.fx * (1 + (+P.financeiro.buffer_pct || 0) / 100))} com folga de ${nf(P.financeiro.buffer_pct)}%</span></div>
      <div class="kpi"><small>Prazo (realista)</small><b>${r.months == null ? 'não fecha' : r.months + ' meses'}</b><span>${r.date ? 'por volta de ' + dt(r.date) : 'aumente o aporte'}</span></div>
      <div class="kpi"><small>Guardar por mês p/ a data</small><b>${r.needMonthly == null ? '—' : brl(r.needMonthly)}</b><span>${P.objetivo.chegada ? 'para ' + dt(P.objetivo.chegada) : 'defina a data no bloco D'}</span></div>
    </div>` +
    pendencias(p, g, velhos) +
    card(`<h2>Próximo passo</h2>${prox ? `<p class="big">${esc(prox.label)}</p><p class="muted">até ${dia(prox.date.toISOString().slice(0, 10))} ${prox.late ? '<span class="badge warn">atrasado</span>' : ''} · prazo sugerido (suposição, ajuste na linha do tempo)</p>` : '<p>Tudo marcado. 🎉</p>'}<a href="#linha">Linha do tempo →</a>`) +
    card(`<h2>Vistos que mais combinam</h2><ul class="rlist">${p.rotas.slice(0, 3).map(x => `<li><a href="#rotas" data-act="abrirRota" data-id="${x.id}">${esc(x.name)}</a>${pill(x.overall)}</li>`).join('')}</ul><p class="small"><a href="#rotas">Ver os ${D.routes.length} vistos →</a></p>`) +
    card(`<h2>Cidades que mais combinam com você</h2><div id="topcities"><p class="muted">Calculando…</p></div><p class="small muted">${COMO_CURTO} <a href="#cidades">Ver o ranking e como a nota é feita →</a></p>`) +
    '<p class="row center"><a class="btn" href="#imprimir">🖨 Imprimir / PDF do plano</a></p>' + legal();
};
views.painel.after = async () => {
  if (!P) return;
  const b = await getBase();
  const r = rank(b, P, { limit: 3 });
  const el = $('#topcities');
  if (el) el.innerHTML = `<ol class="clist">${r.items.map(it => cityRow(it)).join('')}</ol>${r.items.length > 1 && r.items[0].final - r.items[r.items.length - 1].final <= 0.03 ? '<p class="small muted">As notas estão muito próximas: não é uma vencedora clara. Compare vagas e quartos reais.</p>' : ''}`;
};

const COMO_CURTO = 'A nota junta dados oficiais do ABS por município: aluguel (Censo 2021), salário menos aluguel (ABS 2023 ou o mínimo da lei), desemprego, brasileiros morando lá, gente de fora, transporte público, tamanho, aeroporto e universidades. Clima e segurança ainda não entram.';
function pendencias(p, g, velhos) {
  const itens = [];
  if (!p.costs.completo) itens.push(`${p.costs.faltando.length} custo(s) sem valor — a meta está abaixo do real. <a href="#plano">Completar</a>`);
  if (g.length) itens.push(`Perfil incompleto: ${g.map(k => esc(qLabel(k)?.l || k)).join(' · ')}. <a href="#perfil">Ver</a>`);
  if (velhos.length) itens.push(`Reconferir: ${velhos.map(v => esc(v.label)).join(', ')}`);
  return itens.length ? card(`<details class="pend"><summary>⚠ ${itens.length} pendência(s)</summary><ul>${itens.map(i => `<li>${i}</li>`).join('')}</ul></details>`, 'slim') : '';
}
function legal() {
  return '<footer class="legal"><p><b>Aviso:</b> o Cruzeiro não é aconselhamento jurídico, financeiro ou migratório. Confirme tudo no site do Department of Home Affairs (immi.homeaffairs.gov.au) ou com um agente de migração registrado (MARA). Nenhum resultado aqui significa "você será aprovado".</p><p class="by">by Riktarov</p></footer>';
}

// ----- entrevista
views.entrevista = (arg) => {
  const i = Math.max(0, BLOCKS.findIndex(b => b.id === arg));
  const b = BLOCKS[i], prof = P || emptyProfile();
  const campo = q => {
    if (q.if && !q.if(prof)) return '';
    const v = getPath(prof, q.p), id = 'q-' + q.p.replace(/\./g, '-');
    let input;
    const ns = nsLabel(q), nsOn = naoSei(prof, q.p);
    const chip = (ov, ol, extra = '') => `<button type="button" role="radio" aria-checked="${v === ov}" class="chip ${v === ov ? 'on' : ''} ${extra}" data-set="${q.p}" data-v='${JSON.stringify(ov)}'>${esc(ol)}</button>`;
    if (q.t === 'choice') input = `<div class="chips" role="radiogroup" aria-labelledby="${id}">${q.o.map(([ov, ol]) => chip(ov, ol)).join('')}${ns ? chip(NS_VALUE, ns, 'ns') : ''}</div>`;
    else if (q.t === 'range') input = `<div class="range"><input id="${id}i" type="range" min="0" max="10" value="${v ?? 5}" data-path="${q.p}" data-num aria-labelledby="${id}"><output>${v ?? 5}</output></div>`;
    else input = `<input id="${id}i" type="${q.t === 'month' ? 'month' : q.t === 'number' ? 'number' : 'text'}" inputmode="${q.t === 'number' ? 'decimal' : 'text'}" ${q.min != null ? `min="${q.min}"` : ''} ${q.max != null ? `max="${q.max}"` : ''} value="${esc(q.t === 'month' && v ? String(v).slice(0, 7) : v ?? '')}" data-path="${q.p}" ${q.t === 'number' ? 'data-num' : ''} ${q.t === 'month' ? 'data-month' : ''} aria-labelledby="${id}">`;
    if ((q.t === 'number' || q.t === 'month') && ns) input = `<div class="row nsrow">${nsOn ? input.replace('value="', 'disabled value="') : input}<button type="button" class="chip ns ${nsOn ? 'on' : ''}" aria-pressed="${nsOn}" data-act="naosei" data-p="${q.p}">${esc(ns)}</button></div>`;
    return `<div class="q"><label id="${id}" for="${id}i">${esc(q.l)}</label>${q.help ? `<small class="muted">${esc(q.help)}</small>` : ''}${input}</div>`;
  };
  return `<div class="steps" aria-label="Blocos da entrevista">${BLOCKS.map((x, j) => `<a href="#entrevista/${x.id}" class="${j === i ? 'on' : j < i ? 'done' : ''}" aria-current="${j === i ? 'step' : 'false'}">${x.id}</a>`).join('')}</div>` +
    sign(`${b.icon} Bloco ${b.id}: ${b.title}`, b.help || `Bloco ${i + 1} de ${BLOCKS.length} · salva sozinho`) +
    card(b.qs.map(campo).join('')) +
    `<div class="row between">${i ? `<a class="btn" href="#entrevista/${BLOCKS[i - 1].id}">← Voltar</a>` : '<span></span>'}${i < BLOCKS.length - 1 ? `<a class="btn primary" href="#entrevista/${BLOCKS[i + 1].id}">Próximo →</a>` : '<a class="btn primary" href="#perfil">Ver resumo do perfil ✓</a>'}</div>`;
};

// ----- perfil
views.perfil = () => {
  if (!P) return sign('Perfil') + card('<p>Você ainda não tem perfil.</p><a class="btn primary" href="#entrevista">Começar entrevista</a>');
  const g = gaps();
  const linha = q => {
    const v = getPath(P, q.p), ns = naoSei(P, q.p);
    const vazio = !ns && (v === null || v === undefined || v === '');
    const txt = ns ? nsLabel(q) || 'Não sei' : q.t === 'choice' ? (q.o.find(o => o[0] === v)?.[1] ?? '') : q.t === 'month' && v ? dt(v) : v;
    return `<li class="${vazio ? 'gap' : ''}"><span>${esc(q.l)}</span><b>${vazio ? '—' : esc(txt)}</b></li>`;
  };
  return sign('Seu perfil', 'Fica só neste aparelho. Exporte para guardar uma cópia.') +
    (g.length ? card(`<p class="warnline">Lacunas importantes: ${g.map(k => `<a href="#entrevista/${qLabel(k)?.b}">${esc(qLabel(k)?.l)}</a>`).join(' · ')}</p>`, 'slim') : card('<p>✓ Perfil sem lacunas importantes.</p>', 'slim')) +
    BLOCKS.map(b => card(`<div class="row between"><h2>${b.icon} ${b.id} · ${b.title}</h2><a href="#entrevista/${b.id}">editar</a></div><ul class="kv">${b.qs.filter(q => !q.if || q.if(P)).map(linha).join('')}</ul>`)).join('') +
    card('<h2>Guardar e levar</h2><div class="row"><button class="btn" data-act="export">Exportar profile.json</button><label class="btn file">Importar<input type="file" accept="application/json" data-act="import" hidden></label><button class="btn danger" data-act="apagar">Apagar meus dados</button></div>');
};

// ----- simulador + montador de custos
views.plano = () => {
  const p = plan();
  const linhas = ph => p.costs.linhas.filter(l => l.phase === ph).map(l => `<tr class="${l.kind}">
      <td>${esc(l.label)}${l.notes ? `<small class="muted">${esc(l.notes)}</small>` : ''}</td>
      <td class="num">${l.kind === 'faltando' || l.kind === 'seu' ? `<input type="number" inputmode="decimal" min="0" aria-label="${esc(l.label)} em dólares australianos" placeholder="AUD" value="${S.costs[l.id] ?? ''}" data-cost="${l.id}">` : aud(l.aud)}</td>
      <td><span class="tag ${l.kind}">${{ oficial: 'oficial', calculado: l.estimated ? 'estimado' : 'calculado', seu: 'seu', faltando: 'faltando' }[l.kind]}</span>${l.verify ? '<span class="tag verify" title="conferir antes de usar">conferir</span>' : ''}<br>${l.source_id && l.source_id !== 'voce' ? src(l.source_id) : ''}</td></tr>`).join('');
  const sc = p.sc;
  const cardSc = id => { const s = sc[id]; return `<div class="sc ${id}"><small>${s.label}</small><b>${s.months == null ? 'não fecha' : s.months + ' meses'}</b><span>${s.date ? dt(s.date) : '—'}</span><span class="muted small">câmbio ${nf(s.fxUsed, 2)} · meta ${aud(s.goalAUDUsed)}${s.delay ? ` · +${s.delay} meses de visto` : ''}</span>${s.needMonthly != null ? `<span class="small">p/ a data: ${brl(s.needMonthly)}/mês</span>` : ''}</div>`; };
  const inp = (path, label, extra = '') => `<label class="f"><span>${label}</span><input type="number" inputmode="decimal" value="${esc(getPath(P || emptyProfile(), path) ?? '')}" data-path="${path}" data-num ${extra}></label>`;
  const opcoes = [...new Set([p.city.code, ...CAPITAIS].filter(c => c && c !== 'outra'))].map(cityFor).filter(Boolean);
  return sign('Plano: quanto e quando', 'Simulador de poupança + montador de custos (em dólar australiano)') +
    respostaDireta(p) +
    card(`<h2>Escolhas</h2><div class="grid2">
      <label class="f"><span>Visto</span><select data-st="route">${D.routes.map(r => `<option value="${r.id}" ${r.id === p.route.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>
      <label class="f"><span>Cidade para calcular os custos</span><select data-st="city">${opcoes.map(c => `<option value="${c.code}" ${c.code === p.city.code ? 'selected' : ''}>${esc(c.name)}${p.cityDefault && c.code === p.city.code ? ' (a melhor para você)' : ''}</option>`).join('')}<option value="outra" ${p.city.code === 'outra' ? 'selected' : ''}>Outra cidade (eu digito o aluguel)</option></select></label></div>
      <p class="small muted">Sem escolha sua, o cálculo usa <b>a cidade que mais combina com você</b> no ranking. O aluguel é <b>estimado</b> pelo Censo 2021 (está mais caro hoje): digite o valor real que achar em anúncios. Para trocar de cidade: aqui, ou no botão "Calcular meu plano com esta cidade" na página de qualquer cidade.</p>`) +
    card(`<h2>Simulador</h2><div class="grid3">
      ${inp('financeiro.reserva_brl', 'Já guardado (R$)', 'min="0"')}
      ${inp('financeiro.aporte_brl', 'Guardo por mês (R$)', 'min="0"')}
      ${inp('financeiro.crescimento_pct', 'Aporte cresce por ano (%)', 'min="0"')}
      ${inp('financeiro.inflacao_pct', 'Inflação no Brasil (% ao ano)', 'min="0"')}
      ${inp('financeiro.buffer_pct', 'Folga de segurança (%)', 'min="0"')}
      <label class="f"><span>Chegada desejada</span><input type="month" value="${esc((P?.objetivo?.chegada || '').slice(0, 7))}" data-path="objetivo.chegada" data-month></label>
      <label class="f"><span>Câmbio (R$ por 1 AUD)</span><input type="number" step="0.01" inputmode="decimal" placeholder="${nf(FX.value, 4)}" value="${S.fxManual || ''}" data-st="fxManual"></label>
    </div>
    <p class="stamp">Câmbio ${FX.offline ? 'de reserva (sem internet)' : 'do BCE'}: ${nf(FX.value, 4)} em ${dia(FX.retrieved_at)} · ${src('ecb-frankfurter')}. O banco cobra spread e IOF por cima. Folga, inflação e cenários são <b>suposições suas</b>.</p>
    <div class="scs">${cardSc('otimista')}${cardSc('realista')}${cardSc('pessimista')}</div>
    ${savingsChart(sc, { w: Math.min(640, Math.max(320, innerWidth - 56)), h: innerWidth < 500 ? 220 : 240 })}
    <h3>O que mais pesa na meta</h3><ol>${p.costs.maiores.map(l => `<li>${esc(l.label)}: <b>${aud(l.aud)}</b>${l.kept ? ' (fica com você)' : ''}</li>`).join('')}</ol>
    <p class="muted small">Cenários: otimista = câmbio 5% melhor; pessimista = câmbio 10% pior, custos 15% acima e visto 2 meses atrasado.</p>`) +
    card(`<h2>Montador de custos · ${esc(p.route.name)} em ${esc(p.city.name)}</h2>
    ${p.costs.completo ? '' : `<p class="warnline">${p.costs.faltando.length} item(ns) faltando: preencha com o que você pesquisar (em AUD). Até lá a meta fica abaixo do real.</p>`}
    ${['antes', 'chegada', 'mensal'].map(ph => `<h3>${esc(D.phases[ph])}</h3><div class="tw"><table class="costs"><thead><tr><th>Item</th><th class="num">AUD</th><th>Origem</th></tr></thead><tbody>${linhas(ph)}</tbody>
      <tfoot><tr><td>Total</td><td class="num"><b>${aud(p.costs.totais[ph])}</b></td><td></td></tr></tfoot></table></div>`).join('')}
    <p><b>Meta (antes + chegada): ${aud(p.costs.totais.meta)}</b> ≈ ${brl(p.costs.totais.meta * p.fx)} sem folga.</p>
    <p class="small muted">Aluguel aqui é por mês (semana × 52 ÷ 12). Para digitar o seu, use o valor mensal.</p>`);
};

function respostaDireta(p) {
  const f = P?.financeiro || emptyProfile().financeiro;
  const r = p.sc.realista, hoje = r.series[0].goal, tem = +f.reserva_brl || 0, falta = Math.max(0, hoje - tem);
  const ev = p.rotas.find(x => x.id === p.route.id);
  const ritmo = r.months == null ? `No ritmo de hoje (${brl(+f.aporte_brl || 0)}/mês) a conta <b>não fecha</b>: aumente o quanto guarda.` : r.months === 0 ? 'Você <b>já tem</b> o valor.' : `No ritmo de hoje (${brl(+f.aporte_brl || 0)}/mês) você chega lá em <b>${r.months} meses</b> (${dt(r.date)}).`;
  return card(`<h2>Resposta direta</h2><ul class="direct">
    <li><span>Onde morar</span><b id="bestcity">${p.cityDefault ? 'calculando…' : esc(p.city.name) + ' (escolha sua)'}</b><small id="bestwhy">${p.cityDefault ? '' : '<button class="linklike" data-act="cidadeAuto">voltar para a cidade que o app sugere</button>'}</small></li>
    <li id="salrow" hidden><span>Salário lá</span><b id="salval"></b><small id="salwhy"></small></li>
    <li><span>Visto</span><b>${esc(p.route.name)}</b> ${ev ? pill(ev.overall) : ''}<small>${routeWhy()} · <a href="#rotas" data-act="abrirRota" data-id="${p.route.id}">ver o que falta</a></small></li>
    <li><span>Guardar no total</span><b>${brl(hoje)}</b><small>${aud(r.goalAUDUsed)} de custos${+f.buffer_pct ? ` + ${nf(+f.buffer_pct)}% de folga` : ''}, câmbio ${nf(r.fxUsed, 2)}${p.costs.completo ? '' : ` · <b>${p.costs.faltando.length} custo(s) sem valor</b>: o total real é maior`}<br>Se o dólar australiano ${[[1.1, 'subir 10%'], [1.2, 'subir 20%'], [0.9, 'cair 10%']].map(([k, t]) => `${t} (${nf(r.fxUsed * k, 2)}): ${brl(hoje * k)}`).join(' · ')}. Comprar AUD aos poucos protege desse risco.</small></li>
    <li><span>Falta juntar</span><b>${brl(falta)}</b><small>você já tem ${brl(tem)}</small></li>
    <li><span>Por mês</span><b>${r.needMonthly != null ? brl(r.needMonthly) : '—'}</b><small>${P?.objetivo?.chegada ? `para chegar em ${dt(P.objetivo.chegada)}` : 'defina a data de chegada para saber'}. ${ritmo}</small></li></ul>
    <p class="small muted">Realista = câmbio de hoje e custos da tabela abaixo. Os cenários otimista e pessimista estão no simulador.</p>`);
}

views.plano.after = async () => {
  const b = await getBase();
  const prof = P || await example();
  const top = rank(b, prof, { limit: 10 }).items, best = top[0];
  if (!best) return;
  const el = $('#bestcity'), w = $('#bestwhy');
  if (el && !S.cityChosen) el.innerHTML = `<a href="#cidade/${best.city.code}">${esc(cityName(best.city))}</a> · nota ${Math.round(best.final * 100)}`;
  const code = S.cityChosen ? S.city : best.city.code, row = b.rows.find(r => r[0] === code);
  if (row) {
    const c = toCity(b.fields, row), entrada = modoEntrada(prof), sal = entrada ? pisoAno() : c.salario_ano, li = $('#salrow');
    const reg = regimeOf(prof), lq = sal ? liquido(sal, D.impostos.values, reg) : null, m = moradiaSemana(c, prof);
    if (li && sal != null) {
      li.hidden = false;
      $('#salrow span').textContent = entrada ? 'Salário no começo' : 'Salário lá';
      $('#salval').textContent = lq ? `~${aud(lq.mes)} líquido/mês` : `~${aud(sal / 12)} bruto/mês`;
      $('#salwhy').innerHTML = `${aud(sal)} bruto por ano: ${entrada ? `salário mínimo nacional em tempo integral (AUD ${nf(D.impostos.values.salario_minimo_hora.value, 2)}/h × 38 h). Muitos empregos (e o casual) pagam mais. ${src('fwc-awr')}` : `renda mediana de empregado no município (ABS, 2022-23). ${src('abs-regional')}`}${lq ? `. Líquido estimado: −${aud(lq.imposto)} de imposto${lq.levy ? ` e −${aud(lq.levy)} de Medicare levy` : ''} por ano (${esc(reg.txt)}; ${src(reg.regime === 'whm' ? 'ato-whm' : 'ato-resident')}). O patrão ainda deposita ${aud(lq.superAno)}/ano de super.` : ''}${m ? ` · menos o aluguel (~${aud(m.aud)}/semana) sobram ~${aud(((lq ? lq.liquido : sal) - m.aud * 52) / 12)} por mês` : ''}.${entrada ? '' : ' Quem está chegando costuma ganhar menos que a mediana.'}`;
    }
  }
  if (w && !S.cityChosen) {
    const m = reasons(best), perto = top.filter(x => best.final - x.final <= 0.03);
    w.innerHTML = `a que mais combina com você entre os ${nf(b.rows.length)} municípios: ${m.pros.map(esc).join(', ')}${m.cons.length ? ` · contra: ${m.cons.map(esc).join(', ')}` : ''}.`
      + (perto.length > 1 ? `<br><b>Não é uma vencedora clara:</b> ${perto.length} cidades ficam a até 3 pontos da primeira (${perto.slice(0, 4).map(x => esc(cityName(x.city))).join(', ')}${perto.length > 4 ? ` e mais ${perto.length - 4}` : ''}). Use como lista curta. <a href="#cidades">Ver a lista</a>` : '');
  }
};

// ----- cidades (ranking de todos os municípios)
function cityRow(it, extra = '') {
  const c = it.city, m = reasons(it);
  return `<li class="city"><div class="row between"><a href="#cidade/${c.code}"><b>${esc(nomeCurto(c.nome))}</b></a><b class="score" title="nota de 0 a 100">${Math.round(it.final * 100)}</b></div>
    <div class="meta">${esc(BASE?.estados?.[c.uf] || c.uf)} · ${nf(c.pop)} hab.${c.br_n ? ` · ${nf(c.br_n)} brasileiros` : ''}</div>
    <p class="why-line">${m.pros.map(x => `<span class="pro">✓ ${esc(x)}</span>`).join('')}${m.cons.map(x => `<span class="con">✗ ${esc(x)}</span>`).join('')}</p>${extra}</li>`;
}
views.cidades = () => sign('Cidades', `Os ${BASE ? nf(BASE.rows.length) : '543'} municípios (LGAs) da Austrália, do que mais combina com você para o que menos`) +
  card(`<details class="como"><summary>Como a nota é feita (toque para ver)</summary><ul>
    <li><b>Nota de 0 a 100</b> = o quanto a cidade combina com o que <b>você</b> marcou como importante (bloco I).</li>
    <li><b>Atenção:</b> na Austrália, as metrópoles são divididas em vários municípios (LGAs). "Sydney" é só o centro; Parramatta, Blacktown, Randwick… também são Sydney. Brisbane e Gold Coast, ao contrário, são municípios enormes.</li>
    <li><b>Custo de moradia</b>: aluguel mediano semanal de casa/apê inteiro (Censo 2021). Os aluguéis subiram muito desde então: serve para comparar cidades, não como preço de hoje.</li>
    <li><b>Salário menos aluguel</b>: renda mediana de empregado do município (ABS, dados do imposto 2022-23) ou, se você vai pegar "qualquer emprego" (Work and Holiday, estudante), o salário mínimo nacional; menos o imposto (tabela de WHM ou de residente) e o aluguel.</li>
    <li><b>Mercado de trabalho</b>: desemprego do Censo 2021 e distância até um município de 100 mil+.</li>
    <li><b>Comunidade brasileira</b>: quantas pessoas nascidas no Brasil moravam lá no Censo 2021, por mil habitantes.</li>
    <li><b>Ambiente internacional</b>: % de nascidos fora da Austrália. <b>Transporte público</b>: % de quem ia trabalhar de trem, ônibus, bonde ou balsa (Censo 2016, antes da pandemia).</li>
    <li><b>Também entram</b>: tamanho, aeroporto grande perto (1 milhão+ de passageiros) e universidades perto.</li>
    <li><b>Ainda não entram</b> (sem dado aberto conferido): clima e segurança. O site da meteorologia (BOM) bloqueia acesso automático.</li></ul></details>`, 'slim') +
  card(`<div class="filters">
    <label class="f wide"><span>Buscar</span><input type="search" value="${esc(S.q || '')}" data-st="q" placeholder="nome do município"></label>
    <label class="f"><span>Estado</span><select data-st="uf"><option value="">Todos</option>${BASE ? Object.entries(BASE.estados).filter(([k]) => k !== '9').map(([k, v]) => `<option value="${k}" ${S.uf === k ? 'selected' : ''}>${esc(v)}</option>`).join('') : ''}</select></label>
    <label class="f"><span>Tamanho</span><select data-st="size">${[['', 'Todos'], ['grande', '100 mil+'], ['media', '20–100 mil'], ['pequena', 'até 20 mil']].map(([k, v]) => `<option value="${k}" ${(S.size || '') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" data-st="allData" ${S.allData ? '' : 'checked'}> Mostrar só municípios com dados confiáveis (≥ ${RELIABLE_MIN}% completos)</label>
    ${(S.compare || []).length ? `<p><a class="btn" href="#comparar">Comparar ${S.compare.length} cidade(s) →</a></p>` : ''}`) +
  `<div id="rank">${BASE ? '' : '<p class="muted pad">Carregando os municípios…</p>'}</div>`;
views.cidades.after = async () => {
  const b = await getBase();
  if (!$('#rank')) return;
  if (!$('[data-st="uf"] option[value="1"]')) return render(true);
  const prof = P || await example();
  const r = rank(b, prof, { onlyReliable: !S.allData, state: S.uf || '', size: S.size || '', query: S.q || '', limit: S.limit || 50 });
  const w = Object.entries(r.weights).filter(([, x]) => x > 0);
  $('#rank').innerHTML = `<p class="muted pad small">${P ? 'Pelo seu perfil' : 'Com o perfil de exemplo (faça a entrevista para usar o seu)'} · pesos: ${w.map(([k, x]) => `${esc(CRITERIA[k].label)} ${x}/10`).join(' · ')} · ${nf(r.total)} municípios no filtro</p><ol class="clist">${r.items.map(it => cityRow(it, `<div class="small rowx"><details><summary>Ver a conta</summary>${explain(it)}</details><label class="check small"><input type="checkbox" data-cmp="${it.city.code}" ${(S.compare || []).includes(it.city.code) ? 'checked' : ''}> comparar</label></div>`)).join('')}</ol>
    ${r.total > r.items.length ? '<p class="center"><button class="btn" data-act="mais">Mostrar mais 50</button></p>' : ''}`;
};
function explain(it) {
  return `<table class="why"><thead><tr><th>Critério</th><th>Peso</th><th>Nota</th><th>Motivo</th></tr></thead><tbody>${it.parts.map(p => `<tr class="${p.score == null ? 'nodata' : ''}"><td>${esc(p.label)}</td><td>${p.weight}</td><td>${p.score == null ? '—' : Math.round(p.score * 100)}</td><td>${esc(p.why)}</td></tr>`).join('')}</tbody></table>
  <p class="small">Média das notas, pesada pela importância que você deu: ${Math.round(it.raw * 100)}. Como faltam dados (${it.completeness}% dos dados planejados existem para esta cidade), a nota é reduzida um pouco: × ${nf(it.factor, 2)} = <b>${Math.round(it.final * 100)}</b>.</p>`;
}

views.cidade = () => '<div id="cdet"><p class="muted pad">Carregando…</p></div>';
views.cidade.after = async (code) => {
  const b = await getBase();
  const row = b.rows.find(r => r[0] === code);
  const el = $('#cdet'); if (!el) return;
  if (!row) { el.innerHTML = card('<p>Município não encontrado.</p>'); return; }
  const c = toCity(b.fields, row), prof = P || await example();
  const it = scoreCity(c, prof), fm = b.field_meta;
  const NA = '<span class="badge warn">dado incompleto</span>';
  const lin = (l, v, m) => `<li><span>${l}</span><b>${v}</b>${m ? `<small>${src(m.source_id)} · ${dia(m.retrieved_at)} · confiança ${CONF[m.confidence]}${m.estimated ? ' · calculado' : ''}${m.notes ? `<br>${esc(m.notes)}` : ''}</small>` : ''}</li>`;
  const mm = moradiaSemana(c, prof);
  el.innerHTML = sign(esc(nomeCurto(c.nome)), `${esc(b.estados[c.uf])} · município (LGA) ${esc(c.code)}`) +
    `<p class="row center"><button class="btn primary" data-act="usarCidade" data-code="${c.code}">${S.cityChosen && S.city === c.code ? '✓ Cidade do seu plano' : 'Calcular meu plano com esta cidade'}</button></p>` +
    card(`<h2>Dados da cidade</h2><ul class="kv">${lin('População (2025)', nf(c.pop), fm.pop)}${lin('Área', c.area_km2 == null ? NA : nf(c.area_km2) + ' km²', fm.area_km2)}${lin('Densidade', c.dens == null ? NA : nf(c.dens, 1) + ' hab/km²', fm.dens)}
      ${lin('Cidade de 100 mil+ mais perto', c.gc_km == null ? NA : c.gc_km === 0 ? 'é a própria' : `${esc(nomeCurto(c.gc_nome))} · ${c.gc_km} km`, fm.gc_km)}
      ${lin('Aeroporto grande', c.aero_km == null ? NA : `${esc(c.aero_iata)} · ${c.aero_km} km`, fm.aero_km)}${lin('Universidade mais perto', c.uni_km == null ? NA : `${esc(c.uni_nome)} · ${nf(c.uni_km, 0)} km (${c.uni_25km} a até 25 km)`, fm.uni_km)}
      ${lin('Aluguel mediano (casa/apê inteiro)', c.aluguel_sem == null ? NA : `${aud(c.aluguel_sem)} por semana em 2021${mm ? ` · para você (${esc(mm.oque)}): ~${aud(mm.aud)}/semana` : ''}`, fm.aluguel_sem)}
      ${lin('Renda mediana de empregado', c.salario_ano == null ? NA : `${aud(c.salario_ano)} por ano bruto (~${aud(c.salario_ano / 12)}/mês)`, fm.salario_ano)}
      ${lin('Desemprego', c.desemprego == null ? NA : `${nf(c.desemprego, 1)}%`, fm.desemprego)}
      ${lin('Nascidos no Brasil', c.br_n == null ? NA : `${nf(c.br_n)} pessoas (${nf(c.br_mil, 1)} por mil hab.)`, fm.br_n)}
      ${lin('Nascidos fora da Austrália', c.nasc_fora_pct == null ? NA : `${nf(c.nasc_fora_pct, 1)}%`, fm.nasc_fora_pct)}
      ${lin('Falam outra língua em casa', c.outra_lingua_pct == null ? NA : `${nf(c.outra_lingua_pct, 1)}%`, fm.outra_lingua_pct)}
      ${lin('Vão trabalhar de transporte público', c.transp_pct == null ? NA : `${nf(c.transp_pct, 1)}%`, fm.transp_pct)}
      ${lin('Idade mediana', c.idade_med == null ? NA : `${nf(c.idade_med)} anos`, fm.idade_med)}
      ${lin('Clima', NA, null)}</ul>`) +
    card(`<h2>Nota pelo seu perfil: ${Math.round(it.final * 100)}</h2>${(m => `<p class="why-line">${m.pros.map(x => `<span class="pro">✓ ${esc(x)}</span>`).join('')}${m.cons.map(x => `<span class="con">✗ ${esc(x)}</span>`).join('')}</p>${m.semDado.length ? `<p class="small muted">Não entrou (sem dado ainda): ${m.semDado.map(esc).join(', ')}.</p>` : ''}`)(reasons(it))}<details><summary>Ver a conta</summary>${explain(it)}</details>`);
};

views.comparar = () => '<div id="cmp"><p class="muted pad">Carregando…</p></div>';
views.comparar.after = async () => {
  const b = await getBase(), prof = P || await example();
  const cs = (S.compare || []).map(a => b.rows.find(r => r[0] === a)).filter(Boolean).map(r => { const c = toCity(b.fields, r); return { c, s: scoreCity(c, prof) }; });
  const el = $('#cmp'); if (!el) return;
  if (!cs.length) { el.innerHTML = sign('Comparar') + card('<p>Marque até 3 cidades em <a href="#cidades">Cidades</a>.</p>'); return; }
  const lin = (l, f) => `<tr><th>${l}</th>${cs.map(x => `<td>${f(x)}</td>`).join('')}</tr>`;
  const o = (v, f) => (v == null ? '—' : f(v));
  el.innerHTML = sign('Comparar cidades') + card(`<div class="tw"><table class="cmp"><thead><tr><th></th>${cs.map(x => `<th><a href="#cidade/${x.c.code}">${esc(nomeCurto(x.c.nome))}</a></th>`).join('')}</tr></thead><tbody>
    ${lin('Nota', x => `<b>${Math.round(x.s.final * 100)}</b>`)}${lin('Estado', x => esc(b.siglas[x.c.uf]))}${lin('População', x => nf(x.c.pop))}
    ${lin('Aluguel mediano/semana (2021)', x => o(x.c.aluguel_sem, aud))}${lin('Renda mediana/ano', x => o(x.c.salario_ano, aud))}
    ${lin('Desemprego', x => o(x.c.desemprego, v => nf(v, 1) + '%'))}${lin('Brasileiros', x => o(x.c.br_n, v => `${nf(v)} <small>(${nf(x.c.br_mil, 1)}‰)</small>`))}
    ${lin('Nascidos fora', x => o(x.c.nasc_fora_pct, v => nf(v, 0) + '%'))}${lin('Transporte público', x => o(x.c.transp_pct, v => nf(v, 0) + '%'))}
    ${lin('Cidade grande', x => (x.c.gc_km === 0 ? 'é a própria' : `${esc(nomeCurto(x.c.gc_nome))} ${x.c.gc_km} km`))}${lin('Aeroporto', x => `${esc(x.c.aero_iata)} ${x.c.aero_km} km`)}
    ${lin('Universidades até 25 km', x => x.c.uni_25km)}${lin('Dados completos', x => x.s.completeness + '%')}</tbody></table></div>
    <button class="btn" data-act="limparcmp">Limpar comparação</button>`);
};

// ----- vistos
views.rotas = () => {
  const p = plan(), f = flat(P || emptyProfile());
  const top = p.rotas.filter(x => x.overall !== 'falta').slice(0, 3);
  const routeCard = ev => {
    const r = D.routes.find(x => x.id === ev.id);
    const fee = r.fee_ref ? D.official[r.fee_ref] : null, fundos = r.funds_ref ? D.official[r.funds_ref] : null;
    const pt = r.points ? pontos(r, f) : null;
    return `<details class="route" id="rota-${r.id}"><summary><span class="rname">${esc(r.name)}</span>${pill(ev.overall)}</summary>
      <p>${esc(r.summary)}</p>
      <ul class="reqs">${ev.reqs.map(q => `<li>${pill(q.status)} <span>${esc(q.text)}</span>${q.why ? `<small class="muted">${esc(q.why)}</small>` : ''}<small>${src(q.source_id)}</small></li>`).join('')}</ul>
      ${pt ? `<details><summary>Seus pontos: <b>${pt.total}</b> (mínimo 65)</summary><ul>${pt.detalhe.map(i => `<li>${i.ok ? '✓' : '·'} ${i.points} pt · ${esc(i.text)}</li>`).join('')}</ul><p class="small muted">${esc(r.points.notes)}</p></details>` : ''}
      ${r.duration?.value ? `<p><b>Duração:</b> ${esc(r.duration.value)} ${esc(r.duration.unit)}</p>` : ''}
      ${fee ? `<p><b>Taxa:</b> ${fmtVal(fee)} ${stamp(fee)}</p>` : ''}
      ${fundos ? `<p><b>Dinheiro exigido:</b> ${fmtVal(fundos)} <small>${esc(fundos.unit)}</small> ${stamp(fundos)}</p>` : ''}
      <p><b>Trabalho:</b> ${esc(r.work.text)} <small>${src(r.work.source_id)}</small></p>
      <p><b>Depois:</b> ${r.next_status.map(n => esc(n.text)).join(' ')}</p>
      <details><summary>Documentos (checklist)</summary><ul>${r.checklist.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
      <p class="small">Fontes: ${r.links.map(l => src(l)).join(' · ')}</p>
      <button class="btn small" data-act="usarRota" data-id="${r.id}">${p.route.id === r.id ? '✓ Visto do plano' : 'Usar no plano'}</button></details>`;
  };
  const byCat = Object.entries(D.routeCats).map(([cat, title]) => {
    const evs = p.rotas.filter(ev => D.routes.find(x => x.id === ev.id).cat === cat);
    return evs.length ? card(`<h2>${esc(title)}</h2>${evs.map(routeCard).join('')}`) : '';
  }).join('');
  const ev = p.rotas.find(x => x.id === p.route.id), rt = p.route;
  const faltas = ev.reqs.filter(q => q.status === 'falta'), incertos = ev.reqs.filter(q => q.status === 'incerto');
  const semFundos = x => x.reqs.some(q => q.status === 'falta' && q.id !== 'fundos');
  const alt = semFundos(ev) ? p.rotas.find(x => x.id !== rt.id && !semFundos(x)) : null;
  const passo = faltas[0] || incertos[0];
  const caminho = card(`<h2>Seu caminho</h2><p class="big"><b>${esc(rt.name)}</b> ${pill(ev.overall)}</p><p class="small muted">${routeWhy()}${S.route ? ' · <button class="linklike" data-act="rotaAuto">voltar para a sugestão do app</button>' : ''}</p>
    <p>${esc(rt.summary)}</p>
    ${faltas.length ? `<p><b>O que falta (${faltas.length}):</b></p><ul>${faltas.map(q => `<li>${esc(q.text)}${q.why ? ` <small class="muted">${esc(q.why)}</small>` : ''}</li>`).join('')}</ul>` : '<p>✓ Pelo seu perfil, nada aparece como faltando.</p>'}
    ${incertos.length ? `<details><summary>Para conferir (${incertos.length})</summary><ul>${incertos.map(q => `<li>${esc(q.text)}${q.why ? ` <small class="muted">${esc(q.why)}</small>` : ''}</li>`).join('')}</ul></details>` : ''}
    ${passo ? `<p class="next"><b>Próximo passo:</b> ${esc(passo.text)}</p>` : ''}
    ${alt ? `<p class="warnline">Este visto tem requisito faltando (além do dinheiro). O mais perto do seu perfil agora é <a href="#rotas" data-act="abrirRota" data-id="${alt.id}">${esc(alt.name)}</a>.</p>` : ''}
    <p class="small"><a href="#rotas" data-act="abrirRota" data-id="${rt.id}">Ver tudo deste visto ↓</a> · <a href="#plano">Quanto guardar →</a></p>`);
  return sign('Vistos', `${D.routes.length} caminhos para a Austrália comparados com o seu perfil`) +
    avisoCota() + caminho +
    card(`<p class="warnline">${esc(D.routesDisclaimer)}</p>`, 'slim') +
    (top.length ? card(`<h2>Mais perto do seu perfil</h2><ul class="rlist">${top.map(x => `<li><a href="#rotas" data-act="abrirRota" data-id="${x.id}">${esc(x.name)}</a>${pill(x.overall)}</li>`).join('')}</ul><p class="small muted">Toque num visto para ver o que atende, o que falta e o que é incerto.</p>`) : '') +
    byCat + card(`<h2>Longo prazo</h2><p>${esc(D.longTerm.text)}</p>`) +
    card(`<p class="small muted">${esc(D.routesNotIncluded)}</p>`, 'slim') +
    card(`<h2>Como pedir</h2><p>${esc(D.consulates.appointment.value)} ${src(D.consulates.appointment.source_id)} ${stamp(D.consulates.appointment)}</p><p class="small">${src('au-embassy-br')}</p>`);
};

// ----- linha do tempo
views.linha = () => {
  const p = plan();
  if (!P?.objetivo?.chegada) return sign('Linha do tempo') + card('<p>Defina quando quer chegar (bloco D da entrevista).</p><a class="btn primary" href="#entrevista/D">Definir data</a>');
  const t = timeline(P.objetivo.chegada, p.route.id, S.timeline);
  return sign('Linha do tempo', `Contando de trás pra frente a partir de ${dt(P.objetivo.chegada)} · ${esc(p.route.name)}`) +
    card(`<p class="small muted">Os prazos são <b>sugestões</b> (não são regra oficial): ajuste quantos meses antes da chegada cada marco deve estar pronto.</p>
    <ol class="tl">${t.map(m => `<li class="${S.done['tl:' + m.id] ? 'done' : m.late ? 'late' : ''}">
      <label class="check"><input type="checkbox" data-done="tl:${m.id}" ${S.done['tl:' + m.id] ? 'checked' : ''}> <b>${esc(m.label)}</b></label>
      <div class="row"><span class="when">${dia(m.date.toISOString().slice(0, 10))}</span>${m.late && !S.done['tl:' + m.id] ? '<span class="badge warn">atrasado</span>' : ''}<label class="small">meses antes: <input class="tiny" type="number" step="0.5" value="${m.before}" data-tl="${m.id}"></label></div></li>`).join('')}</ol>`);
};

// ----- checklists
views.checklists = () => sign('Checklists', 'Marque o que já fez (fica salvo no aparelho)') +
  Object.entries(D.checklists).map(([id, l]) => {
    const feitos = l.items.filter(i => S.done[id + ':' + i.id]).length;
    return card(`<div class="row between"><h2>${esc(l.title)}</h2><span class="muted">${feitos}/${l.items.length}</span></div>${l.incomplete ? '<p class="warnline">Lista com dado incompleto: não use para decidir.</p>' : ''}
      <ul class="checks">${l.items.map(i => `<li><label class="check"><input type="checkbox" data-done="${id}:${i.id}" ${S.done[id + ':' + i.id] ? 'checked' : ''}> ${esc(i.text)}</label>${i.source_id ? ` <small>${src(i.source_id)}</small>` : ''}</li>`).join('')}</ul>`);
  }).join('');

// ----- vida diária e animais
views.vida = () => {
  const o = D.official;
  const item = id => `<li><span>${esc(o[id].label)}</span><b>${fmtVal(o[id])} <small>${esc(o[id].unit)}</small></b><small>${src(o[id].source_id)} ${stamp(o[id])}${o[id].notes ? `<br>${esc(o[id].notes)}` : ''}</small></li>`;
  const T = D.impostos.values, piso = pisoAno();
  const ex = [['whm', false, 'Working Holiday'], ['residente', false, 'Estudante/temporário (isento do Medicare levy)'], ['residente', true, 'Residente permanente']].map(([r, m, t]) => { const l = liquido(piso, T, { regime: r, medicare: m }); return `<li><span>${t}</span><b>~${aud(l.mes)}/mês</b><small>imposto ${aud(l.imposto)}/ano${l.levy ? ` + Medicare levy ${aud(l.levy)}` : ''}</small></li>`; }).join('');
  return sign('Vida diária', 'Valores oficiais com data da coleta') +
    card(`<h2>Trabalho e salário</h2><ul class="kv">${['salario_minimo_hora', 'salario_minimo_semana', 'super_pct', 'estudante_horas'].map(item).join('')}</ul>`) +
    card(`<h2>Salário mínimo em tempo integral: quanto sobra</h2><p class="small">${aud(piso)} por ano bruto (38 h/semana). Estimativa de 2026-27, sem compensações:</p><ul class="kv">${ex}</ul><p class="small">${src('ato-whm')} · ${src('ato-resident')}</p>`) +
    card(`<h2>Saúde e impostos</h2><ul class="kv">${['medicare_brasil', 'medicare_levy_pct'].map(item).join('')}</ul>`) +
    card(`<h2>Moradia</h2><ul class="kv">${['bond_max_semanas'].map(item).join('')}</ul><p class="small">Na Austrália o aluguel é anunciado por semana. Quartos em casa compartilhada: Flatmates; apês e casas: Domain e realestate.com.au (sites privados, não oficiais).</p>`) +
    card('<h2>Ainda sem dados conferidos</h2><p>Preço de quarto por cidade, transporte (Opal, Myki, go card…), mercado, celular, bancos e seguro-saúde privado: <span class="badge warn">dado incompleto</span>. Próxima onda de coleta.</p>');
};
views.animais = () => sign('Animais de estimação') + card(`<p class="warnline">A Austrália tem uma das regras mais rígidas do mundo para entrada de cães e gatos (preparação longa e quarentena). Essas regras ainda <b>não foram conferidas</b> em fonte oficial: o app não mostra exigências até isso ser feito.</p>
  <p>Fonte oficial a consultar: Department of Agriculture, Fisheries and Forestry (BICON) e o MAPA/Vigiagro no Brasil.</p><a href="#checklists">Ver checklists →</a>`);

// ----- fontes e dados
views.fontes = () => {
  const vs = Object.entries(D.official);
  return sign('Fontes e dados', 'Tudo que o app usa, com fonte, data e confiança') +
    card(`<h2>Como os números funcionam</h2><ul><li>Todo número tem fonte, data da coleta e confiança (alta, média, baixa). Sem fonte confiável: "dado incompleto", nunca chute.</li>
      <li>Valores marcados com <b>conferir antes de usar</b> mudam com frequência (as taxas de visto mudam todo 1º de julho).</li><li>Cada dado tem prazo de validade (câmbio 1 dia, cota do Work and Holiday 7 dias, custos 90 dias…); vencido aparece em laranja.</li>
      <li>Alguns valores do governo foram lidos pela busca na página oficial (os sites da imigração e da receita bloqueiam acesso automático): estão com confiança média.</li>
      <li>Ranking: média ponderada pelos seus pesos × penalidade de dados (0,7 + 0,3 × completude). Critério sem dado não conta, e aparece como "sem dado".</li></ul>`) +
    card(`<h2>Valores oficiais e de referência</h2><div class="tw"><table class="src-t"><thead><tr><th>Dado</th><th>Valor</th><th>Fonte</th><th>Coleta</th><th>Conf.</th></tr></thead><tbody>
      ${vs.map(([, v]) => { const f = freshness(v); return `<tr class="${f.stale ? 'stale' : ''}"><td>${esc(v.label)}</td><td>${fmtVal(v)} <small>${esc(v.unit)}</small></td><td>${src(v.source_id)}</td><td>${dia(v.retrieved_at)}${f.stale ? ' <span class="badge warn">vencido</span>' : ''}</td><td>${CONF[v.confidence]}${v.verify_before_use ? ' · conferir' : ''}</td></tr>`; }).join('')}
      <tr><td>Câmbio AUD→BRL (agora)</td><td>${nf(FX.value, 4)}</td><td>${src('ecb-frankfurter')}</td><td>${dia(FX.retrieved_at)}</td><td>${CONF[FX.confidence]}</td></tr></tbody></table></div>`) +
    card('<h2>Camada Base (todos os municípios)</h2><div id="basemeta"><p class="muted">Carregando…</p></div>') +
    card(`<h2>Catálogo de fontes</h2><ul class="srcs">${Object.entries(D.sources).filter(([k]) => !['voce', 'cruzeiro'].includes(k)).map(([, s]) => `<li>${s.url?.startsWith('http') ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)} <small class="muted">${esc(s.type)} · ${esc(s.license)}</small></li>`).join('')}</ul>`) +
    card('<h2>Lacunas conhecidas</h2><ul><li>Clima por cidade (BOM bloqueia acesso automático)</li><li>Preço de quarto compartilhado por cidade e aluguel atual (o Censo é de 2021)</li><li>Vagas por área de trabalho por município</li><li>Segurança (dados de crime são por estado, cada um num formato)</li><li>Taxa do 190, prazos de processamento, regras de animais, seguro-saúde privado</li></ul>');
};
views.fontes.after = async () => {
  const b = await getBase(); const el = $('#basemeta'); if (!el) return;
  el.innerHTML = `<p>${nf(b.rows.length)} municípios · gerado em ${dia(b.generated_at)} · ${esc(b.titulo_fonte)}</p><div class="tw"><table class="src-t"><thead><tr><th>Campo</th><th>Fonte</th><th>Coleta</th><th>Conf.</th><th>Obs.</th></tr></thead><tbody>${b.fields.map(f => { const m = b.field_meta[f]; return `<tr><td>${esc(f)}</td><td>${src(m.source_id)}</td><td>${dia(m.retrieved_at)}</td><td>${CONF[m.confidence]}${m.estimated ? ' · calculado' : ''}</td><td class="small">${esc(m.notes || m.unit || '')}</td></tr>`; }).join('')}</tbody></table></div>`;
};

// ----- mais / sobre
views.mais = () => sign('Mais') + `<nav class="menu">${[
  ['#perfil', '👤', 'Meu perfil', 'resumo, lacunas, exportar'], ['#entrevista', '📝', 'Entrevista', 'blocos A a J'], ['#linha', '🗓', 'Linha do tempo', 'marcos até a chegada'],
  ['#checklists', '✅', 'Checklists', 'documentos, chegada, trabalho'], ['#vida', '🛒', 'Vida diária', 'salário, impostos, saúde, aluguel'], ['#animais', '🐾', 'Animais', 'importação'],
  ['#comparar', '⚖️', 'Comparar cidades', 'lado a lado'], ['#fontes', '🔎', 'Fontes e dados', 'transparência'], ['#imprimir', '🖨', 'Imprimir / PDF', 'meu plano'], ['#sobre', 'ℹ️', 'Sobre e versão', 'atualização, aviso legal'],
].map(([h, i, t, s]) => `<a href="${h}"><span class="ic" aria-hidden="true">${i}</span><b>${t}</b><small>${s}</small></a>`).join('')}</nav>`;

function updBanner() {
  if (!updNew() || !UPD.needApk || updDismissed()) return '';
  return card(`<div class="row between"><div><b>Instale o app de novo</b><br><small class="muted">Esta atualização muda a parte do celular e não entra sozinha. Baixe e instale por cima: seus dados continuam.</small></div>
    <div class="row"><button class="btn small primary" data-act="updGet">Atualizar</button><button class="btn small ghost" data-act="updNo" aria-label="Agora não">×</button></div></div>`, 'upd');
}
views.sobre = () => {
  const botao = !NATIVE ? '<p class="small">No navegador o app se atualiza sozinho: a cada abertura ele confere a versão no servidor.</p>'
    : !updNew() ? '<button class="btn" data-act="updCheck">Procurar atualização</button>'
      : UPD.ready ? `<button class="btn primary" data-act="updGet">Usar a ${esc(updLabel())}</button><small class="muted"> Já foi baixada. Entra sozinha na próxima vez que abrir.</small>`
        : updAuto() ? '<button class="btn" data-act="updCheck">Procurar atualização</button><small class="muted"> O app baixa sozinho quando tiver internet.</small>'
          : '<button class="btn primary" data-act="updGet">Baixar atualização</button><small class="muted"> Abra o arquivo e toque em Atualizar: seus dados continuam.</small>';
  return sign('Sobre o Cruzeiro', 'O Cruzeiro do Sul está nas bandeiras do Brasil e da Austrália.') +
    card(`<h2>Versão</h2><p>Você está na versão <b>${esc(D.meta.version)}</b> · dados de ${dia(D.meta.data_version)}${updNew() ? ` · <b>versão ${esc(updLabel())} disponível</b>` : ''}</p>${NATIVE && UPD.mine ? `<p class="small muted">Build ${UPD.mine}</p>` : ''}${botao}`) +
    card('<h2>Privacidade</h2><p>Seu perfil fica só neste aparelho (localStorage). O app só acessa a internet para buscar os próprios arquivos e o câmbio do BCE.</p>') + legal();
};

// ----- impressão / PDF
views.imprimir = () => {
  if (!P) return sign('Imprimir') + card('<p>Faça a entrevista primeiro.</p>');
  const p = plan(), r = p.sc.realista;
  setTimeout(() => window.print(), 400);
  return sign('Meu plano — Cruzeiro', `Gerado em ${new Date().toLocaleDateString('pt-BR')}`) +
    card(`<h2>Resumo</h2><ul class="kv"><li><span>Visto</span><b>${esc(p.route.name)}</b></li><li><span>Cidade dos custos</span><b>${esc(cityLabel(p))}</b></li>
    <li><span>Meta</span><b>${aud(p.costs.totais.meta)} (${brl(p.costs.totais.meta * p.fx)})</b></li><li><span>Prazo realista</span><b>${r.months ?? '—'} meses (${dt(r.date)})</b></li>
    <li><span>Aporte p/ a data</span><b>${brl(r.needMonthly)}</b></li><li><span>Custos faltando</span><b>${p.costs.faltando.length}</b></li></ul>`) +
    card(`<h2>Custos</h2><ul class="kv">${p.costs.linhas.map(l => `<li><span>${esc(l.label)}</span><b>${l.aud == null ? 'faltando' : aud(l.aud)}</b></li>`).join('')}</ul>`) +
    card(`<h2>Vistos</h2><ul>${p.rotas.map(x => `<li>${esc(x.name)}: ${ST[x.overall][1]}</li>`).join('')}</ul>`) +
    (P.objetivo.chegada ? card(`<h2>Linha do tempo</h2><ul>${timeline(P.objetivo.chegada, p.route.id, S.timeline).map(m => `<li>${dia(m.date.toISOString().slice(0, 10))} — ${esc(m.label)}</li>`).join('')}</ul>`) : '') + legal();
};

// ---------- base de municípios (carrega uma vez)
async function getBase() {
  if (BASE) return BASE;
  baseLoading = baseLoading || loadBase().then(b => { BASE = b; return b; });
  return baseLoading;
}

// ---------- roteador
const TABS = { painel: 'painel', entrevista: 'mais', perfil: 'mais', plano: 'plano', cidades: 'cidades', cidade: 'cidades', comparar: 'cidades', rotas: 'rotas', linha: 'mais', checklists: 'mais', vida: 'mais', animais: 'mais', fontes: 'mais', mais: 'mais', sobre: 'mais', imprimir: 'mais' };
function render(keepScroll = false) {
  const [nome, arg] = (location.hash.slice(1) || 'painel').split('/');
  const v = views[nome] || views.painel;
  const y = window.scrollY;
  view.innerHTML = v(arg);
  document.querySelectorAll('.tabs a').forEach(a => a.setAttribute('aria-current', a.dataset.tab === (TABS[nome] || 'painel') ? 'page' : 'false'));
  document.body.dataset.view = nome;
  setScene(nome);
  if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (v.after) v.after(arg);
}
window.addEventListener('hashchange', () => render());

// ---------- eventos
function persist() { if (P) saveProfile(P); saveState(S); }
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-set],[data-act]');
  if (!t) return;
  if (t.dataset.set) {
    P = P || emptyProfile();
    setPath(P, t.dataset.set, JSON.parse(t.dataset.v));
    persist(); render(true); return;
  }
  const a = t.dataset.act;
  if (a === 'naosei') {
    P = P || emptyProfile();
    const lst = new Set(P.naosei || []), path = t.dataset.p;
    if (lst.has(path)) lst.delete(path); else { lst.add(path); setPath(P, path, null); }
    P.naosei = [...lst]; persist(); render(true); return;
  }
  if (a === 'exemplo') { P = await example(); persist(); toast('Perfil de exemplo carregado: edite na entrevista'); render(); }
  if (a === 'export') exportProfile(P);
  if (a === 'apagar' && (() => { try { return confirm('Apagar seu perfil e marcações deste aparelho? Não dá para desfazer (exporte antes se quiser guardar).'); } catch (e) { return true; } })()) { clearProfile(); P = null; S = loadState(); toast('Dados apagados'); location.hash = '#painel'; render(); }
  if (a === 'mais') { S.limit = (S.limit || 50) + 50; saveState(S); render(true); }
  if (a === 'abrirRota') { e.preventDefault(); const go = () => { const d = document.getElementById('rota-' + t.dataset.id); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }; if (location.hash !== '#rotas') { location.hash = '#rotas'; setTimeout(go, 150); } else go(); return; }
  if (a === 'cidadeAuto') { S.cityChosen = false; S.city = ''; persist(); render(true); return; }
  if (a === 'rotaAuto') { delete S.route; persist(); render(true); return; }
  if (a === 'usarCidade') { S.city = t.dataset.code; S.cityChosen = true; persist(); toast('Cidade usada no plano'); location.hash = 'plano'; return; }
  if (a === 'usarRota') { const id = t.dataset.id; S.route = id; persist(); toast('Visto usado no plano'); render(true); const d = document.getElementById('rota-' + id); if (d) d.open = true; }
  if (a === 'limparcmp') { S.compare = []; persist(); render(); }
  if (a === 'updGet') updOpen();
  if (a === 'updNo') { updDismiss(); toast('Fica em Sobre quando quiser atualizar'); render(true); }
  if (a === 'updCheck') { toast('Procurando…'); updCheck(true).then(() => toast(updNew() ? 'Tem versão nova' : 'Você está na versão mais nova')); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.act === 'import' && t.files[0]) {
    try { P = await importProfile(t.files[0]); toast('Perfil importado'); render(); } catch (err) { toast('Não deu: ' + err.message); }
    return;
  }
  if (t.dataset.path) {
    P = P || emptyProfile();
    let v = t.value;
    if (t.dataset.num !== undefined) v = v === '' ? null : +v;
    if (t.dataset.month !== undefined) v = v ? v + '-01' : '';
    if (v !== null && v !== '') P.naosei = (P.naosei || []).filter(x => x !== t.dataset.path);
    setPath(P, t.dataset.path, v); persist(); render(true); return;
  }
  if (t.dataset.cost) { const v = t.value === '' ? undefined : +t.value; if (v === undefined) delete S.costs[t.dataset.cost]; else S.costs[t.dataset.cost] = v; persist(); render(true); return; }
  if (t.dataset.st) { const k = t.dataset.st; S[k] = t.type === 'checkbox' ? (k === 'allData' ? !t.checked : t.checked) : t.value; if (k === 'city') S.cityChosen = true; if (['q', 'uf', 'size', 'allData'].includes(k)) S.limit = 50; persist(); render(true); return; }
  if (t.dataset.done) { S.done[t.dataset.done] = t.checked; if (!t.checked) delete S.done[t.dataset.done]; persist(); render(true); return; }
  if (t.dataset.tl) { S.timeline[t.dataset.tl] = +t.value; persist(); render(true); return; }
  if (t.dataset.cmp) { const s = new Set(S.compare || []); if (t.checked) { if (s.size >= 3) { t.checked = false; toast('Máximo de 3 cidades'); return; } s.add(t.dataset.cmp); } else s.delete(t.dataset.cmp); S.compare = [...s]; persist(); render(true); }
});
document.addEventListener('input', e => { if (e.target.type === 'range') { const o = e.target.nextElementSibling; if (o) o.textContent = e.target.value; } });

// ---------- início
(async function start() {
  initTheme(() => (location.hash.slice(1) || 'painel').split('/')[0]);
  try {
    D = await loadCore();
    setTaxes(D.impostos?.values);
  } catch (e) { view.innerHTML = card(`<p>Não consegui carregar os dados (${esc(e.message)}). Abra com internet uma vez para o app funcionar offline.</p>`); return; }
  P = loadProfile(); S = loadState(); S.costs = S.costs || {}; S.done = S.done || {}; S.timeline = S.timeline || {};
  FX = await loadFx(D.official);
  await getBase().catch(() => null); // ~100 KB: carrega antes, o plano usa a cidade
  render();
  onUpdate(() => { if (/^(|#|#painel|#sobre)$/.test(location.hash)) render(true); });
  registerSW(() => {
    const recarregar = () => location.reload();
    if (!document.activeElement?.matches('input,select,textarea')) recarregar();
    else document.addEventListener('focusout', () => setTimeout(recarregar, 300), { once: true });
  });
  updStart().then(() => updCheck());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); });
})();
