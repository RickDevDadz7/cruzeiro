// Paisagens da Austrália em estilo cartoon (SVG feito à mão em código, sem imagens externas).
// Cada tela tem uma cena de dia e uma de noite. by Riktarov
// Área útil: viewBox 1000×1000. No celular aparece o miolo (x ≈ 270–730);
// os pontos turísticos ficam entre y ≈ 100 e 470 para aparecerem no topo da tela.

let uid = 0;
const rnd = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- peças comuns
function sky(id, d, top, bottom) {
  const [a, b] = d ? (top ? [top, bottom] : ['#0A1230', '#2B3A6B']) : (top ? [top, bottom] : ['#6EC1F0', '#DDF2FB']);
  return `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/></linearGradient>
  <radialGradient id="${id}g"><stop offset="0" stop-color="${d ? '#FFF6D8' : '#FFF3B0'}" stop-opacity=".55"/><stop offset="1" stop-color="${d ? '#FFF6D8' : '#FFE27A'}" stop-opacity="0"/></radialGradient></defs>
  <rect width="1000" height="1000" fill="url(#${id}s)"/>`;
}
const sun = (id, x = 650, y = 130) => `<g class="sc-sun"><circle cx="${x}" cy="${y}" r="120" fill="url(#${id}g)"/><circle cx="${x}" cy="${y}" r="46" fill="#FFD43B"/><circle cx="${x}" cy="${y}" r="38" fill="#FFE36E"/></g>`;
function moon(id, x = 650, y = 125) {
  return `<g class="sc-moon"><circle cx="${x}" cy="${y}" r="110" fill="url(#${id}g)"/><mask id="${id}m"><circle cx="${x}" cy="${y}" r="34" fill="#fff"/><circle cx="${x + 16}" cy="${y - 10}" r="30" fill="#000"/></mask>
  <circle cx="${x}" cy="${y}" r="34" fill="#FFF1C1" mask="url(#${id}m)"/></g>`;
}
function stars(seed, n = 70, maxY = 420) {
  const r = rnd(seed); let s = '';
  for (let i = 0; i < n; i++) {
    const x = r() * 1000, y = r() * maxY, z = r() * 1.6 + .5, tw = r() < .3;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${z.toFixed(1)}" fill="#fff" ${tw ? `class="sc-tw" style="animation-delay:${(r() * 4).toFixed(1)}s"` : `opacity="${(.5 + r() * .5).toFixed(2)}"`}/>`;
  }
  return `<g class="sc-stars">${s}</g>`;
}
function snow(seed, n = 70) {
  const r = rnd(seed); let f = '';
  for (let i = 0; i < n; i++) f += `<circle cx="${(r() * 1000).toFixed(0)}" cy="${(r() * 1000).toFixed(0)}" r="${(r() * 2.6 + 1).toFixed(1)}" fill="#fff" opacity="${(.55 + r() * .45).toFixed(2)}"/>`;
  return `<g class="sc-snow"><g>${f}</g><g transform="translate(0,-1000)">${f}</g></g>`;
}
const cloud = (x, y, s = 1, c = '#fff') => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><ellipse cx="0" cy="0" rx="60" ry="22"/><ellipse cx="-28" cy="-14" rx="30" ry="24"/><ellipse cx="18" cy="-22" rx="36" ry="30"/><ellipse cx="50" cy="-6" rx="26" ry="18"/></g>`;
const clouds = d => d ? '' : `<g class="sc-clouds" opacity=".95">${cloud(180, 150, 1)}${cloud(820, 210, .8)}${cloud(420, 90, .6)}</g>`;
const pine = (x, y, h, c) => { x = +x; y = +y; h = +h; return `<path d="M${x} ${y - h} L${x + h * .34} ${y - h * .45} L${x + h * .2} ${y - h * .45} L${x + h * .4} ${y} L${x - h * .4} ${y} L${x - h * .2} ${y - h * .45} L${x - h * .34} ${y - h * .45} Z" fill="${c}"/>`; };
function pines(seed, x0, x1, y, h, c, n) { const r = rnd(seed); let s = ''; for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + r() * .6) / n; s += pine(x.toFixed(0), y + r() * 14, h * (.75 + r() * .5), c); } return s; }
const snowpine = (x, y, h, c) => pine(x, y, h, c) + `<path d="M${x} ${y - h} L${x + h * .2} ${y - h * .62} L${x - h * .2} ${y - h * .62} Z" fill="#E8F0FF"/>`;
const tree = (x, y, s, c, t) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-10" width="8" height="26" fill="${t}"/><circle cx="0" cy="-30" r="24" fill="${c}"/><circle cx="-14" cy="-18" r="16" fill="${c}"/><circle cx="14" cy="-18" r="16" fill="${c}"/></g>`;
const win = (x, y, w, h, d, lit = .75) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) / 3}" fill="${d ? '#FFD36B' : '#5A6E86'}" ${d ? `opacity="${lit}" class="lit"` : ''}/>`;

// Cruzeiro do Sul (Crux) + Alfa e Beta Centauro: dá nome ao app e está nas bandeiras do Brasil e da Austrália
function cruzeiro(x = 620, y = 150, k = 1) {
  const st = (dx, dy, r) => `<path transform="translate(${x + dx * k} ${y + dy * k}) scale(${r * k})" d="M0 -10 L2.4 -3 L9.5 -3 L3.8 1.4 L5.9 8.4 L0 4.2 L-5.9 8.4 L-3.8 1.4 L-9.5 -3 L-2.4 -3 Z" fill="#fff"/>`;
  return `<g class="sc-crux">${st(0, -70, 1.1)}${st(-48, -8, 1)}${st(44, 0, .95)}${st(4, 72, 1.25)}${st(18, 18, .5)}${st(-190, 40, .9)}${st(-230, 62, 1)}</g>`;
}
const kanga = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M0 0 C-6 -22 -2 -44 14 -52 C20 -56 24 -66 22 -74 L26 -72 L30 -78 L32 -70 C38 -66 38 -58 32 -54 C40 -46 42 -30 36 -14 L44 0 L34 0 L28 -8 C22 -4 12 -2 8 0 Z M2 -8 C-20 -6 -40 -2 -60 4 C-40 -4 -20 -12 2 -18 Z"/></g>`;
const euca = (x, y, s, c, t) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 0 L-2 -60 L-14 -84 L-1 -66 L2 -96 L4 -64 L16 -86 L5 -58 L5 0 Z" fill="${t}"/><ellipse cx="-16" cy="-92" rx="22" ry="12" fill="${c}"/><ellipse cx="14" cy="-102" rx="24" ry="13" fill="${c}"/><ellipse cx="0" cy="-118" rx="20" ry="12" fill="${c}"/><ellipse cx="22" cy="-84" rx="16" ry="9" fill="${c}"/></g>`;

// ---------- 1) Painel: praia com surfe; à noite, o Cruzeiro do Sul sobre o mar
function praia(d) {
  const id = 'sc' + (++uid);
  const C = d ? { sea: '#163A63', sea2: '#0F2C4E', foam: '#9FC3E8', sand: '#B9A27A', sand2: '#A08A63', head: '#1E2D45' } : { sea: '#1FA4D6', sea2: '#1487BB', foam: '#FFFFFF', sand: '#F3DDA4', sand2: '#E8C985', head: '#5E8F4E' };
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d)}${d ? stars(21, 90) + cruzeiro(560, 200, 1.1) : sun(id, 680, 140) + clouds(d)}
  <path d="M0 400 C80 360 150 330 230 350 C280 362 300 390 300 420 L0 420 Z" fill="${C.head}"/>
  <rect y="410" width="1000" height="200" fill="${C.sea}"/>
  <path d="M0 470 C120 450 240 490 360 468 C480 446 600 490 720 470 C840 450 920 480 1000 466 L1000 610 L0 610 Z" fill="${C.sea2}"/>
  <g class="sc-waves" fill="none" stroke="${C.foam}" stroke-width="5" stroke-linecap="round" opacity=".85"><path d="M60 520 C120 500 180 540 240 520"/><path d="M420 540 C480 520 540 560 600 540"/><path d="M760 515 C820 495 880 535 940 515"/></g>
  <path d="M0 590 C200 560 420 600 620 580 C800 562 900 572 1000 584 L1000 1000 L0 1000 Z" fill="${C.sand}"/>
  <path d="M0 720 C260 690 520 730 760 700 C880 686 960 696 1000 704 L1000 1000 L0 1000 Z" fill="${C.sand2}"/>
  <g transform="translate(610 560) rotate(-12)"><ellipse cx="0" cy="0" rx="70" ry="10" fill="${d ? '#C8735A' : '#FF7A59'}"/><path d="M-60 0 L60 0" stroke="#fff" stroke-width="3"/></g>
  <g transform="translate(300 640)"><path d="M0 0 L0 -90" stroke="${d ? '#8B7A66' : '#7A5A3A'}" stroke-width="5"/><path d="M-60 -80 C-30 -120 30 -120 60 -80 Z" fill="${d ? '#6A4A5A' : '#FFCB3B'}"/><path d="M-60 -80 C-40 -95 -20 -100 0 -100 L0 -80 Z" fill="${d ? '#4F3846' : '#EE5A3A'}"/></g>
  </svg>`;
}

// ---------- 2) Plano: o Outback vermelho com o monólito e cangurus; à noite, a Via Láctea
function outback(d) {
  const id = 'sc' + (++uid);
  const C = d ? { rock: '#5A2E2A', rock2: '#47231F', g1: '#3A2A2A', g2: '#2E2222', bush: '#2B3A2E', k: '#1A1414' } : { rock: '#C8552D', rock2: '#A8431F', g1: '#E08A4A', g2: '#D06E36', bush: '#7D8F45', k: '#7A3D1E' };
  const top = d ? ['#0B1030', '#3B2C5E'] : ['#FFB25B', '#FFE4B0'];
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d, ...top)}${d ? stars(33, 140, 480) + `<path d="M100 60 C300 200 600 300 950 420" stroke="#C9B8FF" stroke-width="70" opacity=".12" fill="none"/>` + cruzeiro(720, 170, .8) : sun(id, 300, 170)}
  <path d="M340 480 C350 420 390 396 470 392 L640 394 C700 398 730 430 742 480 Z" fill="${C.rock}"/>
  <path d="M390 480 C396 440 410 420 430 412 M520 480 C522 440 530 420 548 404 M620 480 C626 448 640 426 660 414" stroke="${C.rock2}" stroke-width="6" fill="none"/>
  <path d="M0 470 C200 450 420 484 620 470 C800 458 900 462 1000 470 L1000 1000 L0 1000 Z" fill="${C.g1}"/>
  <path d="M0 640 C240 600 520 650 780 610 C880 596 960 604 1000 612 L1000 1000 L0 1000 Z" fill="${C.g2}"/>
  ${[[140, 500], [230, 520], [820, 505], [900, 530], [700, 560]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${26 + i * 4}" ry="12" fill="${C.bush}"/>`).join('')}
  ${kanga(560, 600, 1.4, C.k)}${kanga(640, 612, 1, C.k)}
  </svg>`;
}

// ---------- 3) Cidades: porto com casa de ópera de "velas" e ponte em arco (estilizado)
function porto(d) {
  const id = 'sc' + (++uid);
  const C = d ? { city: '#1A2440', city2: '#22305A', sea: '#0E2546', br: '#5B6C90', op: '#E9EEF8', base: '#8A7F72' } : { city: '#8FA9C8', city2: '#6F8CB0', sea: '#2E8FC9', br: '#5A6B82', op: '#FFFFFF', base: '#D9B99A' };
  const bld = [[40, 300, 50], [100, 250, 40], [150, 280, 60], [220, 220, 45], [275, 270, 55], [740, 260, 50], [800, 210, 45], [855, 290, 60], [925, 240, 50]];
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d)}${d ? stars(41) + moon(id, 520, 120) : sun(id, 520, 120) + clouds(d)}
  ${bld.map(([x, y, w], i) => `<rect x="${x}" y="${y}" width="${w}" height="${470 - y}" fill="${i % 2 ? C.city : C.city2}"/>${d ? [0, 1, 2, 3].map(k => win(x + 8, y + 16 + k * 40, 8, 10, d, .6) + win(x + w - 16, y + 30 + k * 40, 8, 10, d, .4)).join('') : ''}`).join('')}
  <rect y="460" width="1000" height="540" fill="${C.sea}"/>
  <path d="M560 470 C620 340 860 340 920 470" stroke="${C.br}" stroke-width="16" fill="none"/>
  <path d="M560 420 L920 420" stroke="${C.br}" stroke-width="10"/>${[600, 640, 680, 720, 760, 800, 840, 880].map(x => `<path d="M${x} 420 L${x} ${470 - Math.sin((x - 560) / 360 * Math.PI) * 110}" stroke="${C.br}" stroke-width="3"/>`).join('')}
  <rect x="548" y="400" width="24" height="70" fill="${C.base}"/><rect x="908" y="400" width="24" height="70" fill="${C.base}"/>
  <rect x="240" y="470" width="260" height="26" fill="${C.base}"/>
  <path d="M260 470 C262 420 290 384 330 372 C318 404 312 440 316 470 Z M320 470 C324 410 360 370 410 360 C392 398 386 436 390 470 Z M394 470 C398 420 430 390 470 384 C458 412 454 442 456 470 Z" fill="${C.op}" stroke="${d ? '#B9C4DC' : '#D7DEE8'}" stroke-width="2"/>
  <path d="M0 640 C200 610 400 650 600 625 C800 600 900 620 1000 630 L1000 1000 L0 1000 Z" fill="${d ? '#0A1D38' : '#2580B8'}"/>
  <g class="sc-waves" fill="none" stroke="${d ? '#3A5E8C' : '#BFE6FA'}" stroke-width="4" opacity=".7"><path d="M80 560 C120 548 160 572 200 560"/><path d="M640 580 C680 568 720 592 760 580"/></g>
  </svg>`;
}

// ---------- 4) Vistos: estrada no Outback com a placa amarela de canguru
function estrada(d) {
  const id = 'sc' + (++uid);
  const C = d ? { g: '#3A2E2A', g2: '#2C2321', road: '#2A2A30', line: '#C9B26A', post: '#8A8A8A', sign: '#C9A400' } : { g: '#D9935A', g2: '#C67B45', road: '#4A4A52', line: '#FFE37A', post: '#9A9A9A', sign: '#F6C000' };
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d, ...(d ? ['#0B1030', '#2B3A6B'] : ['#5BB7EC', '#E2F3FB']))}${d ? stars(51, 110) + cruzeiro(360, 170, .9) : sun(id, 760, 150) + clouds(d)}
  <path d="M0 450 L1000 450 L1000 1000 L0 1000 Z" fill="${C.g}"/>
  <path d="M0 700 C300 660 700 700 1000 670 L1000 1000 L0 1000 Z" fill="${C.g2}"/>
  <path d="M492 450 L508 450 L760 1000 L240 1000 Z" fill="${C.road}"/>
  ${[0, 1, 2, 3, 4].map(i => { const y = 470 + i * i * 28 + i * 30, h = 10 + i * 12, w = 2 + i * 2.5; return `<rect x="${500 - w / 2}" y="${y}" width="${w}" height="${h}" fill="${C.line}"/>`; }).join('')}
  <g transform="translate(700 560)"><rect x="-4" y="0" width="8" height="150" fill="${C.post}"/><path d="M0 -70 L70 0 L0 70 L-70 0 Z" fill="${C.sign}" stroke="#111" stroke-width="5"/>${kanga(-18, 34, .8, '#111')}</g>
  ${euca(170, 520, 1.3, d ? '#24352A' : '#6E8F5E', d ? '#C8C0B0' : '#EDE6D8')}
  </svg>`;
}

// ---------- 5) Entrevista e listas: bosque de eucaliptos com coala
function eucalipto(d) {
  const id = 'sc' + (++uid);
  const C = d ? { h: '#1E2B3E', g1: '#1C2B22', g2: '#16221B', leaf: '#2C4234', bark: '#B9B2A4', koala: '#8C8C96' } : { h: '#7FA2C4', g1: '#8CBF6A', g2: '#6FA654', leaf: '#5F8C5A', bark: '#EFE8DA', koala: '#9A9AA6' };
  return `<svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  ${sky(id, d)}${d ? stars(61) + moon(id, 700, 130) : sun(id, 700, 130) + clouds(d)}
  <path d="M0 440 C150 380 300 400 450 370 C600 340 800 380 1000 360 L1000 520 L0 520 Z" fill="${C.h}"/>
  <path d="M0 500 C200 470 400 500 600 480 C800 460 900 470 1000 480 L1000 1000 L0 1000 Z" fill="${C.g1}"/>
  <path d="M0 680 C260 640 520 690 760 650 C880 636 960 646 1000 654 L1000 1000 L0 1000 Z" fill="${C.g2}"/>
  ${euca(230, 560, 2.4, C.leaf, C.bark)}${euca(420, 520, 1.4, C.leaf, C.bark)}${euca(800, 580, 2.6, C.leaf, C.bark)}
  <g transform="translate(244 430)"><ellipse cx="0" cy="0" rx="20" ry="26" fill="${C.koala}"/><circle cx="0" cy="-30" r="17" fill="${C.koala}"/><circle cx="-16" cy="-40" r="10" fill="${C.koala}"/><circle cx="16" cy="-40" r="10" fill="${C.koala}"/><ellipse cx="0" cy="-26" rx="5" ry="7" fill="#333"/><circle cx="-7" cy="-34" r="2.5" fill="#222"/><circle cx="7" cy="-34" r="2.5" fill="#222"/></g>
  ${d ? '' : '<g fill="#E9473F"><path d="M600 300 l14 -6 l-4 10 z"/><path d="M640 280 l14 -6 l-4 10 z"/></g>'}
  </svg>`;
}

const MAPA = { painel: 'praia', plano: 'outback', cidades: 'porto', cidade: 'porto', comparar: 'porto', rotas: 'estrada', entrevista: 'eucalipto', perfil: 'eucalipto', linha: 'eucalipto', checklists: 'eucalipto', vida: 'praia', animais: 'eucalipto', fontes: 'outback', mais: 'praia', sobre: 'outback', imprimir: 'praia' };
export const SCENES = {
  praia: { dia: 'Praia com surfe', noite: 'O Cruzeiro do Sul sobre o mar', draw: praia },
  outback: { dia: 'Outback e cangurus', noite: 'Via Láctea no deserto', draw: outback },
  porto: { dia: 'Porto com a casa de ópera e a ponte', noite: 'Porto iluminado', draw: porto },
  estrada: { dia: 'Estrada no Outback', noite: 'Estrada sob o Cruzeiro do Sul', draw: estrada },
  eucalipto: { dia: 'Bosque de eucaliptos com coala', noite: 'Eucaliptos à noite', draw: eucalipto },
};
export const sceneFor = view => MAPA[view] || 'praia';
export const drawScene = (name, dark) => (SCENES[name] || SCENES.praia).draw(!!dark);
export const sceneName = (name, dark) => (SCENES[name] || SCENES.praia)[dark ? 'noite' : 'dia'];
