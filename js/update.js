// Atualização automática, igual ao TAIREN.
// • Site (PWA): o service worker sempre confere a versão no servidor (no-cache), então a versão nova
//   chega na hora; quando um service worker novo assume, a tela avisa e recarrega.
// • App Android (Capacitor): o app baixa sozinho o pacote com as telas novas (cruzeiro-web.zip)
//   do GitHub Releases e troca na próxima vez que abrir. Só quando muda a parte nativa
//   (scripts/apk-min.txt) é preciso instalar o APK de novo.
export const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const REL = 'https://github.com/RickDevDadz7/cruzeiro/releases/download/apk/';
export const UPD = {
  apk: REL + 'cruzeiro.apk', web: REL + 'cruzeiro-web.zip',
  api: 'https://api.github.com/repos/RickDevDadz7/cruzeiro/releases/tags/apk',
  KEY: 'cz:upd', mine: 0, latest: 0, latestVer: '', min: 0, sha: '', ready: '', busy: false, needApk: false,
};
const OTA = () => window.Capacitor?.Plugins?.CapacitorUpdater;
let paint = () => { };
export const onUpdate = fn => { paint = fn; };

export const updNew = () => UPD.mine > 0 && UPD.latest > UPD.mine;
export const updAuto = () => !!OTA() && !UPD.needApk;
const saved = () => { try { return JSON.parse(localStorage.getItem(UPD.KEY) || '{}'); } catch (e) { return {}; } };
async function mine() { if (!UPD.mine) try { UPD.mine = +(await (await fetch('build.json', { cache: 'no-store' })).json()).build || 0; } catch (e) { } return UPD.mine; }

// ao abrir: avisa o plugin que esta versão funciona (senão ele volta para a anterior) e aplica a já baixada
export async function updStart() {
  const o = OTA(); if (!o) return;
  try {
    await o.notifyAppReady();
    if (!await mine()) return;
    const { bundles = [] } = await o.list();
    const b = bundles.filter(x => x.status === 'pending' && +x.version > UPD.mine).sort((x, y) => y.version - x.version)[0];
    if (b) await o.set({ id: b.id }); // recarrega já na versão nova
  } catch (e) { }
}

// versão nova já baixada: troca quando o app vai para o fundo (ninguém vê a tela recarregar)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && UPD.ready && OTA()) OTA().set({ id: UPD.ready }).catch(() => { });
});

export async function updCheck(force = false) {
  if (!NATIVE || !await mine()) return;
  let c = saved();
  if (force || !c.t || Date.now() - c.t >= 3 * 3600e3) {
    try {
      const j = await (await fetch(UPD.api, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' })).json();
      const pega = re => (re.exec(j?.body || '') || [])[1];
      const b = +pega(/build:\s*(\d+)/) || 0;
      if (b) { c = { ...c, t: Date.now(), b, v: pega(/versao:\s*(\d+(?:\.\d+)*)/) || '', m: +pega(/min:\s*(\d+)/) || 0, s: pega(/sha:\s*([0-9a-f]{64})/) || '' }; localStorage.setItem(UPD.KEY, JSON.stringify(c)); }
    } catch (e) { }
  }
  UPD.latest = +c.b || 0; UPD.latestVer = c.v || ''; UPD.min = +c.m || 0; UPD.sha = c.s || '';
  if (updNew()) await download();
  if (updNew() || force) paint();
}

async function download() {
  const o = OTA(); if (!o || UPD.ready || UPD.busy) return;
  UPD.busy = true;
  try {
    const apk = +(await window.Capacitor.Plugins.App.getInfo()).build || 0;
    if (apk < UPD.min) UPD.needApk = true;
    else {
      const v = String(UPD.latest), { bundles = [] } = await o.list(), ja = bundles.filter(x => x.version === v);
      if (ja.some(x => x.status === 'error')) UPD.needApk = true; // essa versão já falhou aqui: oferece o APK
      else {
        const b = ja.find(x => x.status === 'pending') || await o.download({ url: `${UPD.web}?v=${v}`, version: v, ...(UPD.sha ? { checksum: UPD.sha } : {}) });
        UPD.ready = b.id;
      }
    }
  } catch (e) { } // sem internet: tenta de novo na próxima vez
  UPD.busy = false;
}

export async function updOpen() {
  if (UPD.ready) { try { await OTA().set({ id: UPD.ready }); return; } catch (e) { UPD.ready = ''; UPD.needApk = true; paint(); } }
  try { if (window.Capacitor?.Plugins?.Browser) { window.Capacitor.Plugins.Browser.open({ url: UPD.apk }); return; } } catch (e) { }
  window.open(UPD.apk, '_blank');
}

export function updDismiss() { const c = saved(); c.no = UPD.latest; localStorage.setItem(UPD.KEY, JSON.stringify(c)); }
// nome da versão nova para mostrar na tela (ex.: 0.4.1); o número do build só se a versão não vier
export const updLabel = () => UPD.latestVer || `build ${UPD.latest}`;

export const updDismissed = () => saved().no === UPD.latest;

// --- site (PWA): registra o service worker e recarrega quando chega versão nova
export function registerSW(onNewVersion) {
  if (NATIVE || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    // confere de novo quando a pessoa volta para o app
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => { }); });
  }).catch(() => { });
  let trocou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!tinha || trocou) return; // primeira instalação não precisa recarregar
    trocou = true;
    onNewVersion();
  });
}
