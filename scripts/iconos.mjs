// Genera los iconos PNG (móvil y "añadir a pantalla de inicio") a partir de favicon.svg.
// Uso: node scripts/iconos.mjs  (solo hace falta volver a ejecutarlo si cambia el icono)
import { mkdir, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const svg = await readFile('favicon.svg');
await mkdir('iconos', { recursive: true });
for (const t of [180, 192, 512]) {
  await sharp(svg, { density: 72 * (t / 64) }).resize(t, t).png().toFile(`iconos/icono-${t}.png`);
}
// Versión "maskable": fondo a sangre para que Android pueda recortarla en círculo.
const lleno = svg.toString().replace('rx="14"', 'rx="0"').replace('<path', '<g transform="translate(9.6 9.6) scale(.7)"><path').replace('</svg>', '</g></svg>');
await sharp(Buffer.from(lleno), { density: 72 * 8 }).resize(512, 512).png().toFile('iconos/icono-maskable-512.png');
console.log('Iconos creados en iconos/');
