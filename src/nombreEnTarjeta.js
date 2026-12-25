export const fuente = (px) => `italic 600 ${px}px Fraunces, Georgia, serif`;

// Ajusta el nombre al recuadro: una línea grande o, si es largo, dos líneas.
export function dibujarNombre(ctx, nombre, CAJA) {
  const texto = nombre.trim().replace(/\s+/g, " ");
  if (!texto) return;
  ctx.fillStyle = "#0B2040";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const mide = (t, px) => { ctx.font = fuente(px); return ctx.measureText(t).width; };
  let px = 64;
  while (px > 42 && mide(texto, px) > CAJA.ancho) px -= 2;
  let lineas = [texto];
  const palabras = texto.split(" ");
  if (mide(texto, px) > CAJA.ancho && palabras.length > 1) {
    let mejor = null;
    for (let i = 1; i < palabras.length; i++) {
      const par = [palabras.slice(0, i).join(" "), palabras.slice(i).join(" ")];
      const largo = Math.max(mide(par[0], 48), mide(par[1], 48));
      if (!mejor || largo < mejor.largo) mejor = { par, largo };
    }
    lineas = mejor.par;
    px = 48;
  }
  while (px > 18 && lineas.some((l) => mide(l, px) > CAJA.ancho)) px -= 2;
  ctx.font = fuente(px);
  const alto = px * 1.12;
  lineas.forEach((l, i) => ctx.fillText(l, CAJA.cx, CAJA.cy + (i - (lineas.length - 1) / 2) * alto));
}
