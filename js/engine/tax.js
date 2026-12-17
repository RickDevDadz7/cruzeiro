// Salário líquido estimado na Austrália (por ano, em AUD), com as faixas de data/work/impostos.json.
// Estimativa: não inclui compensações (LITO), dedução de gastos nem HELP. Super é pago POR CIMA pelo empregador.

// faixas: [[de, até, base, alíquota], ...] — imposto = base + alíquota × (renda − de)
export function impostoFaixas(renda, faixas) {
  if (!(renda > 0)) return 0;
  for (const [de, ate, base, aliq] of faixas) if (ate === null || renda <= ate) return Math.round(base + aliq * (renda - de));
  return 0;
}

// regime: 'whm' (Working Holiday 417/462) | 'residente' (residente fiscal); medicare: paga o Medicare levy?
export function liquido(brutoAno, T, { regime = 'residente', medicare = false } = {}) {
  if (!(brutoAno > 0) || !T) return null;
  const faixas = (regime === 'whm' ? T.whm_2026_27 : T.residente_2026_27)?.value;
  if (!faixas) return null;
  const imposto = impostoFaixas(brutoAno, faixas);
  const levy = medicare ? Math.round(brutoAno * T.medicare_levy_pct.value / 100) : 0;
  const liq = brutoAno - imposto - levy;
  return { bruto: brutoAno, liquido: liq, imposto, levy, mes: Math.round(liq / 12), superAno: Math.round(brutoAno * T.super_pct.value / 100), regime };
}

// salário mínimo em tempo integral, por ano
export function minimoAno(T) {
  if (!T?.salario_minimo_hora) return null;
  return Math.round(T.salario_minimo_hora.value * T.horas_integral_semana.value * 52);
}
