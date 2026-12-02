// Supabase JS expects the project root URL. The dashboard's REST API URL
// may be copied by mistake and include /rest/v1, which the SDK adds itself.
export function normalizeSupabaseUrl(value) {
  const url = new URL(String(value || '').trim())
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error('VITE_SUPABASE_URL must use HTTP or HTTPS')
  }
  if (url.pathname === '/' || /^[/]rest[/]v1[/]?$/i.test(url.pathname)) {
    return url.origin
  }
  throw new Error('VITE_SUPABASE_URL must be the Supabase project URL, without an API path')
}
