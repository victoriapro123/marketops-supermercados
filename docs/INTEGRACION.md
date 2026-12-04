> Registro del módulo individual del Encargado. Para el estado integrado posterior, consultar `INTEGRACION_E3.md`.

# Integración del módulo Encargado

## Archivos

Frontend: `index.html`, `encargado.html`, `reporte-falla.html`, `historial-local.html`, `encargado.css`, `encargado-api.js`, `favicon.svg`, `pwa.js`, `sw.js` y `manifest.webmanifest`.

Backend: `backend/src` y los scripts de carga en `backend/scripts`. `api/index.js` adapta la misma aplicación Express a Vercel. `scripts/build.mjs` publica una lista explícita de archivos del encargado. Para la integración grupal, ampliar esa lista con las vistas finales de técnico y administrador; no copiar versiones antiguas sobre el trabajo de esos integrantes.

## API

Todas las respuestas de datos y autenticación llevan `Cache-Control: no-store`. Los errores usan `{ "error": "Mensaje", "campos": { "campo": "Mensaje" } }`; `campos` es opcional. El frontend y la API se sirven bajo el mismo origen.

| Método y ruta | Entrada | Resultado |
| --- | --- | --- |
| GET `/api/health` | Ninguna | `{ estado: "ok" }` después de comprobar MongoDB |
| POST `/api/auth/login` | `{ correo, contrasena }` | Cookie de sesión, `{ usuario, csrfToken }` |
| GET `/api/auth/me` | Cookie de sesión | `{ usuario, csrfToken }` |
| POST `/api/auth/logout` | Cookie, `X-CSRF-Token`, cuerpo `{}` | 204; revoca sesión en MongoDB |
| GET `/api/equipos` | Cookie de encargado | `{ items: [{ id, nombre, tipo, estado, sucursalId }] }` |
| GET `/api/incidencias` | Cookie; `estado`, `desde`, `hasta`, `pagina` opcionales | `{ items, total, pagina, limite }` |
| POST `/api/incidencias` | Cookie, `X-CSRF-Token`, `Idempotency-Key`; `{ equipoId, descripcion, estadoReportado }` | 201 y `{ item }`; 200 si se repite el mismo envío |

`Idempotency-Key` admite un UUID generado con `crypto.randomUUID()`. Repetir la clave con otro contenido devuelve 409. Las solicitudes que escriben deben ser JSON. Login no requiere token CSRF porque todavía no hay sesión, pero se comprueba el origen de la petición.

Los filtros de fechas son `YYYY-MM-DD`, inclusivos para ambos extremos, interpretados en `America/Santiago`. El historial se ordena por fecha descendente, con 20 registros por página. Nunca se utiliza un `sucursalId` del cliente para ampliar permisos: se obtiene del usuario autenticado.

El perfil contiene `{ id, nombre, correo, rol, sucursal: { id, nombre } }`. Roles: `encargado`, `tecnico`, `administrador`. La autenticación es compartida; `requireManager` limita las rutas de este módulo. Al integrar otros roles, montar sus rutas con `requireSession`, su propia autorización y `requireCsrf` para escrituras. No eliminar las comprobaciones por sucursal del encargado.

## Colecciones de MongoDB

Los identificadores son `ObjectId` en la base y cadenas hexadecimales en JSON. Las fechas son `Date` en MongoDB y cadenas ISO en JSON.

| Colección | Campos |
| --- | --- |
| `sucursales` | `_id`, `nombre` |
| `usuarios` | `_id`, `nombre`, `correo` único y en minúsculas, `passwordHash`, `rol`, `sucursalId`, `activo` |
| `equipos` | `_id`, `nombre`, `tipo`, `sucursalId`, `estado`, `actualizadoEn` opcional |
| `incidencias` | `_id`, `equipoId`, `equipoNombre`, `sucursalId`, `creadoPor`, `descripcion`, `estadoReportado`, `fechaReporte`, `fechaResolucion`, `estado`, `claveSolicitud` |
| `sesiones` | `_id` hash SHA-256 del token, `usuarioId`, `csrfToken`, `expiresAt` |
| `intentosLogin` | `_id` hash del correo o IP, `cantidad`, `expiresAt` |

Estados de equipos: `funcionando`, `con falla`, `fuera de servicio`. El encargado puede reportar los dos últimos. Si ya está fuera de servicio, un reporte de menor gravedad no lo reactiva. Una incidencia nueva tiene `estado: pendiente` y `fechaResolucion: null`.

El técnico deberá implementar la resolución: asignar `estado: resuelta`, registrar una `fechaResolucion` que no preceda a `fechaReporte` y aplicar las reglas del equipo cuando queden otras incidencias abiertas. El administrador deberá gestionar cuentas sin exponer `passwordHash`; se puede reutilizar `hashPassword` del módulo de autenticación.

## Datos iniciales

Dos sucursales; cuatro equipos; dos cuentas ficticias de encargado y tres incidencias, una resuelta. Centro tiene caja, balanza e impresora. Norte tiene otra caja y permite comprobar que no se mezclen datos. No se crean cuentas de técnico o administrador para evitar atribuir al módulo individual funcionalidades del resto del grupo.

El seed usa `$setOnInsert`: es repetible sin borrar trabajo. Para cambiar una contraseña existente, hacerlo desde el módulo de administración del equipo; volver a ejecutar el seed no cambia la clave.

## Git

Rama de trabajo: `codex/encargado-entrega3`, basada en la rama local `feature/encargado`. Comparar y resolver con la base E2 del grupo antes de fusionar. El historial contiene el desarrollo de esta implementación; no se crean commits retroactivos ni se simula participación de otros integrantes.
