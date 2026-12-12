# Cómo contribuir a Kuota

¡Gracias por tu interés en colaborar con **Kuota**! Este proyecto es open-source bajo licencia **MIT**.

## Desarrollo rápido sin Supabase (Modo Demo)

No necesitás crear un proyecto de Supabase ni configurar variables `.env` para colaborar:

1. Instalá dependencias y levantá el servidor local:
   ```bash
   npm install
   npm run dev
   ```
2. En la pantalla de login tocá **"Probar Modo Demo"** para cargar tarjetas, gastos en cuotas, sueldo y espacio compartido de ejemplo en memoria.

## Flujo de trabajo

1. Hacé un **Fork** del repositorio y creá una rama desde `dev`:
   ```bash
   git checkout -b feat/mi-mejora dev
   ```
2. Probá tus cambios localmente antes de subir:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
3. Usá mensajes de commit claros siguiendo Conventional Commits (`feat:`, `fix:`, `docs:`, `ci:`, `chore:`).
4. Abrí un **Pull Request** apuntando a `dev` (o `main` si el cambio ya fue validado) describiendo qué resuelve y cómo se probó.

## Buenas prácticas

- No commitees archivos `.env*`, tokens ni credenciales reales.
- Toda nueva lógica de cálculo financiero debe incluir tests unitarios en `src/lib/calculations.test.ts`.
- Respetá los controles de privacidad y seguridad (validación de inputs, RLS, sin fuga de PII).
