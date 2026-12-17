// Valida os dados: falha (saída 1) se algum número não tiver fonte, data ou confiança.
// Uso: node scripts/validate-data.mjs
import { readFileSync, existsSync } from 'node:fs';

const ler = f => JSON.parse(readFileSync(f, 'utf8'));
const meta = ler('data/meta.json');
const { sources } = ler('data/sources.json');
const erros = [], avisos = [];
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const CONF = ['high', 'medium', 'low'];

for (const [id, s] of Object.entries(sources)) {
  if (!s.name) erros.push(`fonte ${id}: sem nome`);
  if (s.url === undefined) erros.push(`fonte ${id}: sem url`);
}

// um "valor" é qualquer objeto com a chave value
function checarValor(v, onde) {
  if (!('source_id' in v)) erros.push(`${onde}: sem source_id`);
  if (!DATA.test(v.retrieved_at || '')) erros.push(`${onde}: sem retrieved_at (data)`);
  if (!CONF.includes(v.confidence)) erros.push(`${onde}: confidence inválida`);
  if (v.value === null || v.value === undefined) {
    if (v.status !== 'unknown') erros.push(`${onde}: value null sem status "unknown"`);
  } else {
    if (!v.source_id) erros.push(`${onde}: número sem fonte`);
    else if (!sources[v.source_id]) erros.push(`${onde}: fonte "${v.source_id}" não existe em sources.json`);
    if (typeof v.value === 'number' && !('unit' in v)) avisos.push(`${onde}: número sem unidade`);
  }
}

function andar(x, onde) {
  if (Array.isArray(x)) return x.forEach((y, i) => andar(y, `${onde}[${i}]`));
  if (!x || typeof x !== 'object') return;
  if ('value' in x) checarValor(x, onde);
  if ('source_id' in x && x.source_id && !sources[x.source_id]) erros.push(`${onde}: fonte "${x.source_id}" não existe`);
  // "check" são regras de elegibilidade (comparam o SEU perfil), não dados: a fonte fica no requisito
  for (const [k, y] of Object.entries(x)) if (k !== 'check' && y && typeof y === 'object') andar(y, `${onde}.${k}`);
}

for (const f of meta.files) {
  if (!existsSync(f)) { erros.push(`${f}: arquivo não existe`); continue; }
  andar(ler(f), f);
}

// Camada Base: metadados por campo
const baseF = 'data/cities/base.json';
if (!existsSync(baseF)) avisos.push('base.json não gerado (rode python3 scripts/build-base.py)');
else {
  const b = ler(baseF);
  for (const campo of b.fields) {
    const m = b.field_meta[campo];
    if (!m) { erros.push(`base.json: campo ${campo} sem field_meta`); continue; }
    if (!sources[m.source_id]) erros.push(`base.json: campo ${campo} com fonte inválida`);
    if (!DATA.test(m.retrieved_at || '')) erros.push(`base.json: campo ${campo} sem data`);
    if (!CONF.includes(m.confidence)) erros.push(`base.json: campo ${campo} sem confiança`);
  }
  if (b.rows.length < 500) erros.push(`base.json: só ${b.rows.length} municípios (esperado ~540)`);
  const largura = b.fields.length;
  b.rows.forEach((r, i) => { if (r.length !== largura) erros.push(`base.json linha ${i}: ${r.length} colunas`); });
}

// routes: refs de fundos precisam existir
const oficiais = ler('data/costs/official.json').values;
for (const r of ler('data/visas/routes.json').routes) {
  if (r.funds_ref && !oficiais[r.funds_ref]) erros.push(`rota ${r.id}: funds_ref ${r.funds_ref} não existe`);
  if (r.fee_ref && !oficiais[r.fee_ref]) erros.push(`rota ${r.id}: fee_ref ${r.fee_ref} não existe`);
}
for (const it of ler('data/costs/items.json').items) {
  if (it.ref && !oficiais[it.ref]) erros.push(`custo ${it.id}: ref ${it.ref} não existe`);
}

avisos.forEach(a => console.log('aviso:', a));
if (erros.length) { erros.forEach(e => console.log('ERRO:', e)); console.log(`\n${erros.length} erro(s). Validação FALHOU.`); process.exit(1); }
console.log(`Validação OK: ${meta.files.length} arquivos + base.json, ${Object.keys(sources).length} fontes.`);
