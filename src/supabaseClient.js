import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://sudtvcecdnkbpzzvddfu.supabase.co'
const supabaseKey = 'sb_publishable_ANJ_BkkcnLU8EEq3pqlVRQ_51_xZKz3'

export const supabase = createClient(supabaseUrl, supabaseKey)
// Cierra la sesión siempre: si el servidor no responde (red, sesión vencida), la cierra en este dispositivo.
export async function cerrarSesion() {
  try {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  } catch {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  }
}
