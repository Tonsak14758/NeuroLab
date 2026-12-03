// The connection to NeuroLab's Supabase project. The project URL and
// publishable key come from web/.env.local (see web/.env.example). The client
// library downloads only when an account action needs it, not with the
// landing page.
const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const supabaseConfigured = Boolean(url && publishableKey)

// Where the client keeps this device's session in localStorage.
export const SESSION_STORAGE_KEY = 'neurolab.session.v1'

let client = null

/** Resolves to the Supabase client. Only call it when supabaseConfigured is true. */
export function getSupabase() {
  client ??= import('@supabase/supabase-js').then(
    ({ createClient }) =>
      createClient(url, publishableKey, {
        auth: {
          storageKey: SESSION_STORAGE_KEY,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      }),
    (error) => {
      client = null // let the next call try the download again
      throw error
    },
  )
  return client
}
