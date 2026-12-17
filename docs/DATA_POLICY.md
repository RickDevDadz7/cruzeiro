# Política de dados

1. **Zero número inventado.** Todo valor tem `value`, `unit`, `currency`, `source_id`, `retrieved_at`, `confidence` (`high` | `medium` | `low`) e `notes`. Nome e link da fonte ficam em `data/sources.json`. Sem fonte confiável: `value: null` + `status: "unknown"`, e o app mostra "dado incompleto".
2. **Valores oficiais** (taxas de visto, dinheiro exigido, CSIT, salário mínimo, imposto) só de fonte oficial, com `verify_before_use: true`. As taxas de visto mudam todo 1º de julho.
3. **Leitura indireta:** os sites da imigração e da ATO bloqueiam acesso automático. Não contornamos bloqueio: quando o valor veio da busca restrita ao domínio oficial, ele fica com confiança **média** e "conferir antes de usar".
4. **Validade:** `ttl_days` por valor. Câmbio 1 dia; status da cota do 462 7 dias; custos 90; regras 90–365.
5. **Validação obrigatória:** `node scripts/validate-data.mjs` falha se faltar fonte, data ou confiança, se uma fonte citada não existir, se uma rota apontar para taxa inexistente ou se a base tiver menos de 500 municípios.
6. **Licenças:** ABS (CC BY 4.0), Wikidata (CC0), BCE (dados públicos), páginas do governo australiano (© Commonwealth, só fatos + link, texto próprio).
7. **Privacidade:** perfil no navegador (localStorage) ou `profile.json` local (no `.gitignore`). Nada do perfil vai para servidor.
8. **Rastreabilidade da Camada Base:** `base.json` guarda `field_meta` por campo e é sempre gerado por script (`scripts/baixar-dados.sh` + `scripts/build-base.py`).
