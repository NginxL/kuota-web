# Política de Seguridad (`SECURITY.md`)

El ecosistema **Kuota** (`kuota-web`, `kuota-supabase`, `kuota-android`) aplica controles alineados con **IRAM-ISO/IEC 27001:2022**, **IRAM-ISO/IEC 27002:2022**, **IRAM-ISO/IEC 27701:2019** y la **Ley 25.326** de Protección de Datos Personales (Argentina).

## Reporte responsable de vulnerabilidades

Si encontrás una vulnerabilidad de seguridad (por ejemplo: bypass de RLS, fuga de PII, XSS, problemas de autenticación o integridad):

1. **No** abras un Issue público con detalles explotables.
2. Reportalo de forma privada a través de **GitHub Security Advisories** (*Security → Advisories → Report a vulnerability*) o contactando al mantenedor del repositorio.
3. Incluí pasos para reproducir, impacto estimado y archivo/línea afectada.

## Controles implementados

- Aislamiento multiusuario mediante Row Level Security (RLS) en PostgreSQL y validación de FKs en `WITH CHECK`.
- Autenticación MFA (TOTP `aal2`) y confirmación de email.
- Content Security Policy (CSP), HSTS y headers de seguridad en Cloudflare Workers.
- Verificación criptográfica **SHA-256** y de certificado de firma en actualizaciones OTA de Android.
- Portabilidad (exportación JSON) y derecho al olvido (eliminación completa de cuenta, Storage y PII).
