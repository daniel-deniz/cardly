/**
 * Genera public/og.png, la imagen que se ve al compartir el enlace.
 *
 *   node scripts/generar-og.mjs
 *
 * Se guarda como archivo estático en vez de componerla en cada petición: no
 * cambia nunca, y así ni cuesta tiempo de servidor ni depende de que la
 * generación funcione el día que alguien comparte el enlace.
 *
 * 1200x630 es la proporción que esperan LinkedIn, X y Slack.
 */
import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";

const ANCHO = 1200;
const ALTO = 630;
const NARANJA = "#ea6a1f";

const mascota = await sharp(await readFile("public/cardly.jpg"))
  .resize(260, 260, { fit: "cover" })
  .composite([
    {
      // Recorte circular: una máscara blanca sobre negro con destination-in.
      input: Buffer.from(
        `<svg width="260" height="260"><circle cx="130" cy="130" r="130" fill="#fff"/></svg>`
      ),
      blend: "dest-in",
    },
  ])
  .png()
  .toBuffer();

const fondo = `
<svg width="${ANCHO}" height="${ALTO}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fffaf5"/>
      <stop offset="100%" stop-color="#ffe9d6"/>
    </linearGradient>
  </defs>
  <rect width="${ANCHO}" height="${ALTO}" fill="url(#g)"/>
  <rect x="0" y="${ALTO - 12}" width="${ANCHO}" height="12" fill="${NARANJA}"/>

  <text x="420" y="250" font-family="Helvetica, Arial, sans-serif" font-size="88" font-weight="700" fill="#1a1a1a">Cardly</text>
  <text x="420" y="318" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#4a4a4a">Convierte una idea suelta en una tarjeta</text>
  <text x="420" y="364" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#4a4a4a">lista para el kanban.</text>

  <text x="420" y="446" font-family="Helvetica, Arial, sans-serif" font-size="25" fill="${NARANJA}" font-weight="600">Título · Descripción · Requisitos · Validación</text>
</svg>`;

const png = await sharp(Buffer.from(fondo))
  .composite([{ input: mascota, left: 110, top: 185 }])
  .png({ compressionLevel: 9 })
  .toBuffer();

await writeFile("public/og.png", png);

const { size } = await sharp(png).metadata().then(async (m) => ({ ...m, size: png.length }));
console.log(`public/og.png — ${ANCHO}x${ALTO}, ${Math.round(size / 1024)} KB`);
