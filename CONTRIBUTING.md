# Cómo contribuir a Kuota

¡Gracias por tu interés en colaborar con **Kuota**! Este proyecto es open-source bajo licencia **MIT**.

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
