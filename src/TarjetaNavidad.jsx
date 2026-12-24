import React, { useEffect, useRef, useState } from "react";
import { Send, Download, Search, Check, MessageCircle } from "lucide-react";
import PageHeader from "./PageHeader.jsx";

const IMAGEN = "/navidad/tarjeta.jpg";
// Recuadro dorado de la tarjeta, en pixeles de la imagen original (1122 x 1402).
const CAJA = { cx: 740, cy: 1049, ancho: 480 };
const MENSAJE_BASE = "¡Hola {nombre}! 🎄 Con mucho cariño te comparto este detalle. Deseo que tú y tu familia pasen una feliz Navidad y que el próximo año esté lleno de salud y bienestar. ¡Un abrazo!";
const CLAVE_MENSAJE = "navidad_mensaje";
const CLAVE_ENVIADAS = `navidad_enviadas_${new Date().getFullYear()}`;

const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

const fuente = (px) => `italic 600 ${px}px Fraunces, Georgia, serif`;

// Ajusta el nombre al recuadro: una línea grande o, si es largo, dos líneas.
function dibujarNombre(ctx, nombre) {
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

const campo = { width: "100%", padding: "11px 13px", border: "1px solid var(--line)", borderRadius: 10, fontSize: 16, background: "#FFFFFF", color: "var(--ink)" };
const boton = { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", padding: "12px 14px", borderRadius: 10, fontSize: 14, fontWeight: 700, border: "1px solid var(--line)", background: "#FFFFFF", color: "var(--ink)", textDecoration: "none", cursor: "pointer" };
const etiqueta = { display: "block", fontSize: 12, fontWeight: 600, color: "var(--muted)", margin: "12px 0 4px" };

export default function TarjetaNavidad({ clients = [] }) {
  const lienzo = useRef(null);
  const arriba = useRef(null);
  const [base, setBase] = useState(null);
  const [cliente, setCliente] = useState(null);
  const [nombre, setNombre] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [plantilla, setPlantilla] = useState(() => leer(CLAVE_MENSAJE, MENSAJE_BASE));
  const [enviadas, setEnviadas] = useState(() => leer(CLAVE_ENVIADAS, []));
  const [archivo, setArchivo] = useState(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    const img = new Image();
    const fontLista = document.fonts?.load(fuente(64)).catch(() => {}) || Promise.resolve();
    img.onload = () => fontLista.then(() => setBase(img));
    img.onerror = () => setAviso("No se pudo cargar la tarjeta. Revisa tu conexión.");
    img.src = IMAGEN;
  }, []);

  // La imagen se genera antes de tocar "Enviar": iPad y iPhone solo permiten compartir al instante.
  useEffect(() => {
    const c = lienzo.current;
    if (!c || !base) return;
    c.width = base.naturalWidth;
    c.height = base.naturalHeight;
    const ctx = c.getContext("2d");
    ctx.drawImage(base, 0, 0);
    dibujarNombre(ctx, nombre);
    setArchivo(null);
    let vigente = true;
    c.toBlob((blob) => {
      if (!vigente || !blob) return;
      const limpio = nombre.trim().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ") || "cliente";
      setArchivo(new File([blob], `Felices fiestas ${limpio}.jpg`, { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
    return () => { vigente = false; };
  }, [base, nombre]);

  const primerNombre = (cliente?.nombre || nombre).trim().split(/\s+/)[0] || "";
  const mensaje = plantilla.replaceAll("{nombre}", primerNombre).replace("¡Hola !", "¡Hola!");
  const digitos = String(cliente?.telefono || "").replace(/\D/g, "");
  const tel = digitos.length === 10 ? `52${digitos}` : digitos;

  function elegir(c) {
    setCliente(c);
    setNombre(c.nombre || "");
    setAviso("");
    arriba.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function marcarEnviada() {
    if (!cliente) return;
    setEnviadas((prev) => {
      const next = prev.includes(cliente.id) ? prev : [...prev, cliente.id];
      guardar(CLAVE_ENVIADAS, next);
      return next;
    });
  }

  function descargar() {
    if (!archivo) return;
    const url = URL.createObjectURL(archivo);
    const a = document.createElement("a");
    a.href = url;
    a.download = archivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  async function enviar() {
    if (!archivo) return;
    setAviso("");
    // Copia de respaldo del mensaje: a veces WhatsApp no toma el texto junto con la imagen.
    navigator.clipboard?.writeText(mensaje).catch(() => {});
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], text: mensaje });
        marcarEnviada();
        setAviso("Si el mensaje no apareció, mantén presionado el campo de texto en WhatsApp y toca Pegar.");
      } catch (e) {
        if (e?.name !== "AbortError") setAviso("No se pudo abrir el menú de compartir. Usa \"Descargar\" y adjúntala en WhatsApp.");
      }
      return;
    }
    descargar();
    setAviso("Se descargó la tarjeta. Toca \"Abrir chat\" y adjúntala.");
  }

  const q = busqueda.trim().toLowerCase();
  const lista = clients
    .filter((c) => !q || (c.nombre || "").toLowerCase().includes(q))
    .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""));

  return (
    <div ref={arriba}>
      <PageHeader eyebrow="Felicitaciones" title="Tarjeta navideña" subtitle={`${clients.filter((c) => enviadas.includes(c.id)).length} de ${clients.length} clientes felicitados`} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 280px", maxWidth: 420 }}>
          <canvas ref={lienzo} style={{ width: "100%", height: "auto", borderRadius: 14, boxShadow: "var(--shadow)", display: "block" }} />
        </div>
        <div style={{ flex: "1 1 280px", minWidth: 0 }}>
          <label style={{ ...etiqueta, marginTop: 0 }}>Nombre en la tarjeta</label>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Elige un cliente o escribe un nombre" style={campo} />
          <label style={etiqueta}>Mensaje de WhatsApp ({"{nombre}"} se cambia solo)</label>
          <textarea value={plantilla} rows={5} onChange={(e) => { setPlantilla(e.target.value); guardar(CLAVE_MENSAJE, e.target.value); }} style={{ ...campo, resize: "vertical" }} />
          <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
            <button type="button" onClick={enviar} disabled={!archivo || !nombre.trim()} style={{ ...boton, background: "var(--ink)", color: "var(--cream)", opacity: !archivo || !nombre.trim() ? 0.5 : 1 }}>
              <Send size={16} /> Enviar tarjeta
            </button>
            {tel && (
              <a href={`https://wa.me/${tel}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noreferrer" style={boton}>
                <MessageCircle size={16} /> Abrir chat con {primerNombre}
              </a>
            )}
            <button type="button" onClick={descargar} disabled={!archivo || !nombre.trim()} style={{ ...boton, opacity: !archivo || !nombre.trim() ? 0.5 : 1 }}>
              <Download size={16} /> Descargar imagen
            </button>
          </div>
          {aviso && <p style={{ fontSize: 13, color: "var(--muted)", marginTop: 10 }}>{aviso}</p>}
        </div>
      </div>

      <div style={{ marginTop: 22 }}>
        <div style={{ position: "relative", marginBottom: 8 }}>
          <Search size={16} color="var(--stone)" style={{ position: "absolute", left: 12, top: 14 }} />
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar cliente" style={{ ...campo, paddingLeft: 36 }} />
        </div>
        {lista.map((c) => (
          <button key={c.id} type="button" onClick={() => elegir(c)} style={{ ...boton, justifyContent: "space-between", marginBottom: 6, fontWeight: 600, borderColor: cliente?.id === c.id ? "var(--ink)" : "var(--line)" }}>
            <span style={{ textAlign: "left" }}>{c.nombre}</span>
            {enviadas.includes(c.id) && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "#2E7D4F" }}><Check size={14} /> Enviada</span>}
          </button>
        ))}
        {lista.length === 0 && <p style={{ fontSize: 13, color: "var(--stone)" }}>No hay clientes que coincidan.</p>}
      </div>
    </div>
  );
}
