import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "./supabaseClient.js";
import { esCuentaDemo } from "./demo.js";
import { claveNombre, insurerLogo, registrarLogos } from "./insurerLogos.jsx";

// Compañías, ramos y logos agregados a mano. Se comparten entre agentes y
// todas las pantallas que usan useCatalogo() se actualizan al guardar.

let entradas = [];
let cargado = false;
const oyentes = new Set();
const publicar = (nuevas) => { entradas = nuevas; oyentes.forEach((f) => f()); };
const suscribir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

export async function cargarLogos(cliente = supabase) {
  const { data, error } = await cliente.from("logos_aseguradoras").select("clave, src, w, h");
  if (error) { console.error("No se pudieron cargar los logos:", error); return false; }
  registrarLogos(data || []);
  return true;
}

async function cargarCatalogo() {
  if (cargado) return;
  cargado = true;
  const [{ data, error }, logosOk] = await Promise.all([
    supabase.from("catalogo_condiciones").select("aseguradora, ramo"),
    cargarLogos(),
  ]);
  if (error) console.error("No se pudo cargar el catálogo de compañías:", error);
  else publicar([...data, ...entradas]);
  if (error || !logosOk) cargado = false; // se reintenta al volver a entrar
}

export function useCatalogo() {
  const lista = useSyncExternalStore(suscribir, () => entradas);
  useEffect(() => { cargarCatalogo(); }, []);
  return lista;
}

export async function guardarCompania({ aseguradora, ramo, logo }) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Sin sesión activa.");
  const demo = esCuentaDemo(user); // en la demo solo se muestra en pantalla, no se guarda
  if (!demo) {
    const { error } = await supabase.from("catalogo_condiciones").insert({ aseguradora, ramo, creado_por: user.id });
    if (error && error.code !== "23505") throw error; // 23505: ya estaba registrado
  }
  publicar([...entradas, { aseguradora, ramo }]);
  if (!logo) return;
  const fila = { clave: claveNombre(aseguradora), ...logo };
  if (!demo) {
    const { error } = await supabase.from("logos_aseguradoras").upsert({ ...fila, nombre: aseguradora, creado_por: user.id });
    if (error) {
      throw new Error(insurerLogo(aseguradora)
        ? "Esta compañía ya tiene un logo que subió otro agente; quita la imagen para guardar."
        : error.message);
    }
  }
  registrarLogos([fila]);
}

// Deja la imagen lista como logo: sin márgenes blancos, máximo 240 px y en PNG.
export function prepararLogo(file) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    const fallo = () => reject(new Error("No se pudo leer la imagen. Usa PNG o JPG."));
    lector.onerror = fallo;
    lector.onload = () => {
      const img = new Image();
      img.onerror = fallo;
      img.onload = () => {
        const escala = Math.min(1, 1000 / Math.max(img.width, img.height));
        const base = document.createElement("canvas");
        base.width = Math.max(1, Math.round(img.width * escala));
        base.height = Math.max(1, Math.round(img.height * escala));
        const ctx = base.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, base.width, base.height);
        const px = ctx.getImageData(0, 0, base.width, base.height).data;
        const margen = Math.ceil(Math.max(base.width, base.height) * 0.012);
        let x0 = base.width, y0 = base.height, x1 = -1, y1 = -1;
        for (let y = 0; y < base.height; y++) {
          for (let x = 0; x < base.width; x++) {
            const i = (y * base.width + x) * 4;
            const claro = Math.min(px[i], px[i + 1], px[i + 2]);
            // Se ignora el filo gris que traen algunas imágenes en la orilla.
            const orilla = x < margen || y < margen || x >= base.width - margen || y >= base.height - margen;
            if (px[i + 3] > 20 && claro < (orilla ? 180 : 235)) {
              if (x < x0) x0 = x;
              if (x > x1) x1 = x;
              if (y < y0) y0 = y;
              if (y > y1) y1 = y;
            }
          }
        }
        // Logo blanco o vacío: se usa la imagen completa.
        if (x1 < 0) { x0 = 0; y0 = 0; x1 = base.width - 1; y1 = base.height - 1; }
        const ancho = x1 - x0 + 1, alto = y1 - y0 + 1;
        const f = Math.min(1, 240 / Math.max(ancho, alto));
        const w = Math.max(1, Math.round(ancho * f)), h = Math.max(1, Math.round(alto * f));
        const sal = document.createElement("canvas");
        sal.width = w + 16;
        sal.height = h + 16;
        const c = sal.getContext("2d");
        c.fillStyle = "#FFFFFF";
        c.fillRect(0, 0, sal.width, sal.height);
        c.drawImage(base, x0, y0, ancho, alto, 8, 8, w, h);
        const src = sal.toDataURL("image/png");
        if (src.length > 200000) reject(new Error("La imagen es demasiado pesada. Usa un logo más sencillo."));
        else resolve({ src, w: sal.width, h: sal.height });
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(file);
  });
}
