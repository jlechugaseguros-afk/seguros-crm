import React, { useState } from 'react'
import { Heart, Stethoscope, Car, ChevronDown, AlertTriangle } from 'lucide-react'

// Guía rápida de los 3 productos del Espacio SNTE. Los accesos son los mismos del Multicotizador del CRM.
const PRODUCTOS = [
  {
    id: 'vida', nombre: 'Vida', Icono: Heart,
    aseguradoras: [{ n: 'GNP Vida Más', url: 'https://portalintermediarios.gnp.com.mx/sesion' }],
    documentos: ['Identificación oficial vigente', 'CURP y RFC', 'Comprobante de domicilio', 'Datos de los beneficiarios'],
    preguntas: ['¿Quién depende de tu ingreso hoy?', '¿Qué pasaría con tu familia si faltaras mañana?', '¿Cuánto tiempo podrían mantener su nivel de vida?'],
  },
  {
    id: 'salud', nombre: 'Salud', Icono: Stethoscope,
    aseguradoras: [{ n: 'QSalud Qualitas', url: 'https://oplsalud.qualitas.com.mx/opl/login?subRamo=salud&instancia=SEP' }],
    documentos: ['Identificación oficial vigente', 'Datos de cada asegurado (nombre, fecha de nacimiento)', 'Comprobante de domicilio', 'Cuestionario médico'],
    preguntas: ['¿Cuentas con un seguro médico hoy?', '¿Qué hospitales usarías si tuvieras un imprevisto?', '¿Cómo cubrirías una cirugía mayor?'],
  },
  {
    id: 'autos', nombre: 'Autos', Icono: Car,
    aseguradoras: [{ n: 'Cotiza con Dora', url: 'https://mcbrokers.dora.com.mx/brokers/inicio' }],
    documentos: ['Tarjeta de circulación o factura', 'Identificación oficial vigente', 'Comprobante de domicilio', 'Licencia de conducir'],
    preguntas: ['¿Cuándo vence tu póliza actual?', '¿Qué cobertura tienes hoy?', '¿Quién maneja el auto habitualmente?'],
  },
]

function Producto({ p, abierto, onAlternar, onCotizar }) {
  const Icono = p.Icono
  return (
    <div className="snte-card snte-acordeon" style={{ marginTop: 10 }}>
      <button type="button" onClick={onAlternar} aria-expanded={abierto}>
        <span style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--snte-soft)', color: 'var(--snte-dark)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
          <Icono size={20} />
        </span>
        <span style={{ flex: 1 }}><b style={{ fontSize: 16 }}>{p.nombre}</b></span>
        <ChevronDown size={18} style={{ transform: abierto ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </button>
      {abierto && (
        <div style={{ marginTop: 12 }}>
          <div className="snte-label">Cotizar</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {p.aseguradoras.map((a) => a.url
              ? <button key={a.n} type="button" className="snte-btn chico" onClick={() => onCotizar(a)}>{a.n}</button>
              : <span key={a.n} className="snte-pill gris" style={{ padding: '7px 10px' }}>{a.n} · próximamente</span>)}
          </div>
          <div className="snte-label" style={{ marginTop: 14 }}>Documentos que normalmente se piden</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
            {p.documentos.map((d) => <li key={d}>{d}</li>)}
          </ul>
          <div className="snte-label" style={{ marginTop: 14 }}>Preguntas para la cita</div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.7 }}>
            {p.preguntas.map((d) => <li key={d}>{d}</li>)}
          </ul>
          <p className="snte-sub" style={{ fontSize: 12, marginTop: 12 }}>
            Los requisitos finales los define cada aseguradora. Los formatos y la publicidad están en Más → Material.
          </p>
        </div>
      )}
    </div>
  )
}

// Aviso obligatorio antes de abrir el cotizador.
function AvisoCotizar({ aseguradora, onCerrar }) {
  const continuar = () => {
    window.open(aseguradora.url, '_blank', 'noopener,noreferrer')
    onCerrar()
  }
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="snte-aviso-titulo" onClick={onCerrar}
      style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(10,20,40,.55)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <div className="snte-card snte-fade" onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 420, width: '100%', background: '#fff', padding: 22, borderRadius: 18, boxShadow: '0 20px 50px rgba(0,0,0,.3)', textAlign: 'center' }}>
        <span style={{ width: 52, height: 52, borderRadius: 16, background: '#FFF4D6', color: '#B7791F', display: 'inline-grid', placeItems: 'center' }}>
          <AlertTriangle size={26} />
        </span>
        <h2 id="snte-aviso-titulo" style={{ fontSize: 18, margin: '12px 0 8px' }}>Antes de cotizar</h2>
        <p style={{ fontSize: 14, lineHeight: 1.6, margin: 0 }}>
          No olvides recabar toda la documentación incluyendo la <b>CARTA DE CONSENTIMIENTO SEP</b> la cual debe estar
          firmada en <b>tinta azul</b> y adjunta con la <b>fotografía del docente</b>.
        </p>
        <div style={{ display: 'flex', gap: 8, marginTop: 18 }}>
          <button type="button" className="snte-btn sec" style={{ flex: 1 }} onClick={onCerrar}>Cancelar</button>
          <button type="button" className="snte-btn" style={{ flex: 1 }} onClick={continuar} autoFocus>Entendido, cotizar</button>
        </div>
      </div>
    </div>
  )
}

export default function SnteProductos({ inicial = 'vida' }) {
  const [abierto, setAbierto] = useState(inicial)
  const [aviso, setAviso] = useState(null)
  return (
    <div>
      <span className="snte-etiqueta">Guía rápida</span>
      <h1 className="snte-h1">Mis 3 productos</h1>
      <p className="snte-sub">Todo lo necesario para cotizar y cerrar, sin ruido.</p>
      {PRODUCTOS.map((p) => (
        <Producto key={p.id} p={p} abierto={abierto === p.id} onAlternar={() => setAbierto((a) => (a === p.id ? '' : p.id))} onCotizar={setAviso} />
      ))}
      {aviso && <AvisoCotizar aseguradora={aviso} onCerrar={() => setAviso(null)} />}
    </div>
  )
}
