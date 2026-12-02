# gastos-web

Aplicación web (React + Vite + TypeScript + Tailwind CSS) desplegada en **Cloudflare Workers (Static Assets)** y conectada a **Supabase**.

## GitHub Secrets requeridos
- `VITE_SUPABASE_URL`: URL del proyecto Supabase.
- `VITE_SUPABASE_ANON_KEY`: Anon key pública de Supabase (protegida por RLS).
- `CLOUDFLARE_API_TOKEN`: Token con permisos de Workers Scripts Edit.
- `CLOUDFLARE_ACCOUNT_ID`: ID de tu cuenta de Cloudflare.

## Seguridad
- Headers HTTP (`public/_headers`): CSP, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`.
