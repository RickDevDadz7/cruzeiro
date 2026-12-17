# Arquitetura — Cruzeiro (herdada do Wegweiser)

## ADR-001 · Stack leve, sem framework (aceita pelo master prompt)
- **Contexto:** PC do Rick fraco (i3, 8 GB, HD); app precisa abrir rápido em celular barato e funcionar offline.
- **Decisão:** HTML + CSS + JavaScript (ES modules) puros; dados em JSON; scripts em Python 3 (stdlib) e Node (sem dependências). Gráficos em SVG à mão. Nada de bundler.
- **Consequência:** zero build para o site; testes rodam com `node --test`. Total do app sem a base: ~150 KB.

## ADR-002 · Duas camadas de cidades
- **Base** (`data/cities/base.json`, ~100 KB, colunar): todos os municípios, gerada por script de fontes abertas, carregada no início e guardada no cache do service worker.
- **Detalhe** (`data/cities/detail.json`): pesquisada à mão, por ondas, ligada pelo código LGA (ainda vazia).

## ADR-003 · Atualização automática igual ao TAIREN
- **Site:** service worker *network-first* com `cache: 'no-cache'` + `skipWaiting` + `clients.claim`; na troca de service worker o app recarrega (sem interromper digitação).
- **Android:** Capacitor + `@capgo/capacitor-updater` em modo manual (`autoUpdate: false`), sem servidor pago. O GitHub Actions publica `cruzeiro.apk` e `cruzeiro-web.zip` na release `apk`, com `build`, `min` e `sha` nas notas. O app compara com o `build.json` instalado, baixa o zip (com checksum) e aplica na próxima abertura; se a versão falhar, o plugin volta para a anterior (`notifyAppReady`).
- A pasta `android/` **não** fica no repo: o Actions gera com `npx cap add android` e aplica `scripts/android-signing.gradle` (chave fixa pelos segredos). Assim o PC do Rick não precisa de Android SDK.

## ADR-004 · Privacidade
Perfil em `localStorage`; exportar/importar como `profile.json` (no `.gitignore`). Única chamada externa além dos próprios arquivos: câmbio do BCE (sem dados pessoais).

## ADR-005 · Paisagens e tema
Paisagens desenhadas em código (`js/ui/scenes.js`, SVG gerado na hora, sem imagens): cabem offline, pesam pouco e mudam de cor com o tema. Uma cena por grupo de telas; troca com esmaecimento. Tema manual (`data-theme` no `<html>`, salvo em `cz:theme`); transição em círculo a partir do botão sol/lua com a View Transitions API (`js/ui/theme.js`), com disco animado como alternativa e sem animação se o sistema pedir menos movimento.

## Pastas
`js/engine/` só funções puras (testáveis); `js/app.js` telas e eventos; `js/update.js` atualização; `js/store.js` perfil; `js/data.js` carregamento e câmbio.
