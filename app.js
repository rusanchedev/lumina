// Pinta la galería a partir de data/galeria.json (lo edita Pages CMS)
// y fotos/manifest.json (lo genera scripts/procesar.mjs).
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

function overlay(f) {
  const o = document.createElement('div');
  o.className = 'photo-overlay';
  if (f.lugar) { const s = document.createElement('span'); s.className = 'location'; s.textContent = f.lugar; o.append(s); }
  if (f.titulo) { const h = document.createElement('h2'); h.textContent = f.titulo; o.append(h); }
  return o;
}

async function iniciar() {
  const [galeria, manifiesto] = await Promise.all([
    fetch('data/galeria.json').then((r) => r.json()),
    fetch('fotos/manifest.json').then((r) => r.json()).catch(() => ({})),
  ]);

  if (galeria.titulo) {
    $('titulo').textContent = galeria.titulo;
    $('pie-titulo').textContent = galeria.titulo;
    document.title = `${galeria.titulo} | Fotografía Visual`;
  }
  if (galeria.subtitulo) $('subtitulo').textContent = galeria.subtitulo;
  $('anio').textContent = new Date().getFullYear();

  const todas = [];
  const main = $('galeria');
  const nav = $('secciones-nav');
  let primera = true;

  for (const sec of galeria.secciones ?? []) {
    const fotos = (sec.fotos ?? [])
      .map((f) => ({ ...f, m: manifiesto[(f.imagen ?? '').replace(/^\/+/, '')] }))
      .filter((f) => f.m);
    if (!fotos.length) continue;

    const id = slug(sec.nombre || 'seccion');
    const a = document.createElement('a');
    a.href = `#${id}`;
    a.textContent = sec.nombre;
    nav.append(a);

    const section = document.createElement('section');
    section.className = 'seccion';
    section.id = id;
    const h = document.createElement('h2');
    h.className = 'seccion-titulo';
    h.textContent = sec.nombre;
    section.append(h);
    if (sec.descripcion) {
      const p = document.createElement('p');
      p.className = 'seccion-desc';
      p.textContent = sec.descripcion;
      section.append(p);
    }

    const grid = document.createElement('div');
    grid.className = 'immersive-gallery';
    for (const f of fotos) {
      const i = todas.push(f) - 1;
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'photo-item';
      item.style.background = f.m.color;
      item.setAttribute('aria-label', `Ver ${f.titulo || 'foto'} a pantalla completa`);
      item.append(picture(f.m, f.titulo || f.lugar || '', '(max-width: 768px) 100vw, 50vw', !primera), overlay(f));
      item.addEventListener('click', () => abrir(i));
      grid.append(item);
      primera = false;
    }
    section.append(grid);
    main.append(section);
  }
  if (nav.children.length < 2) nav.hidden = true;

  // Visor a pantalla completa: carga la versión que corresponde a la pantalla (hasta 3840 px).
  const visor = $('visor');
  let actual = 0;
  function abrir(i) {
    actual = (i + todas.length) % todas.length;
    const f = todas[actual];
    const nueva = picture(f.m, f.titulo || f.lugar || '', '100vw', false);
    nueva.id = 'visor-picture';
    $('visor-picture').replaceWith(nueva);
    $('visor-lugar').textContent = f.lugar || '';
    $('visor-titulo').textContent = f.titulo || '';
    if (!visor.open) visor.showModal();
  }
  $('visor-cerrar').addEventListener('click', () => visor.close());
  $('visor-ant').addEventListener('click', () => abrir(actual - 1));
  $('visor-sig').addEventListener('click', () => abrir(actual + 1));
  visor.addEventListener('click', (e) => { if (e.target === visor) visor.close(); });
  visor.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') abrir(actual - 1);
    if (e.key === 'ArrowRight') abrir(actual + 1);
  });
  let x0 = null;
  visor.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  visor.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 50) abrir(actual + (dx < 0 ? 1 : -1));
    x0 = null;
  });
}

iniciar();
