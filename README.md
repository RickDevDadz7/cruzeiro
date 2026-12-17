# Cruzeiro — o guia do sonho australiano

Planejador offline para brasileiros que querem morar na Austrália: **quanto juntar, em quanto tempo, qual visto combina e qual cidade olhar primeiro** — com números que têm fonte. Irmão do [Wegweiser](https://github.com/RickDevDadz7/wegweiser) (Alemanha), mesma arquitetura e a mesma regra: **zero número inventado**.

> O Cruzeiro do Sul está nas bandeiras do Brasil e da Austrália.

## O que faz
- **Entrevista A–J** (perfil fica só no aparelho): idade, formação, inglês na escala australiana (Functional → Superior), objetivo, dinheiro, estilo de vida, moradia e prioridades.
- **Plano**: simulador de poupança em R$ com meta em AUD (câmbio do BCE do dia, cenários otimista/realista/pessimista) + montador de custos por visto e cidade.
- **Vistos (9)**: Work and Holiday 462, Estudante 500, Temporary Graduate 485, Skills in Demand 482, 189, 190, 491, Parceiro e Turista. Cada requisito vira ✓ atende / ✕ falta / ? incerto, com fonte. **Calculadora de pontos** do 189/190/491.
- **Cidades**: ranking explicável dos **543 municípios (LGAs)** com dados oficiais do ABS: aluguel, salário menos aluguel (com imposto australiano), desemprego, **brasileiros morando em cada cidade**, gente de fora, transporte público, aeroporto e universidades.
- **Vida diária**: salário mínimo, super, imposto de Working Holiday x residente, Medicare (brasileiro não tem), bond.
- Linha do tempo, checklists, fontes e dados, impressão/PDF, tema dia/noite com paisagens australianas desenhadas em código.

## ⚠ Aviso importante (17/12/2026)
A cota do Brasil no **Work and Holiday (462)** — 500 vagas por ano — está **PAUSADA**. O app mostra isso no painel e trata o requisito como "falta" até reabrir. Fonte: [Home Affairs — Status of country caps](https://immi.homeaffairs.gov.au/what-we-do/whm-program/status-of-country-caps).

## Rodar
```bash
python3 -m http.server 8000     # abra http://localhost:8000
npm test                         # testes dos motores (node --test)
npm run validate                 # valida fonte/data/confiança de todos os dados
bash scripts/baixar-dados.sh data-raw && python3 scripts/build-base.py data-raw   # regenera a base de cidades
```

## Estrutura
`js/engine/` funções puras (poupança, custos, vistos e pontos, imposto, ranking, linha do tempo) · `js/app.js` telas · `data/` JSON com fonte em cada número · `scripts/` geração e validação · `docs/` arquitetura, metodologia e política de dados.

Não é aconselhamento migratório. Confirme tudo em immi.homeaffairs.gov.au ou com um agente registrado (MARA).

by Riktarov
