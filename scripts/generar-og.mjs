/**
 * Genera public/og.png (la imagen al compartir el enlace) y
 * src/app/apple-icon.png (el icono en la pantalla de inicio de iOS).
 *
 *   node scripts/generar-og.mjs
 *
 * Se guardan como ficheros estáticos en vez de componerlos en cada petición:
 * no cambian nunca, así que ni cuestan tiempo de servidor ni dependen de que
 * la generación funcione el día que alguien comparte el enlace.
 *
 * 1200x630 es la proporción que esperan LinkedIn, X y Slack.
 * 180x180 es lo que pide apple-touch-icon.
 */
import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const ANCHO = 1200;
const ALTO = 630;
const NARANJA = "#e95420";
const BERENJENA = "#2c001e";

/** La marca, con los terminales cortados en diagonal. Igual que CardlyLogo. */
const marca = (color) =>
  `<path d="M 51.07 19.14 A 23 23 0 1 0 41.35 53.01 L 46.09 41.51 A 17 17 0 1 1 38.91 16.47 Z"
     fill="${color}" stroke="${color}" stroke-width="5" stroke-linejoin="round"/>`;

const portada = `
<svg width="${ANCHO}" height="${ALTO}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffaf7"/>
      <stop offset="100%" stop-color="#fbe4db"/>
    </linearGradient>
  </defs>
  <rect width="${ANCHO}" height="${ALTO}" fill="url(#g)"/>
  <rect x="0" y="${ALTO - 12}" width="${ANCHO}" height="12" fill="${NARANJA}"/>

  <g transform="translate(110, 200) scale(4.0625)">${marca(NARANJA)}</g>

  <text x="420" y="250" font-family="Ubuntu, Helvetica, Arial, sans-serif" font-size="88" font-weight="700" fill="#111111">Cardly</text>
  <text x="420" y="318" font-family="Ubuntu, Helvetica, Arial, sans-serif" font-size="34" fill="#4a4a4a">Convierte una idea o un bug en una</text>
  <text x="420" y="364" font-family="Ubuntu, Helvetica, Arial, sans-serif" font-size="34" fill="#4a4a4a">tarjeta lista para trabajar.</text>

  <text x="420" y="446" font-family="Ubuntu, Helvetica, Arial, sans-serif" font-size="25" fill="#9e3916" font-weight="600">Título · Descripción · Requisitos · Validación</text>
</svg>`;

const png = await sharp(Buffer.from(portada)).png({ compressionLevel: 9 }).toBuffer();
await writeFile("public/og.png", png);
console.log(`public/og.png — ${ANCHO}x${ALTO}, ${Math.round(png.length / 1024)} KB`);

/* iOS ignora la transparencia y pone fondo negro, así que el icono lleva el
   suyo propio. Berenjena en vez de naranja: la marca necesita contraste y
   sobre naranja no lo tendría. Las esquinas las redondea el propio iOS. */
const icono = `
<svg width="180" height="180" xmlns="http://www.w3.org/2000/svg">
  <rect width="180" height="180" fill="${BERENJENA}"/>
  <g transform="translate(34, 34) scale(1.75)">${marca(NARANJA)}</g>
</svg>`;
const ipng = await sharp(Buffer.from(icono)).png({ compressionLevel: 9 }).toBuffer();
await writeFile("src/app/apple-icon.png", ipng);
console.log(`src/app/apple-icon.png — 180x180, ${Math.round(ipng.length / 1024)} KB`);
