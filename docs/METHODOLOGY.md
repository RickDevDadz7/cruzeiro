# Metodologia

## Camada Base (543 municípios / LGAs)
| campo | fonte | observação |
|---|---|---|
| pop | ABS ERP por LGA, 30/06/2025 | fronteiras 2025 |
| area_km2, dens | ABS Data by Region (área de terra 2021) | densidade = pop 2025 / área |
| lat, lon | Wikidata (P10112, código ASGS 2021) | Canberra: coordenada da cidade (o ACT não tem LGA) |
| aluguel_sem | ABS Data by Region / Censo 2021 | mediana semanal de casa/apê inteiro; **2021**, hoje é mais caro |
| salario_ano | ABS Data by Region | renda mediana de empregado, ano fiscal 2022-23 |
| desemprego, nasc_fora_pct, outra_lingua_pct | Censo 2021 | agosto de 2021 (havia lockdown em NSW/VIC/ACT) |
| br_n, br_mil | Censo 2021, G09 (país de nascimento 8203 = Brasil) | não conta quem chegou depois |
| transp_pct | Censo **2016** (WORK_TRAV) | 2016 para evitar o efeito do lockdown |
| gc_km, aero_km, uni_km | cálculo em linha reta | cidade de 100 mil+, aeroporto de 1 milhão+ de passageiros, universidades (Wikidata) |

Códigos LGA de 2021 e 2025 são iguais quase sempre; Merri-bek (ex-Moreland) usa o código antigo. Municípios sem dado de 2021 ficam com null.

## Ranking
Nota de cada critério de 0 a 1, com limites escritos no motivo (ex.: aluguel AUD 250/semana = cheia, 550 = zero). Média ponderada pelos pesos do perfil × (0,7 + 0,3 × completude). Critério sem dado sai da conta e aparece como "sem dado".

- **Salário menos aluguel:** mediana do município (ou salário mínimo × 38 h × 52 no modo "qualquer emprego"), menos imposto 2026-27 (tabela de Working Holiday para o 462; de residente para os outros; Medicare levy só para residente permanente) e menos o aluguel estimado (metade da mediana para quarto).
- **Comunidade brasileira:** nascidos no Brasil por mil habitantes; 5‰ = nota cheia.

## Vistos
Requisitos publicados viram regras (`check`). "Manual" = depende de terceiros (CoE, nomeação, skills assessment) e fica sempre "incerto". Teste de pontos: experiência (fora + na Austrália) limitada a 20 pontos; os 5 (190) e 15 (491) de nomeação entram somados. Mínimo 65 não garante convite.

## Câmbio
AUD→BRL do BCE via Frankfurter, com reserva no `official.json` para uso offline.
