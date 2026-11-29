// Pinta la galería a partir de data/galeria.json (lo edita Pages CMS)
// y fotos/manifest.json (lo genera scripts/procesar.mjs).
// Portada: una miniatura por sección (la primera foto hace de portada).
// #/<seccion>: miniaturas de las fotos de esa sección.
// Al pulsar una foto se abre el visor a pantalla completa.
const $ = (id) => document.getElementById(id);
const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const srcset = (m, ext) => m.anchos.map((w) => `${m.base}-${w}.${ext} ${w}w`).join(', ');

function picture(m, alt, sizes, lazy) {
  const p = document.createElement('picture');
  for (const ext of ['avif', 'webp']) {
    const s = document.createElement('source');
    s.type = `image/${ext}`;
    s.srcset = srcset(m, ext);
    s.sizes = sizes;
    p.append(s);
  }
  const img = document.createElement('img');
  img.src = `${m.base}-${m.anchos[0]}.webp`;
  img.alt = alt;
  img.width = m.ancho;
  img.height = m.alto;
  if (lazy) img.loading = 'lazy';
  img.decoding = 'async';
  p.append(img);
  return p;
}

function el(tag, clase, texto) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
}

const MINIATURA = '(max-width: 600px) 50vw, (max-width: 1200px) 33vw, 400px';
let secciones = [];
let visibles = [];

function portada() {
  const main = $('galeria');
  main.replaceChildren();
  const grid = el('div', 'rejilla rejilla-secciones');
  secciones.forEach((sec, i) => {
    const a = el('a', 'tarjeta');
    a.href = `#/${sec.id}`;
    a.style.background = sec.fotos[0].m.color;
    a.append(picture(sec.fotos[0].m, '', MINIATURA, i > 5));
    const pie = el('div', 'tarjeta-pie');
    pie.append(el('h2', '', sec.nombre), el('span', 'location', `${sec.fotos.length} ${sec.fotos.length === 1 ? 'foto' : 'fotos'}`));
    a.append(pie);
    grid.append(a);
  });
  if (!secciones.length) grid.append(el('p', 'seccion-desc', 'Todavía no hay fotos.'));
  main.append(grid);
  document.title = `${titulo} | Fotografía Visual`;
}

function seccion(sec) {
  const main = $('galeria');
  main.replaceChildren();
  const cab = el('div', 'seccion-cabecera');
  const volver = el('a', 'volver', '← Secciones');
  volver.href = '#/';
  cab.append(volver, el('h1', 'seccion-titulo', sec.nombre));
  if (sec.descripcion) cab.append(el('p', 'seccion-desc', sec.descripcion));
  main.append(cab);

  visibles = sec.fotos;
  const grid = el('div', 'rejilla rejilla-fotos');
  sec.fotos.forEach((f, i) => {
    const b = el('button', 'miniatura');
    b.type = 'button';
    b.style.background = f.m.color;
    b.setAttribute('aria-label', `Ver ${f.titulo || 'foto'} a pantalla completa`);
    b.append(picture(f.m, f.titulo || f.lugar || '', MINIATURA, i > 8));
    if (f.titulo || f.lugar) {
      const o = el('div', 'miniatura-pie');
      if (f.lugar) o.append(el('span', 'location', f.lugar));
      if (f.titulo) o.append(el('h2', '', f.titulo));
      b.append(o);
    }
    b.addEventListener('click', () => abrir(i));
    grid.append(b);
  });
  main.append(grid);
  document.title = `${sec.nombre} | ${titulo}`;
}

function ruta() {
  if ($('visor').open) $('visor').close();
  const id = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const sec = secciones.find((s) => s.id === id);
  if (sec) seccion(sec); else portada();
  window.scrollTo(0, 0);
}

// Visor a pantalla completa: carga la versión que corresponde a la pantalla (hasta 3840 px).
let actual = 0;
function abrir(i) {
  const visor = $('visor');
  actual = (i + visibles.length) % visibles.length;
  const f = visibles[actual];
  const nueva = picture(f.m, f.titulo || f.lugar || '', '100vw', false);
  nueva.id = 'visor-picture';
  $('visor-picture').replaceWith(nueva);
  $('visor-lugar').textContent = f.lugar || '';
  $('visor-titulo').textContent = f.titulo || '';
  const varias = visibles.length > 1;
  $('visor-ant').hidden = !varias;
  $('visor-sig').hidden = !varias;
  if (!visor.open) visor.showModal();
}

let titulo = 'Lumina';

async function iniciar() {
  const [galeria, manifiesto] = await Promise.all([
    fetch('data/galeria.json').then((r) => r.json()),
    fetch('fotos/manifest.json').then((r) => r.json()).catch(() => ({})),
  ]);

  if (galeria.titulo) titulo = galeria.titulo;
  $('titulo').textContent = titulo;
  $('pie-titulo').textContent = titulo;
  if (galeria.subtitulo) $('subtitulo').textContent = galeria.subtitulo;
  $('anio').textContent = new Date().getFullYear();

  const usados = new Set();
  for (const sec of galeria.secciones ?? []) {
    const fotos = (sec.fotos ?? [])
      .map((f) => ({ ...f, m: manifiesto[(f.imagen ?? '').replace(/^\/+/, '')] }))
      .filter((f) => f.m);
    if (!fotos.length) continue;
    let id = slug(sec.nombre || 'seccion') || 'seccion';
    while (usados.has(id)) id += '-2';
    usados.add(id);
    secciones.push({ ...sec, id, fotos });
  }

  const visor = $('visor');
  $('visor-cerrar').addEventListener('click', () => visor.close());
  $('visor-ant').addEventListener('click', () => abrir(actual - 1));
  $('visor-sig').addEventListener('click', () => abrir(actual + 1));
  visor.addEventListener('click', (e) => { if (e.target === visor || e.target.tagName === 'IMG') visor.close(); });
  visor.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') abrir(actual - 1);
    if (e.key === 'ArrowRight') abrir(actual + 1);
  });
  let x0 = null;
  visor.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  visor.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) { e.preventDefault(); abrir(actual + (dx < 0 ? 1 : -1)); }
    x0 = null;
  });

  window.addEventListener('hashchange', ruta);
  ruta();
}

iniciar();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
