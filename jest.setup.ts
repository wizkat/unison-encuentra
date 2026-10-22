// El cliente de Supabase lanza si faltan estas variables al importarse.
// Los tests nunca hablan con Supabase real (se mockea el cliente), pero
// algunos módulos lo importan de forma transitiva.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://localhost:54321'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= 'test-publishable-key'
