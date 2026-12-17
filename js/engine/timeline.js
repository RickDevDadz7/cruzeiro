// Linha do tempo: marcos calculados de trás pra frente a partir da data de chegada.
// Os prazos aqui são SUPOSIÇÕES editáveis (não são dados oficiais): o app mostra isso em cada marco.
import { addMonths, toDate } from './savings.js';

const SKILLED = ['skilled189', 'nominated190', 'regional491'];
export const MILESTONES = [
  { id: 'skills', label: 'Skills assessment da sua profissão', before: 14, routes: [...SKILLED, 'sid482'] },
  { id: 'cota', label: 'Acompanhar a cota do Brasil no Work and Holiday (o ano-programa começa em 1º de julho)', before: 12, routes: ['whm462'] },
  { id: 'ingles', label: 'Teste de inglês feito (IELTS, PTE, TOEFL…) com a nota que a rota pede', before: 9, routes: null },
  { id: 'eoi', label: 'EOI enviado no SkillSelect (e esperar convite)', before: 10, routes: SKILLED },
  { id: 'nomeacao', label: 'Pedido de nomeação no estado', before: 9, routes: ['nominated190', 'regional491'] },
  { id: 'oferta', label: 'Oferta de emprego com patrocinador', before: 7, routes: ['sid482'] },
  { id: 'escola', label: 'Escolher curso e escola, pagar e receber o CoE', before: 6, routes: ['estudante500'] },
  { id: 'documentos', label: 'Documentos prontos (antecedentes, diplomas traduzidos, extratos)', before: 5, routes: null },
  { id: 'seguro', label: 'Seguro-saúde contratado (OSHC para estudante, OVHC para os outros)', before: 4, routes: null, source_id: 'sa-rhca' },
  { id: 'pedido', label: 'Pedido do visto no ImmiAccount', before: 4, routes: null },
  { id: 'exames', label: 'Exames médicos e biometria, se pedirem', before: 3, routes: null },
  { id: 'visto', label: 'Visto aprovado (previsão)', before: 1.5, routes: null },
  { id: 'passagem', label: 'Passagem e hostel das primeiras semanas', before: 1, routes: null },
  { id: 'chegada', label: 'Chegada na Austrália', before: 0, routes: null },
  { id: 'tfn', label: 'Pedir o TFN, abrir conta no banco e escolher o fundo de super', before: -0.25, routes: null },
];

export function timeline(arrival, routeId, overrides = {}, today = new Date()) {
  return MILESTONES
    .filter(m => !m.routes || !routeId || m.routes.includes(routeId))
    .map(m => {
      const before = overrides[m.id] ?? m.before;
      const meses = Math.trunc(before), dias = Math.round((before - meses) * 30);
      const d = addMonths(toDate(arrival), -meses);
      d.setDate(d.getDate() - dias);
      return { ...m, before, date: d, late: d < today, assumption: true };
    })
    .sort((a, b) => a.date - b.date);
}
