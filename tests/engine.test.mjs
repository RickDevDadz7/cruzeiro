// Testes dos motores. Rodar: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulate, requiredMonthly, scenarios, addMonths, goalBRL } from '../js/engine/savings.js';
import { buildCosts, semanaParaMes } from '../js/engine/costs.js';
import { rank, scoreCity, toCity, reasons, weightsOf, setTaxes, modoEntrada, moradiaSemana } from '../js/engine/ranking.js';
import { evaluate, test as rule, flat, pontos } from '../js/engine/routes.js';
import { liquido, impostoFaixas, minimoAno } from '../js/engine/tax.js';
import { timeline } from '../js/engine/timeline.js';
import { freshness } from '../js/engine/freshness.js';

const ler = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
const official = ler('data/costs/official.json').values;
const items = ler('data/costs/items.json').items;
const routes = ler('data/visas/routes.json').routes;
const T = ler('data/work/impostos.json').values;
const base = ler('data/cities/base.json');
const profile = ler('profile.example.json');
const R = id => routes.find(r => r.id === id);
setTaxes(T);

test('poupança: conta simples, buffer, sem aporte', () => {
  const r = simulate({ goalAUD: 1000, fx: 4, reserveBRL: 1000, monthlyBRL: 1000 });
  assert.equal(r.months, 3);
  assert.equal(goalBRL({ goalAUD: 1000, fx: 4, bufferPct: 10 }), 4400);
  assert.equal(simulate({ goalAUD: 1000, fx: 4, monthlyBRL: 0, maxMonths: 12 }).reached, false);
});

test('poupança: aporte necessário fecha no prazo e cenários ordenados', () => {
  const inp = { goalAUD: 10000, fx: 3.7, reserveBRL: 5000, monthlyBRL: 0 };
  const x = requiredMonthly(inp, 12);
  assert.equal(simulate({ ...inp, monthlyBRL: x, maxMonths: 12 }).reached, true);
  assert.equal(simulate({ ...inp, monthlyBRL: x - 50, maxMonths: 12 }).reached, false);
  const sc = scenarios({ ...inp, monthlyBRL: 2000 });
  assert.ok(sc.otimista.months <= sc.realista.months && sc.realista.months <= sc.pessimista.months);
  assert.equal(addMonths('2027-01-31', 1).getDate(), 28);
});

test('imposto: faixas de residente 2026-27 batem com a tabela da ATO', () => {
  const f = T.residente_2026_27.value;
  assert.equal(impostoFaixas(18200, f), 0);
  assert.equal(impostoFaixas(45000, f), 4020);       // 15% de 18.201 a 45.000
  assert.equal(impostoFaixas(135000, f), 31020);     // 4.020 + 30% × 90.000
  assert.equal(impostoFaixas(190000, f), 51370);     // 31.020 + 37% × 55.000
});

test('imposto: Working Holiday paga 15% desde o primeiro dólar e as faixas emendam', () => {
  const f = T.whm_2026_27.value;
  assert.equal(impostoFaixas(10000, f), 1500);
  assert.equal(impostoFaixas(45000, f), 6750);
  assert.equal(impostoFaixas(135000, f), 33750);
  assert.equal(impostoFaixas(190000, f), 54100);
});

test('salário mínimo anual e líquido', () => {
  const piso = minimoAno(T);
  assert.equal(piso, Math.round(26.44 * 38 * 52));
  const w = liquido(piso, T, { regime: 'whm' }), r = liquido(piso, T, { regime: 'residente' }), pr = liquido(piso, T, { regime: 'residente', medicare: true });
  assert.ok(w.liquido < r.liquido, 'WHM paga mais imposto que residente nessa faixa');
  assert.equal(pr.levy, Math.round(piso * 0.02));
  assert.equal(w.superAno, Math.round(piso * 0.12));
});

test('custos: taxa e dinheiro da rota, aluguel e bond', () => {
  const city = { room: { value: semanaParaMes(250), semana: 250, source_id: 'abs-regional', estimated: true } };
  const c = buildCosts({ items, official, route: R('whm462'), city, user: {} });
  const l = id => c.linhas.find(x => x.id === id);
  assert.equal(l('visto').aud, 840);
  assert.equal(l('comprovacao').aud, 5000);
  assert.equal(l('bond').aud, 1000);
  assert.equal(l('aluguel').aud, semanaParaMes(250));
  assert.ok(l('passagem_volta'), 'WHM pede a passagem de volta');
  assert.ok(!c.linhas.find(x => x.id === 'curso'), 'curso só aparece para estudante');
  const e = buildCosts({ items, official, route: R('estudante500'), city, user: { curso: 20000 } });
  assert.equal(e.linhas.find(x => x.id === 'comprovacao').aud, 29710);
  assert.equal(e.linhas.find(x => x.id === 'curso').kind, 'seu');
  assert.equal(c.totais.meta, c.totais.antes + c.totais.chegada);
});

test('custos: taxa sem valor publicado fica faltando (nunca inventada)', () => {
  const c = buildCosts({ items, official, route: R('nominated190'), city: null });
  assert.equal(c.linhas.find(x => x.id === 'visto').kind, 'faltando');
});

test('regras: any/all/<, e "não sei" vira incerto', () => {
  assert.equal(rule({ field: 'idade', op: '<', value: 45 }, { idade: 44 }), true);
  assert.equal(rule({ field: 'idade', op: '<', value: 45 }, { idade: 'nao_sei' }), null);
  assert.equal(rule({ any: [{ field: 'a', op: '==', value: 1 }, { field: 'b', op: '==', value: 1 }] }, { a: 0, b: null }), null);
});

test('Work and Holiday: cota pausada aparece como falta', () => {
  const ev = evaluate(R('whm462'), profile, official, {});
  assert.equal(ev.reqs.find(r => r.id === 'cota').status, 'falta');
  assert.equal(ev.overall, 'falta');
  assert.equal(ev.reqs.find(r => r.id === 'idade').status, 'atende');
  // com 31 anos não dá
  const p31 = { ...profile, pessoal: { ...profile.pessoal, idade: 31 } };
  assert.equal(evaluate(R('whm462'), p31, official, {}).reqs.find(r => r.id === 'idade').status, 'falta');
});

test('pontos 189: idade, inglês, formação, solteiro; experiência limitada a 20', () => {
  const f = flat({ pessoal: { idade: 28, estado_civil: 'solteiro' }, formacao: { nivel: 'superior', experiencia_anos: 9, experiencia_au_anos: 9 }, idiomas: { ingles_teste: 'superior' } });
  const p = pontos(R('skilled189'), f);
  // 30 idade + 20 inglês + 15 faculdade + 10 solteiro + min(15 + 20, 20) = 95
  assert.equal(p.total, 95);
  const p190 = pontos(R('nominated190'), f), p491 = pontos(R('regional491'), f);
  assert.equal(p190.total, 100);
  assert.equal(p491.total, 110);
});

test('pontos: perfil de exemplo sem teste de inglês fica incerto, nunca "atende" de graça', () => {
  const ev = evaluate(R('skilled189'), profile, official, {});
  assert.notEqual(ev.reqs.find(r => r.id === 'pontos').status, 'atende');
});

test('482: compara o salário com o CSIT', () => {
  const p = { ...profile, objetivo: { ...profile.objetivo, oferta_emprego: true, salario_desejado: 70000 } };
  assert.equal(evaluate(R('sid482'), p, official, {}).reqs.find(r => r.id === 'salario').status, 'falta');
  p.objetivo.salario_desejado = 90000;
  assert.equal(evaluate(R('sid482'), p, official, {}).reqs.find(r => r.id === 'salario').status, 'atende');
});

test('fundos: compara com o que o simulador prevê', () => {
  assert.equal(evaluate(R('whm462'), profile, official, { fundosAUD: 6000 }).reqs.find(r => r.id === 'fundos').status, 'atende');
  assert.equal(evaluate(R('estudante500'), profile, official, { fundosAUD: 40000, extraAUD: { curso: 20000 } }).reqs.find(r => r.id === 'fundos').status, 'falta');
});

test('base: municípios, colunas e capitais presentes', () => {
  assert.ok(base.rows.length > 500);
  base.rows.forEach(r => assert.equal(r.length, base.fields.length));
  const code = n => base.rows.find(r => r[1].startsWith(n))?.[0];
  for (const n of ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Canberra', 'Hobart', 'Darwin']) assert.ok(code(n), n);
});

test('ranking: nota entre 0 e 1, explicada, e comunidade brasileira conta', () => {
  const r = rank(base, profile, { limit: 10 });
  assert.equal(r.items.length, 10);
  for (const it of r.items) { assert.ok(it.final >= 0 && it.final <= 1); assert.ok(it.parts.length > 3); }
  assert.ok(r.items[0].final >= r.items[9].final);
  const gc = toCity(base.fields, base.rows.find(x => x[1] === 'Gold Coast'));
  const s = scoreCity(gc, profile).parts.find(p => p.id === 'comunidade');
  assert.ok(s.score > 0.9, 'Gold Coast tem muitos brasileiros');
  assert.ok(reasons(r.items[0]).pros.length > 0);
});

test('ranking: sem dado não inventa (clima e segurança ficam "sem dado")', () => {
  const c = toCity(base.fields, base.rows[0]);
  const it = scoreCity(c, profile);
  assert.equal(it.parts.find(p => p.id === 'clima').score, null);
});

test('ranking: pesos derivados do perfil e modo de entrada', () => {
  const w = weightsOf({ ...profile, estilo: { ...profile.estilo, comunidade_br: false } });
  assert.equal(w.comunidade, 0);
  assert.equal(modoEntrada({ objetivo: { rota: 'whm462' } }), true);
  assert.equal(moradiaSemana({ aluguel_sem: 400 }, { moradia: { tipo: 'quarto' } }).aud, 200);
});

test('linha do tempo: filtra por visto e ordena', () => {
  const t = timeline('2027-09-01', 'estudante500', {}, new Date('2026-12-17'));
  assert.ok(t.find(m => m.id === 'escola'));
  assert.ok(!t.find(m => m.id === 'eoi'));
  for (let i = 1; i < t.length; i++) assert.ok(t[i].date >= t[i - 1].date);
});

test('dados: todo valor oficial tem fonte, data e confiança; a cota tem validade curta', () => {
  for (const [id, v] of Object.entries(official)) {
    assert.ok(v.retrieved_at && v.confidence, id);
    if (v.value != null) assert.ok(v.source_id, id);
  }
  assert.ok(official.whm_status_brasil.ttl_days <= 7);
  assert.equal(freshness(official.whm_status_brasil, new Date('2027-01-30')).stale, true);
});
