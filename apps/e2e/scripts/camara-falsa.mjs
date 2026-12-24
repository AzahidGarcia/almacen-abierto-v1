// Genera un video "de cámara" (formato Y4M) que muestra un código de barras
// Code 128. Chromium lo usa como si fuera la cámara del celular
// (--use-file-for-fake-video-capture), así se prueba la lectura con cámara sin
// cámara real. Usa el mismo codificador que las etiquetas del servidor.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const VIDEO = path.resolve(here, '../.camara/codigo.y4m');
export const CODIGO = 'A-01';

export async function generarVideo(texto = CODIGO) {
  const { code128Modules } = await import(path.resolve(here, '../../server/dist/labels/code128.js'));
  const W = 640, H = 480, escala = 5;
  const modulos = code128Modules(texto);
  const ancho = modulos.reduce((a, b) => a + b, 0) * escala;
  const y = Buffer.alloc(W * H, 235); // fondo blanco (luma)
  let x = Math.floor((W - ancho) / 2);
  modulos.forEach((m, i) => {
    if (i % 2 === 0) for (let dx = 0; dx < m * escala; dx++) for (let fila = 140; fila < 340; fila++) y[fila * W + x + dx] = 16;
    x += m * escala;
  });
  const color = Buffer.alloc((W / 2) * (H / 2), 128); // sin color
  const cuadro = Buffer.concat([Buffer.from('FRAME\n'), y, color, color]);
  mkdirSync(path.dirname(VIDEO), { recursive: true });
  writeFileSync(VIDEO, Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`), cuadro, cuadro, cuadro]));
}
