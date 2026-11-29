// Genera la web en _site/: copia los archivos estáticos y crea, para cada
// foto de data/galeria.json, versiones AVIF y WebP de 800 a 3840 px.
// Las versiones no llevan metadatos (ni GPS). Se guardan en .cache/fotos
// para no recalcular las que ya existen.
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ANCHOS = [800, 1600, 2560, 3840];
const SALIDA = '_site';
const CACHE = '.cache/fotos';
const ESTATICOS = ['index.html', 'styles.css', 'app.js', 'sw.js', 'manifest.webmanifest', 'favicon.svg', 'iconos', 'CNAME', 'data/galeria.json'];

const existe = (p) => access(p).then(() => true, () => false);

const galeria = JSON.parse(await readFile('data/galeria.json', 'utf8'));
const imagenes = new Set();
for (const s of galeria.secciones ?? []) {
  for (const f of s.fotos ?? []) if (f.imagen) imagenes.add(f.imagen.replace(/^\/+/, ''));
}

await rm(SALIDA, { recursive: true, force: true });
await mkdir(path.join(SALIDA, 'fotos'), { recursive: true });
await mkdir(CACHE, { recursive: true });
for (const f of ESTATICOS) if (await existe(f)) await cp(f, path.join(SALIDA, f), { recursive: true });

// Añade ?v=<hash> a styles.css y app.js en index.html para que los navegadores
// descarguen siempre la versión nueva en vez de la guardada en caché.
{
  let html = await readFile(path.join(SALIDA, 'index.html'), 'utf8');
  for (const f of ['styles.css', 'app.js']) {
    const h = createHash('sha1').update(await readFile(f)).digest('hex').slice(0, 8);
    html = html.replaceAll(`"${f}"`, `"${f}?v=${h}"`);
  }
  await writeFile(path.join(SALIDA, 'index.html'), html);
}

const manifiesto = {};
let errores = 0;
for (const rel of imagenes) {
  if (!(await existe(rel))) {
    console.warn(`AVISO: no existe ${rel}, se omite`);
    errores++;
    continue;
  }
  const datos = await readFile(rel);
  const hash = createHash('sha1').update(datos).digest('hex').slice(0, 10);
  const base = `${path.parse(rel).name.replace(/[^\w-]+/g, '-')}-${hash}`;
  const img = sharp(datos, { failOn: 'none' }).rotate();
  const { width, height } = await img.clone().toBuffer({ resolveWithObject: true }).then((r) => r.info);
  const { dominant } = await img.clone().stats();

  let anchos = ANCHOS.filter((w) => w < width);
  if (width <= ANCHOS.at(-1)) anchos.push(width); else anchos.push(ANCHOS.at(-1));
  anchos = [...new Set(anchos)].sort((a, b) => a - b);

  for (const w of anchos) {
    for (const [ext, opciones] of [['avif', { quality: 62, effort: 4 }], ['webp', { quality: 85 }]]) {
      const nombre = `${base}-${w}.${ext}`;
      const enCache = path.join(CACHE, nombre);
      if (!(await existe(enCache))) {
        await img.clone().resize({ width: w, withoutEnlargement: true })[ext](opciones).toFile(enCache);
        console.log(`  creada ${nombre}`);
      }
      await cp(enCache, path.join(SALIDA, 'fotos', nombre));
    }
  }
  manifiesto[rel] = {
    base: `fotos/${base}`,
    anchos,
    ancho: width,
    alto: height,
    color: `rgb(${dominant.r},${dominant.g},${dominant.b})`,
  };
}

await writeFile(path.join(SALIDA, 'fotos', 'manifest.json'), JSON.stringify(manifiesto));
console.log(`Listo: ${Object.keys(manifiesto).length} fotos${errores ? `, ${errores} con aviso` : ''}.`);
