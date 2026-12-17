// Seu perfil e suas escolhas: ficam SÓ neste navegador (localStorage). Nada vai para servidor.
const KEY = 'cz:profile', STATE = 'cz:state';

export function emptyProfile() {
  return {
    version: 1,
    pessoal: { idade: null, nacionalidades: ['BR'], estado_civil: '', dependentes: 0, parceiro_au: null, wh_usado: null, naati_ccl: null, saude: '', animais: { tem: false, descricao: '' } },
    formacao: { nivel: '', anos_superior: null, curso: '', conclusao: '', experiencia_anos: null, experiencia_au_anos: null, estudou_australia: null, skills_assessment: null, area: '' },
    idiomas: { ingles: '', ingles_teste: '', certificados: '' },
    objetivo: { rota: 'decidindo', chegada: '', aceita: '', trabalho_inicial: null, oferta_emprego: null, salario_desejado: null },
    financeiro: { reserva_brl: null, aporte_brl: null, crescimento_pct: 0, renda_brl: null, dividas_brl: null, ajuda_familia: '', risco: 'medio', inflacao_pct: 4, buffer_pct: 10 },
    estilo: { tamanho: 'tanto_faz', praia: null, comunidade_br: null, transporte: '', remoto: null },
    moradia: { tipo: 'quarto', orcamento_aud_semana: null },
    documentos: { passaporte_validade: '', antecedentes: false, traducao: false, cnh: false },
    prioridades: { custo: 5, emprego: 5, salario: null, transporte: null, internacional: 4, comunidade: null, universidade: 4, clima: 5, seguranca: 5, aeroporto: 4 },
    projeto: { horas_dia: null, primeiro: '' },
    naosei: [],
  };
}

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };

// mistura o salvo com o vazio (campos novos de versões futuras aparecem sem apagar nada)
function merge(base, extra) {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return extra ?? base;
  const out = { ...base };
  for (const [k, v] of Object.entries(extra)) out[k] = base && typeof base[k] === 'object' && !Array.isArray(base[k]) && base[k] !== null ? merge(base[k], v) : v;
  return out;
}

export const loadProfile = () => { const p = read(KEY, null); return p ? merge(emptyProfile(), p) : null; };
export const saveProfile = p => localStorage.setItem(KEY, JSON.stringify(p));
export const clearProfile = () => { localStorage.removeItem(KEY); localStorage.removeItem(STATE); };

export const loadState = () => read(STATE, { done: {}, costs: {}, city: '', route: '', compare: [], timeline: {}, block: 0 });
export const saveState = s => localStorage.setItem(STATE, JSON.stringify(s));

export function getPath(o, path) { return path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o); }
export function setPath(o, path, v) {
  const ks = path.split('.'); let x = o;
  ks.slice(0, -1).forEach(k => { if (x[k] == null || typeof x[k] !== 'object') x[k] = {}; x = x[k]; });
  x[ks.at(-1)] = v;
}

export function exportProfile(p) {
  const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'profile.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export async function importProfile(file) {
  const p = JSON.parse(await file.text());
  if (!p || typeof p !== 'object' || !p.version) throw new Error('arquivo não parece um perfil do Cruzeiro');
  delete p._aviso;
  const m = merge(emptyProfile(), p);
  saveProfile(m);
  return m;
}
