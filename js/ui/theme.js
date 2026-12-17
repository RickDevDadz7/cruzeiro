// Tema claro/escuro com a paisagem de fundo e a transição do sol/lua.
// O círculo nasce no botão (o sol ou a lua) e se abre até cobrir a tela inteira com o novo tema.
import { drawScene, sceneFor, sceneName } from './scenes.js';

const KEY = 'cz:theme';
const root = document.documentElement;
const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let atual = { name: null, dark: null };

export const isDark = () => root.dataset.theme === 'dark';
export function initialTheme() {
  const salvo = localStorage.getItem(KEY);
  return salvo === 'dark' || salvo === 'light' ? salvo : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

function paintButton() {
  const b = document.getElementById('themeBtn');
  if (!b) return;
  const dark = isDark();
  b.dataset.mode = dark ? 'dark' : 'light';
  b.setAttribute('aria-label', dark ? 'Mudar para o modo claro (dia)' : 'Mudar para o modo escuro (noite)');
  b.title = dark ? 'Modo claro' : 'Modo escuro';
}

function applyTheme(t) {
  root.dataset.theme = t;
  localStorage.setItem(KEY, t);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = t === 'dark' ? '#0E1216' : '#F6C000';
  paintButton();
}

// Troca a paisagem. Entre telas: esmaece uma sobre a outra. Na troca de tema: instantâneo (o círculo faz a transição).
export function setScene(view, { instant = false } = {}) {
  const box = document.getElementById('scene');
  if (!box) return;
  const name = sceneFor(view), dark = isDark();
  if (atual.name === name && atual.dark === dark) return;
  atual = { name, dark };
  const layer = document.createElement('div');
  layer.className = 'layer';
  layer.innerHTML = drawScene(name, dark);
  box.setAttribute('title', sceneName(name, dark));
  box.appendChild(layer);
  const velhas = [...box.children].filter(c => c !== layer);
  if (instant || reduz()) { layer.classList.add('on'); velhas.forEach(v => v.remove()); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.add('on')));
  setTimeout(() => velhas.forEach(v => v.remove()), 900);
}

export function initTheme(getView) {
  applyTheme(root.dataset.theme || initialTheme());
  setScene(getView(), { instant: true });
  const b = document.getElementById('themeBtn');
  if (!b) return;
  b.addEventListener('click', () => toggle(b, getView));
}

function toggle(btn, getView) {
  const next = isDark() ? 'light' : 'dark';
  const r = btn.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const raio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const troca = () => { applyTheme(next); setScene(getView(), { instant: true }); };
  btn.classList.remove('burst'); void btn.offsetWidth; btn.classList.add('burst');
  if (reduz()) { troca(); return; }
  if (document.startViewTransition) {
    root.classList.add('vt-theme');
    const vt = document.startViewTransition(troca);
    vt.ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] },
        { duration: 1100, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    vt.finished.finally(() => root.classList.remove('vt-theme'));
    return;
  }
  // Navegador sem View Transitions: um disco com a cor e a paisagem nova cresce a partir do botão.
  const disco = document.createElement('div');
  disco.className = 'theme-disc ' + next;
  disco.innerHTML = drawScene(sceneFor(getView()), next === 'dark');
  disco.style.clipPath = `circle(0px at ${x}px ${y}px)`;
  document.body.appendChild(disco);
  const anim = disco.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${raio}px at ${x}px ${y}px)`] }, { duration: 1000, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
  anim.finished.then(() => { troca(); disco.animate({ opacity: [1, 0] }, { duration: 250 }).finished.then(() => disco.remove()); });
}
