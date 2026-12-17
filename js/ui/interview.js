// Entrevista (Blocos A a J). Cada pergunta grava num caminho do perfil.
// Toda pergunta de escolha ganha "Não sei" automaticamente (valor 'nao_sei', tratado como "sem informação").
// Números e datas também têm "Não sei": o valor fica vazio e o caminho entra em perfil.naosei.
// ns: false = sem "Não sei"; nsl = texto do botão (padrão "Não sei").

const NIV = [['nenhum', 'Nenhum'], ['A1', 'A1'], ['A2', 'A2'], ['B1', 'B1'], ['B2', 'B2'], ['C1', 'C1'], ['C2', 'C2']];
const SN = [[true, 'Sim'], [false, 'Não']];

export const BLOCKS = [
  { id: 'A', title: 'Pessoal', icon: '👤', qs: [
    { p: 'pessoal.idade', l: 'Sua idade', t: 'number', min: 14, max: 99, ns: false, help: 'Muda tudo na Austrália: Work and Holiday só até 30 anos; pontos de residência param aos 45.' },
    { p: 'pessoal.estado_civil', l: 'Estado civil', t: 'choice', o: [['solteiro', 'Solteiro(a)'], ['namorando', 'Namorando'], ['casado', 'Casado(a) / união estável'], ['separado', 'Divorciado(a) / viúvo(a)'], ['outro', 'Outro / prefiro não dizer']], ns: false, help: 'Solteiro(a) soma 10 pontos no teste de pontos.' },
    { p: 'pessoal.parceiro_au', l: 'Seu parceiro(a) é cidadão(ã) ou residente permanente da Austrália (ou neozelandês)?', t: 'choice', o: [[true, 'Sim'], [false, 'Não / não tenho parceiro(a)']] },
    { p: 'pessoal.dependentes', l: 'Filhos ou dependentes que vão junto', t: 'number', min: 0, max: 10, nsl: 'Ainda não sei', help: 'O Work and Holiday não aceita filhos dependentes junto.' },
    { p: 'pessoal.wh_usado', l: 'Já teve um visto Working Holiday (417) ou Work and Holiday (462) da Austrália?', t: 'choice', o: SN, ns: false },
    { p: 'pessoal.naati_ccl', l: 'Tem a credencial NAATI de língua comunitária (CCL) em português?', t: 'choice', o: SN, help: 'Vale 5 pontos no teste de pontos. É uma prova de interpretação português↔inglês.' },
    { p: 'pessoal.animais.tem', l: 'Vai levar animal de estimação?', t: 'choice', o: SN, nsl: 'Ainda não sei' },
    { p: 'pessoal.animais.descricao', l: 'Se sim: espécie, raça, idade, vacinas', t: 'text', if: p => p.pessoal.animais.tem === true },
  ] },
  { id: 'B', title: 'Formação e experiência', icon: '🎓', qs: [
    { p: 'formacao.nivel', l: 'Sua formação mais alta (concluída)', t: 'choice', o: [['fundamental', 'Fundamental'], ['medio', 'Ensino médio'], ['tecnico', 'Curso técnico'], ['cursando_superior', 'Faculdade em andamento'], ['superior', 'Faculdade completa'], ['pos', 'Pós ou mestrado'], ['doutorado', 'Doutorado']], ns: false },
    { p: 'formacao.anos_superior', l: 'Quantos anos de faculdade você já COMPLETOU?', t: 'number', min: 0, max: 15, if: p => p.formacao.nivel === 'cursando_superior', help: 'O Work and Holiday pede pelo menos 2 anos de ensino superior concluídos para brasileiros.' },
    { p: 'formacao.curso', l: 'Qual curso / profissão?', t: 'text' },
    { p: 'formacao.experiencia_anos', l: 'Anos de experiência na profissão FORA da Austrália (últimos 10 anos)', t: 'number', min: 0, max: 50 },
    { p: 'formacao.experiencia_au_anos', l: 'Anos de experiência na profissão NA Austrália', t: 'number', min: 0, max: 50 },
    { p: 'formacao.estudou_australia', l: 'Já se formou num curso de 2 anos ou mais na Austrália?', t: 'choice', o: SN, help: 'Abre o visto 485 e soma pontos.' },
    { p: 'formacao.skills_assessment', l: 'Já tem skills assessment positivo da sua profissão?', t: 'choice', o: [['sim', 'Sim'], ['nao', 'Não / não sei o que é']], help: 'É a avaliação do diploma e da experiência por um órgão australiano (ex.: ACS para TI, Engineers Australia). Necessário para os vistos por pontos.' },
  ] },
  { id: 'C', title: 'Inglês', icon: '🗣️', qs: [
    { p: 'idiomas.ingles', l: 'Seu inglês hoje (escala europeia)', t: 'choice', o: NIV, help: 'Não sabe? Marque "Não sei" e faça um teste grátis online depois.' },
    { p: 'idiomas.ingles_teste', l: 'Nível de inglês comprovado por teste oficial (escala australiana)', t: 'choice', o: [['nenhum', 'Ainda não fiz'], ['functional', 'Functional'], ['vocational', 'Vocational'], ['competent', 'Competent'], ['proficient', 'Proficient'], ['superior', 'Superior']], help: 'Os vistos falam nesses níveis. Grosso modo, no IELTS: Competent ≈ 6 em cada parte, Proficient ≈ 7, Superior ≈ 8. Confira a tabela da sua rota: muda com o teste e a data.' },
    { p: 'idiomas.certificados', l: 'Testes que já fez (opcional)', t: 'text' },
  ] },
  { id: 'D', title: 'Objetivo', icon: '🧭', qs: [
    { p: 'objetivo.rota', l: 'O que pretende fazer?', t: 'choice', o: [['whm462', 'Work and Holiday (1 ano, 18–30)'], ['estudante500', 'Estudar (inglês, técnico, faculdade)'], ['sid482', 'Trabalhar com patrocínio de empresa'], ['skilled189', 'Residência por pontos (189)'], ['nominated190', 'Residência com nomeação de estado (190)'], ['regional491', 'Morar em área regional (491)'], ['parceiro', 'Morar com parceiro(a) australiano(a)'], ['decidindo', 'Ainda estou decidindo']], ns: false, help: 'Não sabe? "Ainda estou decidindo": a tela de Vistos mostra os mais perto do seu perfil.' },
    { p: 'objetivo.chegada', l: 'Quando quer chegar na Austrália?', t: 'month', nsl: 'Ainda não sei', help: 'Sem data, o app não calcula quanto guardar por mês nem a linha do tempo.' },
    { p: 'objetivo.trabalho_inicial', l: 'Quando chegar, o que você quer?', t: 'choice', o: [['qualquer', 'Qualquer emprego (café, limpeza, obra, fazenda…) para começar'], ['minha_area', 'Emprego na minha área']], nsl: 'Ainda não sei', help: 'Com "qualquer emprego", o ranking usa o salário mínimo nacional. Sem resposta, vale "qualquer" para Work and Holiday e estudante.' },
    { p: 'objetivo.oferta_emprego', l: 'Já tem oferta de emprego de empresa australiana que patrocina?', t: 'choice', o: SN },
    { p: 'objetivo.salario_desejado', l: 'Salário anual que espera (AUD bruto, por ano)', t: 'number', min: 0, max: 1000000, nsl: 'Ainda não sei', help: 'Para comparar com o mínimo do patrocínio (482). Referência: o salário mínimo em tempo integral dá uns AUD 52 mil por ano.' },
  ] },
  { id: 'E', title: 'Dinheiro', icon: '💰', qs: [
    { p: 'financeiro.reserva_brl', l: 'Quanto já tem guardado (R$)', t: 'number', min: 0 },
    { p: 'financeiro.aporte_brl', l: 'Quanto consegue guardar por mês (R$)', t: 'number', min: 0 },
    { p: 'financeiro.crescimento_pct', l: 'Quanto esse valor pode crescer por ano (%)', t: 'number', min: 0, max: 200, help: 'Ex.: aumento de salário. Suposição sua; se não souber, 0 é o mais seguro.' },
    { p: 'financeiro.ajuda_familia', l: 'Ajuda da família? (opcional)', t: 'text' },
    { p: 'financeiro.risco', l: 'Tolerância a risco', t: 'choice', o: [['baixo', 'Baixa: quero folga'], ['medio', 'Média'], ['alto', 'Alta: vou com o mínimo']], nsl: 'Não sei (uso média)' },
  ] },
  { id: 'F', title: 'Estilo de vida', icon: '🏄', qs: [
    { p: 'estilo.tamanho', l: 'Tamanho de cidade que prefere', t: 'choice', o: [['grande', 'Metrópole / cidade grande'], ['media', 'Média (20–100 mil)'], ['pequena', 'Pequena / interior'], ['tanto_faz', 'Tanto faz']], nsl: 'Ainda não sei' },
    { p: 'estilo.comunidade_br', l: 'Quer comunidade brasileira por perto?', t: 'choice', o: [[true, 'Sim'], ['tanto_faz', 'Tanto faz'], [false, 'Não, quero me forçar no inglês']], help: 'O ranking usa quantos nascidos no Brasil moram em cada município (Censo 2021).' },
    { p: 'estilo.transporte', l: 'Como prefere se locomover?', t: 'choice', o: [['transporte', 'Transporte público'], ['bicicleta', 'Bicicleta'], ['a_pe', 'A pé'], ['carro', 'Carro'], ['misto', 'Um pouco de tudo']], help: 'Fora das capitais, a Austrália é muito dependente de carro.' },
    { p: 'estilo.remoto', l: 'Vai trabalhar remoto?', t: 'choice', o: [[true, 'Sim'], ['parcial', 'Em parte'], [false, 'Não']], nsl: 'Ainda não sei' },
  ] },
  { id: 'G', title: 'Moradia', icon: '🏠', qs: [
    { p: 'moradia.tipo', l: 'Tipo de moradia', t: 'choice', o: [['quarto', 'Quarto em casa compartilhada (share house)'], ['ape', 'Apê ou casa só pra mim / casal'], ['casa', 'Casa para a família']], nsl: 'Ainda não sei' },
    { p: 'moradia.orcamento_aud_semana', l: 'Orçamento de aluguel por SEMANA (AUD)', t: 'number', min: 0, help: 'Na Austrália o aluguel é cobrado por semana. O ranking baixa a nota das cidades onde a moradia passa desse valor.' },
  ] },
  { id: 'H', title: 'Documentos', icon: '📄', qs: [
    { p: 'documentos.passaporte_validade', l: 'Validade do passaporte', t: 'month', nsl: 'Não tenho / não sei' },
    { p: 'documentos.antecedentes', l: 'Antecedentes criminais (Polícia Federal) emitidos?', t: 'choice', o: SN },
    { p: 'documentos.traducao', l: 'Diplomas e históricos traduzidos para inglês?', t: 'choice', o: SN },
    { p: 'documentos.cnh', l: 'Tem CNH?', t: 'choice', o: SN, ns: false },
  ] },
  { id: 'I', title: 'Prioridades', icon: '⚖️', help: 'De 0 (não importa) a 10 (muito importante). Vira o peso do ranking de cidades.', qs: [
    { p: 'prioridades.custo', l: 'Aluguel barato', t: 'range' },
    { p: 'prioridades.emprego', l: 'Facilidade de arrumar emprego', t: 'range' },
    { p: 'prioridades.salario', l: 'Salário (o que sobra depois do aluguel)', t: 'range', help: 'Sem mexer aqui, vale o maior entre aluguel e emprego.' },
    { p: 'prioridades.comunidade', l: 'Comunidade brasileira', t: 'range', help: 'Sem mexer aqui: 7 se você quer comunidade brasileira (bloco F), 0 se não quer, 3 se tanto faz.' },
    { p: 'prioridades.transporte', l: 'Transporte público', t: 'range', help: 'Sem mexer aqui: 7 se prefere transporte público, bicicleta ou a pé; 2 se prefere carro; 4 se não disse.' },
    { p: 'prioridades.internacional', l: 'Ambiente internacional (muita gente de fora)', t: 'range' },
    { p: 'prioridades.universidade', l: 'Universidades', t: 'range' },
    { p: 'prioridades.aeroporto', l: 'Aeroporto perto', t: 'range' },
    { p: 'prioridades.clima', l: 'Clima', t: 'range', help: 'Ainda sem dado conferido por cidade: não entra na nota por enquanto.' },
    { p: 'prioridades.seguranca', l: 'Segurança', t: 'range', help: 'Ainda sem dado conferido por cidade: não entra na nota por enquanto.' },
  ] },
  { id: 'J', title: 'Este projeto', icon: '🛠️', qs: [
    { p: 'projeto.horas_dia', l: 'Quantas horas por dia consegue dedicar ao plano?', t: 'number', min: 0, max: 24 },
    { p: 'projeto.primeiro', l: 'O que quer ver pronto primeiro?', t: 'choice', o: [['simulador', 'Quanto juntar e em quanto tempo'], ['cidades', 'Qual cidade'], ['rotas', 'Qual visto'], ['checklists', 'O que fazer']], nsl: 'Tanto faz' },
  ] },
];

export const NS_VALUE = 'nao_sei';
export const nsLabel = q => (q.ns === false || q.t === 'range' || q.t === 'text' ? null : q.nsl || 'Não sei');

export const KEY_FIELDS = ['pessoal.idade', 'formacao.nivel', 'idiomas.ingles', 'idiomas.ingles_teste', 'objetivo.rota', 'objetivo.chegada', 'financeiro.reserva_brl', 'financeiro.aporte_brl', 'estilo.tamanho'];
