import React, { useState, useEffect } from 'react'
import { supabase } from './supabaseClient.js'
import { JL_LOGO } from './brandAssets.js'
import { DEMO_EMAIL, DEMO_PASSWORD, restablecerDemo } from './demo.js'
import { PerfilContext } from './perfil.js'
import CambiarClave from './CambiarClave.jsx'
import { AceptarTerminos, AvisoModal, VERSION_AVISO, CLAVE_ACEPTACION } from './AvisoPrivacidad.jsx'

export default function AuthGate({ children }) {
  const [session, setSession] = useState(undefined)
  const [mode, setMode] = useState('signin') // signin | signup | reset
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // Liga para compartir (/demo): solo permite entrar a la demo, sin correo, contraseña ni Google
  const soloDemo = window.location.pathname.replace(/\/+$/, '').toLowerCase() === '/demo'

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => listener.subscription.unsubscribe()
  }, [])

  // Perfil del usuario (rol, suspensión, cambio obligatorio de contraseña).
  // undefined = cargando · null = sin perfil (cuenta no dada de alta por el administrador)
  const [perfil, setPerfil] = useState(undefined)
  const userId = session?.user?.id
  const rolMeta = session?.user?.user_metadata?.rol
  useEffect(() => {
    if (!userId || rolMeta === 'cliente') { setPerfil(undefined); return }
    let vigente = true
    setPerfil(undefined)
    supabase.from('perfiles').select('*').eq('user_id', userId).maybeSingle().then(({ data, error }) => {
      if (!vigente) return
      // Si la consulta falla (red), no se bloquea a nadie: solo se niega cuando se confirma que no hay perfil
      if (error) setPerfil({ user_id: userId, rol: 'agente', activo: true, debe_cambiar_clave: false })
      else setPerfil(data || null)
    })
    return () => { vigente = false }
  }, [userId, rolMeta])

  // Aceptación del aviso de privacidad: undefined = revisando · false = falta aceptar · true = ya aceptó
  const [terminos, setTerminos] = useState(undefined)
  const [guardandoTerminos, setGuardandoTerminos] = useState(false)
  const [errorTerminos, setErrorTerminos] = useState('')
  const [verAviso, setVerAviso] = useState(false)
  const correoSesion = (session?.user?.email || '').toLowerCase()
  const perfilListo = !!perfil && perfil.activo !== false
  useEffect(() => {
    if (!userId || !perfilListo || rolMeta === 'cliente') { setTerminos(undefined); return }
    if (correoSesion === DEMO_EMAIL || perfil?.rol === 'demo') { setTerminos(true); return }
    let vigente = true
    window.storage.get(CLAVE_ACEPTACION)
      .then((r) => {
        if (!vigente) return
        let v = null
        try { v = r && r.value ? JSON.parse(r.value) : null } catch { v = null }
        setTerminos(!!v && v.version === VERSION_AVISO)
      })
      // Si no se puede leer (red), no se bloquea el trabajo del agente
      .catch(() => { if (vigente) setTerminos(true) })
    return () => { vigente = false }
  }, [userId, perfilListo, rolMeta, correoSesion]) // eslint-disable-line react-hooks/exhaustive-deps

  async function aceptarTerminos() {
    setGuardandoTerminos(true)
    setErrorTerminos('')
    try {
      await window.storage.set(CLAVE_ACEPTACION, JSON.stringify({ version: VERSION_AVISO, fecha: new Date().toISOString() }))
      setTerminos(true)
    } catch {
      setErrorTerminos('No se pudo guardar tu aceptación. Revisa tu conexión e intenta de nuevo.')
    }
    setGuardandoTerminos(false)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setNotice('')

    if (mode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin,
      })
      if (error) setError(error.message)
      else setNotice('Te enviamos un correo con un enlace para crear una nueva contraseña.')
      return
    }

    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setError(error.message)
    } else {
      const { error } = await supabase.auth.signUp({ email, password })
      if (error) setError(error.message)
      else setNotice('Cuenta creada. Revisa tu correo para confirmarla antes de entrar.')
    }
  }

  // Entra a la cuenta demo (datos ficticios). Si está vacía, la deja lista con datos de ejemplo.
  const [entrandoDemo, setEntrandoDemo] = useState(false)
  async function handleDemo() {
    setError('')
    setNotice('')
    setEntrandoDemo(true)
    const { error } = await supabase.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD })
    if (error) {
      setEntrandoDemo(false)
      setError('La demo no está disponible por ahora. Intenta de nuevo en un momento.')
      return
    }
    try {
      const existe = await window.storage.get('clients')
      if (!existe) await restablecerDemo()
    } catch { /* si falla, la app abre vacía y se puede restablecer desde el menú */ }
    window.location.reload()
  }

  async function handleGoogle() {
    setError('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
  }

  // Los clientes del portal no usan el CRM: se les manda a su portal
  const esCliente = session?.user?.user_metadata?.rol === 'cliente'
  useEffect(() => {
    if (!esCliente || !session) return
    // El portal tiene su propia sesión: se le entrega y se limpia la del CRM en este navegador.
    const hash = `#access_token=${encodeURIComponent(session.access_token)}&refresh_token=${encodeURIComponent(session.refresh_token)}&expires_in=${session.expires_in || 3600}&token_type=bearer&type=magiclink`
    supabase.auth.signOut({ scope: 'local' }).finally(() => window.location.replace('/portal' + hash))
  }, [esCliente]) // eslint-disable-line react-hooks/exhaustive-deps
  if (esCliente) return <div className="min-h-dvh" style={{ background: 'var(--cream)' }} />

  if (session === undefined) {
    return <div className="min-h-dvh" style={{ background: 'var(--cream)' }} />
  }

  if (!session) {
    return (
      <div className="min-h-dvh" style={{
        fontFamily: "'Manrope', system-ui, sans-serif", background: 'var(--cream)',
        display: 'flex', flexDirection: 'column',
      }}>
        <style>{`
          @keyframes ringDraw { to { stroke-dashoffset: 0; } }
          .auth-ring {
            fill: none; stroke: #EFE9D8; stroke-width: 1.1; opacity: .55;
            stroke-dasharray: 600; stroke-dashoffset: 600;
            animation: ringDraw 2.4s ease-out forwards;
          }
          .auth-ring.r2 { animation-delay: .22s; opacity: .38; }
          .auth-ring.r3 { animation-delay: .44s; opacity: .24; }
          .auth-split { display: grid; grid-template-columns: 1fr 1.15fr; flex: 1; min-height: 0; }
          @media (max-width: 720px) {
            .auth-split { grid-template-columns: 1fr; }
            .auth-art { display: none; }
          }
        `}</style>

        {/* Franja superior con el logo, sin corte de color con el fondo */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 20,
          padding: '18px 20px', background: 'var(--cream)',
        }}>
          <img src={JL_LOGO} alt="J L Consultoría Patrimonial" style={{ height: 68, objectFit: 'contain' }} />
        </div>

        <div className="auth-split">
          {/* Panel de arte — oculto en celular */}
          <div className="auth-art" style={{
            background: 'radial-gradient(120% 120% at 20% 15%, var(--ink-2), var(--ink) 60%)',
            position: 'relative', overflow: 'hidden',
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
            padding: 32, color: '#EFE9D8',
          }}>
            <div className="auth-photo" aria-hidden="true" />
            <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
              <circle className="auth-ring" cx="150" cy="180" r="90" />
              <circle className="auth-ring r2" cx="150" cy="180" r="120" />
              <circle className="auth-ring r3" cx="150" cy="180" r="150" />
            </svg>
            <div style={{ position: 'relative', zIndex: 2, fontSize: 15 }}>
              <b style={{ fontWeight: 600 }}>J L Consultoría Patrimonial</b> · J L CRM
            </div>
            <div style={{ position: 'relative', zIndex: 2, maxWidth: 280, fontSize: 14, lineHeight: 1.5, color: '#DCE7E1' }}>
              Tu cartera de clientes, pólizas y comisiones en un solo lugar.
            </div>
          </div>

          {/* Panel del formulario */}
          <div style={{ padding: '44px 46px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <form onSubmit={handleSubmit} style={{ width: '100%', maxWidth: 360, margin: '0 auto' }}>
              <h1 className="serif" style={{ fontSize: 26, fontWeight: 500, marginBottom: 6, color: 'var(--ink)' }}>
                {mode === 'signin' && (soloDemo ? 'Conoce J L CRM' : 'Bienvenido de vuelta')}
                {mode === 'signup' && 'Crear cuenta'}
                {mode === 'reset' && 'Recuperar contraseña'}
              </h1>
              <p style={{ fontSize: 13, color: 'var(--stone)', marginBottom: 24 }}>
                {mode === 'signin' && (soloDemo ? 'Explora la demo con datos de ejemplo. No necesitas cuenta.' : 'Inicia sesión para continuar')}
                {mode === 'signup' && 'Regístrate para empezar'}
                {mode === 'reset' && 'Te enviaremos un enlace a tu correo'}
              </p>
              {error && <p style={{ color: '#B23A2E', fontSize: 13, marginBottom: 12 }}>{error}</p>}
              {notice && <p style={{ color: 'var(--emerald)', fontSize: 13, marginBottom: 12 }}>{notice}</p>}

              {!soloDemo && (<>
              <button
                type="button"
                onClick={handleGoogle}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  background: '#FFFFFF', border: '1px solid var(--line)', borderRadius: 7, padding: 12,
                  fontWeight: 600, marginBottom: 16, color: 'var(--ink)', fontFamily: 'inherit', fontSize: 14,
                }}
              >
                Continuar con Google
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0 16px', fontSize: 12, color: 'var(--stone)' }}>
                <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
                o con correo
                <div style={{ flex: 1, height: 1, background: 'var(--line)' }} />
              </div>

              <input
                type="email" placeholder="Correo electrónico" value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: '100%', padding: 11, marginBottom: 10, border: '1px solid var(--line)', borderRadius: 7,
                  fontFamily: 'inherit', fontSize: 14, background: 'var(--cream)',
                }}
              />

              {mode !== 'reset' && (
                <input
                  type="password" placeholder="Contraseña" value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{
                    width: '100%', padding: 11, marginBottom: 16, border: '1px solid var(--line)', borderRadius: 7,
                    fontFamily: 'inherit', fontSize: 14, background: 'var(--cream)',
                  }}
                />
              )}

              <button type="submit" style={{
                width: '100%', background: 'var(--ink)', color: 'var(--cream)', border: 'none',
                borderRadius: 7, padding: 12, fontWeight: 600, marginBottom: 10, fontFamily: 'inherit', fontSize: 14,
              }}>
                {mode === 'signin' && 'Entrar'}
                {mode === 'signup' && 'Registrarme'}
                {mode === 'reset' && 'Enviar enlace de recuperación'}
              </button>

              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => { setMode('reset'); setError(''); setNotice('') }}
                  style={{ width: '100%', background: 'none', border: 'none', color: '#5B5646', fontSize: 13, marginBottom: 6, fontFamily: 'inherit' }}
                >
                  ¿Olvidaste tu contraseña?
                </button>
              )}
              </>)}

              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={handleDemo}
                  disabled={entrandoDemo}
                  style={{
                    width: '100%', background: 'transparent', border: '1.5px solid var(--gold, #C9A227)', color: 'var(--ink)',
                    borderRadius: 7, padding: 11, fontWeight: 600, margin: '6px 0 10px', fontFamily: 'inherit', fontSize: 14,
                    opacity: entrandoDemo ? 0.6 : 1,
                  }}
                >
                  {entrandoDemo ? 'Preparando la demo…' : 'Probar demo (datos de ejemplo)'}
                </button>
              )}

              {soloDemo ? null : mode === 'signin' ? (
                <p style={{ textAlign: 'center', fontSize: 13, color: '#5B5646' }}>
                  ¿No tienes cuenta? Solicítala a tu administrador.
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => { setMode('signin'); setError(''); setNotice('') }}
                  style={{ width: '100%', background: 'none', border: 'none', color: '#5B5646', fontSize: 13, fontFamily: 'inherit' }}
                >
                  Volver a iniciar sesión
                </button>
              )}
            </form>
          </div>
        </div>

        <p style={{ textAlign: 'center', fontSize: 10, color: '#B0AB9A', padding: '10px 20px' }}>
          © 2026 J L Consultoría Patrimonial ·{' '}
          <button type="button" onClick={() => setVerAviso(true)} style={{ background: 'none', border: 'none', padding: 0, fontSize: 10, color: '#8A8573', textDecoration: 'underline', fontFamily: 'inherit', cursor: 'pointer' }}>
            Aviso de privacidad
          </button>
        </p>
        {verAviso && <AvisoModal onClose={() => setVerAviso(false)} />}
      </div>
    )
  }

  if (perfil === undefined) {
    return <div className="min-h-dvh" style={{ background: 'var(--cream)' }} />
  }

  // Cuenta que no fue dada de alta por el administrador, o que fue suspendida
  if (perfil === null || perfil.activo === false) {
    const suspendida = perfil?.activo === false
    return (
      <div className="min-h-dvh" style={{
        fontFamily: "'Manrope', system-ui, sans-serif", background: 'var(--cream)', display: 'flex',
        flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center',
      }}>
        <img src={JL_LOGO} alt="J L Consultoría Patrimonial" style={{ height: 64, objectFit: 'contain', marginBottom: 18 }} />
        <h1 className="serif" style={{ fontSize: 22, fontWeight: 500, color: 'var(--ink)', marginBottom: 8 }}>
          {suspendida ? 'Tu acceso está suspendido' : 'Tu cuenta aún no está autorizada'}
        </h1>
        <p style={{ fontSize: 13.5, color: 'var(--stone)', maxWidth: 340, lineHeight: 1.5, marginBottom: 20 }}>
          {suspendida
            ? 'Comunícate con tu administrador para reactivarlo.'
            : 'Pide a tu administrador que te dé de alta y te entregue tu contraseña temporal.'}
        </p>
        <button type="button" onClick={() => supabase.auth.signOut()} style={{
          background: 'var(--ink)', color: 'var(--cream)', border: 'none', borderRadius: 7, padding: '11px 22px',
          fontWeight: 600, fontFamily: 'inherit', fontSize: 14,
        }}>
          Cerrar sesión
        </button>
      </div>
    )
  }

  // Mientras se revisa la aceptación del aviso no se muestra el CRM (evita un parpadeo)
  if (!perfil.debe_cambiar_clave && terminos === undefined) {
    return <div className="min-h-dvh" style={{ background: 'var(--cream)' }} />
  }

  // Aviso de privacidad: se pide aceptar la versión vigente (la cuenta demo no lo necesita)
  if (!perfil.debe_cambiar_clave && terminos === false) {
    return (
      <AceptarTerminos
        guardando={guardandoTerminos}
        error={errorTerminos}
        onAceptar={aceptarTerminos}
        onSalir={() => supabase.auth.signOut()}
      />
    )
  }

  // Contraseña temporal: debe crear una personal antes de usar el CRM
  if (perfil.debe_cambiar_clave) {
    return (
      <CambiarClave
        correo={session.user.email}
        onListo={() => setPerfil({ ...perfil, debe_cambiar_clave: false })}
        onSalir={() => supabase.auth.signOut()}
      />
    )
  }

  return <PerfilContext.Provider value={perfil}>{children}</PerfilContext.Provider>
}
