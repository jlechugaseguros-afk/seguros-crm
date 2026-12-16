import React, { useState } from "react";
import { createPortal } from "react-dom";
import { InsurerMark, insurerKey, insurerLogo } from "./insurerLogos.jsx";
import { prepararLogo } from "./catalogo.js";

// Compañías y ramos agregados a mano en Condiciones generales.
// Ventana para capturar nombre, ramo y (opcional) logo. El guardado vive en catalogo.js.

const limpiar = (s) => String(s || "").trim().replace(/\s+/g, " ");
const clave = (s) => limpiar(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Une la lista base con los nombres extra sin repetir; "Otra"/"Otro" queda al final.
export function unirLista(base, extras, comodin) {
  const vistos = new Set([clave(comodin)]);
  const lista = [];
  [...base, ...[...extras].sort((a, b) => String(a).localeCompare(String(b), "es"))].forEach((v) => {
    const k = clave(v);
    if (!k || vistos.has(k)) return;
    vistos.add(k);
    lista.push(limpiar(v));
  });
  return [...lista, comodin];
}

// Si ya existe (aunque cambien mayúsculas o acentos) devuelve el nombre como está en la lista.
const existente = (lista, valor) => lista.find((x) => clave(x) === clave(valor)) || limpiar(valor);

export default function NuevaCompaniaModal({ aseguradoras, ramos, ramoInicial, estiloCampo, onGuardar, onCerrar }) {
  const opcionesRamo = ramos.filter((r) => r !== "Otro");
  const [nombre, setNombre] = useState("");
  const [ramo, setRamo] = useState(opcionesRamo.includes(ramoInicial) ? ramoInicial : opcionesRamo[0]);
  const [ramoNuevo, setRamoNuevo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [logo, setLogo] = useState(null);

  const escrito = existente(aseguradoras, nombre);
  const fijo = Boolean(insurerKey(escrito)); // las compañías de fábrica ya traen su logo
  const actual = escrito ? insurerLogo(escrito) : null;

  async function elegirLogo(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setLogo(await prepararLogo(file));
    } catch (err) {
      setError(err.message);
    }
  }

  const ramoFinal = ramo === "Otro" ? limpiar(ramoNuevo) : ramo;
  const listo = limpiar(nombre) && clave(nombre) !== "otra" && ramoFinal && clave(ramoFinal) !== "otro";

  async function enviar(e) {
    e.preventDefault();
    if (!listo || guardando) return;
    setGuardando(true);
    setError("");
    try {
      const nuevo = { aseguradora: existente(aseguradoras, nombre), ramo: existente(ramos, ramoFinal) };
      await onGuardar({ ...nuevo, logo: fijo ? null : logo });
    } catch (err) {
      setError(`No se pudo guardar: ${err.message}`);
      setGuardando(false);
    }
  }

  const etiqueta = { display: "block", fontSize: 12, color: "var(--muted)", marginBottom: 4, fontWeight: 500 };

  return createPortal(
    <div
      className="fade-in"
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
      style={{ position: "fixed", inset: 0, background: "rgba(27,42,65,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 60, padding: 20 }}
    >
      <form
        onSubmit={enviar}
        onKeyDown={(e) => { if (e.key === "Escape") onCerrar(); }}
        role="dialog" aria-modal="true" aria-label="Nueva compañía"
        className="dialog-in"
        style={{ background: "#FFFFFF", color: "var(--ink)", borderRadius: 16, padding: 22, maxWidth: 360, width: "100%", maxHeight: "90vh", overflowY: "auto" }}
      >
        <h3 className="serif" style={{ fontSize: 16, margin: "0 0 4px" }}>Nueva compañía</h3>
        <p style={{ fontSize: 12, color: "var(--stone)", margin: "0 0 14px" }}>Se agregará a las listas para todos los agentes.</p>

        <label style={etiqueta} htmlFor="nueva-compania">Nombre de la compañía</label>
        <input id="nueva-compania" autoFocus maxLength={60} value={nombre} onChange={(e) => setNombre(e.target.value)} style={{ ...estiloCampo, marginBottom: 12 }} />

        <label style={etiqueta} htmlFor="nuevo-ramo">Ramo</label>
        <select id="nuevo-ramo" value={ramo} onChange={(e) => setRamo(e.target.value)} style={{ ...estiloCampo, marginBottom: 12 }}>
          {opcionesRamo.map((r) => <option key={r} value={r}>{r}</option>)}
          <option value="Otro">Otro (escribir)</option>
        </select>
        {ramo === "Otro" && (
          <input aria-label="Nombre del ramo" placeholder="Nombre del ramo" maxLength={60} value={ramoNuevo} onChange={(e) => setRamoNuevo(e.target.value)} style={{ ...estiloCampo, marginBottom: 12 }} />
        )}

        <span style={etiqueta}>Logo (opcional)</span>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          {logo && !fijo ? (
            <img src={logo.src} alt="Vista previa del logo" style={{ width: 72, height: 44, objectFit: "contain", border: "1px solid var(--line)", borderRadius: 8, flexShrink: 0 }} />
          ) : actual ? (
            <InsurerMark name={escrito} w={72} h={44} radius={8} />
          ) : null}
          {fijo ? (
            <span style={{ fontSize: 12, color: "var(--stone)" }}>Esta compañía ya tiene logo.</span>
          ) : (
            <label style={{ flex: 1, border: "1px dashed var(--line)", borderRadius: 10, padding: "10px 12px", fontSize: 13, textAlign: "center", cursor: "pointer" }}>
              {logo || actual ? "Cambiar imagen…" : "Cargar imagen…"}
              <input type="file" accept="image/png,image/jpeg,image/webp" style={{ display: "none" }} onChange={elegirLogo} />
            </label>
          )}
        </div>

        {error && <p style={{ fontSize: 12, color: "#B23A2E", margin: "0 0 10px" }}>{error}</p>}

        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          <button type="button" onClick={onCerrar} style={{ flex: 1, background: "#FFFFFF", border: "1px solid var(--line)", borderRadius: 10, padding: "10px 12px", fontSize: 13, fontWeight: 600, color: "var(--ink)" }}>Cancelar</button>
          <button type="submit" disabled={!listo || guardando} style={{ flex: 1, background: listo && !guardando ? "var(--ink)" : "var(--line)", border: "none", borderRadius: 10, padding: "10px 12px", fontSize: 13, fontWeight: 600, color: "var(--cream)" }}>
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
