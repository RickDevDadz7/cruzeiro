# Status do projeto — Cruzeiro

**Versão 0.1.0 · dados de 17/12/2026**

## Pronto
- Arquitetura do Wegweiser portada (PWA offline + Android via Capacitor com atualização automática).
- Camada Base: 543 municípios (ERP 2025 + Censo 2021 + Data by Region + Wikidata), gerada por script repetível.
- 9 vistos com requisitos e fontes; teste de pontos 189/190/491; cota do 462 para brasileiros (pausada).
- Imposto 2026-27 (residente e Working Holiday), salário mínimo 2026, super 12%, Medicare levy.
- 19 testes dos motores + validação de dados.

## Lacunas (dado incompleto de propósito)
- Clima por cidade (o site do BOM bloqueia acesso automático).
- Preço atual de quarto compartilhado por cidade (o aluguel do Censo é de 2021).
- Vagas por área de trabalho por município; segurança.
- Taxa do 190 (não apareceu na leitura da página oficial); prazos de processamento; regras de animais; preço do seguro-saúde (OSHC/OVHC).
- Alguns valores da imigração/ATO foram lidos por busca restrita ao site oficial (os sites bloqueiam robôs): confiança média, "conferir antes de usar".

## Próximos passos
1. Camada Detalhe para as capitais (quarto compartilhado, transporte mensal) com fonte.
2. Clima (BOM) e emprego por área (Censo 2021, ocupação por LGA).
3. Regras de "specified work" por código postal (2º ano do 462).
