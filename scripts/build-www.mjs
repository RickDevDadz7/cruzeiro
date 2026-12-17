// Copia o PWA (os mesmos arquivos do site) para www/, que vai dentro do app Android.
// Não copia o que não é do app (scripts, testes, docs, cache de dados brutos).
import { cpSync, rmSync, mkdirSync, existsSync, writeFileSync } from 'node:fs';
const OUT = 'www';
const KEEP = ['index.html', 'manifest.webmanifest', 'sw.js', 'profile.example.json', 'assets', 'js', 'data'];
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
for (const f of KEEP) if (existsSync(f)) cpSync(f, `${OUT}/${f}`, { recursive: true });
// número desta montagem: o app compara com o da última versão publicada para saber se há atualização
writeFileSync(`${OUT}/build.json`, JSON.stringify({ build: +process.env.GITHUB_RUN_NUMBER || 0 }));
console.log('www/ pronto:', KEEP.filter(existsSync).join(', '));
