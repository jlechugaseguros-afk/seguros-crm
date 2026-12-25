import React, { useEffect, useRef, useState } from "react";
import { Cake, Download, Send } from "lucide-react";
import "@fontsource/dancing-script/latin-700.css";
import { dibujarNombre } from "./nombreEnTarjeta.js";

const letra = (px) => `700 ${px}px "Dancing Script", cursive`;
const IMAGEN = "/cumple/tarjeta.jpg";
// Listón blanco de la tarjeta, en pixeles de la imagen original (1122 x 1402).
const CAJA = { cx: 748, cy: 688, ancho: 520 };
const ESTILO = { letra, max: 96, min: 66, doble: 66 };

const boton = { display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "8px 12px", borderRadius: 6, fontSize: 13, fontWeight: 600, border: "1px solid var(--line)", background: "#FFFFFF", color: "var(--ink)", cursor: "pointer" };

function Vista({ client, mensaje }) {
  const lienzo = useRef(null);
  const [base, setBase] = useState(null);
  const [nombre, setNombre] = useState(client.nombre || "");
  const [archivo, setArchivo] = useState(null);
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    const img = new Image();
    const fontLista = document.fonts?.load(letra(96)).catch(() => {}) || Promise.resolve();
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
    dibujarNombre(ctx, nombre, CAJA, ESTILO);
    setArchivo(null);
    let vigente = true;
    c.toBlob((blob) => {
      if (!vigente || !blob) return;
      const limpio = nombre.trim().replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ") || "cliente";
      setArchivo(new File([blob], `Feliz cumpleaños ${limpio}.jpg`, { type: "image/jpeg" }));
    }, "image/jpeg", 0.92);
    return () => { vigente = false; };
  }, [base, nombre]);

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
        setAviso("Si el mensaje no apareció, mantén presionado el campo de texto en WhatsApp y toca Pegar.");
      } catch (e) {
        if (e?.name !== "AbortError") setAviso("No se pudo abrir el menú de compartir. Usa \"Descargar\" y adjúntala en WhatsApp.");
      }
      return;
    }
    descargar();
    setAviso("Se descargó la tarjeta. Adjúntala en el chat de WhatsApp.");
  }

  return (
    <div style={{ marginTop: 8, maxWidth: 340 }}>
      <canvas ref={lienzo} style={{ width: "100%", height: "auto", borderRadius: 12, boxShadow: "var(--shadow)", display: "block" }} />
      <input value={nombre} onChange={(e) => setNombre(e.target.value)} aria-label="Nombre en la tarjeta" style={{ width: "100%", marginTop: 8, padding: "9px 12px", border: "1px solid var(--line)", borderRadius: 8, fontSize: 16, background: "#FFFFFF", color: "var(--ink)" }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        <button type="button" onClick={enviar} disabled={!archivo} style={{ ...boton, background: "var(--ink)", color: "var(--cream)", opacity: archivo ? 1 : 0.5 }}>
          <Send size={14} /> Enviar tarjeta
        </button>
        <button type="button" onClick={descargar} disabled={!archivo} style={{ ...boton, opacity: archivo ? 1 : 0.5 }}>
          <Download size={14} /> Descargar
        </button>
      </div>
      {aviso && <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 8 }}>{aviso}</p>}
    </div>
  );
}

export default function TarjetaCumple({ client, mensaje }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <div style={{ marginLeft: 16 }}>
      <button type="button" onClick={() => setAbierta((v) => !v)} style={boton}>
        <Cake size={14} /> {abierta ? "Ocultar tarjeta" : "Tarjeta de cumpleaños"}
      </button>
      {abierta && <Vista client={client} mensaje={mensaje} />}
    </div>
  );
}
