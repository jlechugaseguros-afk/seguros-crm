export const fuente = (px) => `italic 600 ${px}px Fraunces, Georgia, serif`;

// Ajusta el nombre al recuadro: una línea grande o, si es largo, dos líneas.
// estilo opcional: letra, tamaño de una línea (grande y mínimo) y de dos líneas.
export function dibujarNombre(ctx, nombre, CAJA, { letra = fuente, max = 64, min = 42, doble = 48 } = {}) {
  const texto = nombre.trim().replace(/\s+/g, " ");
  if (!texto) return;
  ctx.fillStyle = "#0B2040";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const mide = (t, px) => { ctx.font = letra(px); return ctx.measureText(t).width; };
  let px = max;
  while (px > min && mide(texto, px) > CAJA.ancho) px -= 2;
  let lineas = [texto];
  const palabras = texto.split(" ");
  if (mide(texto, px) > CAJA.ancho && palabras.length > 1) {
    let mejor = null;
    for (let i = 1; i < palabras.length; i++) {
      const par = [palabras.slice(0, i).join(" "), palabras.slice(i).join(" ")];
      const largo = Math.max(mide(par[0], doble), mide(par[1], doble));
      if (!mejor || largo < mejor.largo) mejor = { par, largo };
    }
    lineas = mejor.par;
    px = doble;
  }
  while (px > 18 && lineas.some((l) => mide(l, px) > CAJA.ancho)) px -= 2;
  ctx.font = letra(px);
  const alto = px * 1.12;
  lineas.forEach((l, i) => ctx.fillText(l, CAJA.cx, CAJA.cy + (i - (lineas.length - 1) / 2) * alto));
}
