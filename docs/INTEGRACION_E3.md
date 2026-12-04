# Integración de la entrega 3

Fecha: 4 de diciembre de 2026.

## Código incorporado

- Encargado: `4eb76ca`, rama `codex/encargado-entrega3`.
- Técnico: `4849f8b`, versión de `main` con los cambios de Sebastián.
- Administrador: `74a3daf`, rama `entrega3/administrador` de Jossemy.

Se conserva la estructura Controller - Service - Repository. Las rutas del Encargado están bajo `/api/equipos` y `/api/incidencias`; las del Técnico bajo `/api/tecnico`; las del Administrador bajo `/api/admin`. Los tres usan la misma autenticación y MongoDB.

## Resolución de la integración

Se conservaron las vistas del Encargado y su presentación, adaptando sus rutas a `frontend/pages`. Se incorporaron la interfaz y la API de administración publicadas por Jossemy y las vistas y operaciones de Sebastián. El inicio de sesión obtiene el rol desde la cuenta. La carga inicial incluye cuentas ficticias de los tres roles, sin reemplazar datos existentes.

La publicación toma solamente `frontend/`, genera `public/` y añade la función Express. Las direcciones antiguas se redirigen a las páginas integradas. Se retiraron textos de implementación de las vistas del Técnico. No se añadieron funcionalidades de negocio ajenas a los módulos recibidos.

La dependencia de pruebas DOM se fijó a una versión compatible con Node.js 22. La validación del directorio de salida limita la limpieza del build al `public/` de este checkout.

## Verificación local

- 22 pruebas aprobadas: reglas de usuarios, autorización, autenticación, validaciones, persistencia, transacciones, idempotencia y consultas de los tres roles.
- Recorrido real en Chrome con MongoDB aislado: administrador crea, edita y elimina una cuenta; encargado registra una falla; técnico consulta sucursales, actualiza un equipo y resuelve esa incidencia; encargado consulta su resolución.
- Las siete vistas se revisaron a 1440 px y 390 px, sin desbordamiento horizontal de la página. Las tablas se desplazan dentro de sus contenedores.
- Cero errores JavaScript en el recorrido completo. Se comprobaron directamente los documentos guardados en MongoDB y se limpiaron solo los datos creados por las pruebas.

Las evidencias locales se guardan en `output/integracion-e3/local/`, fuera del repositorio.

## Vercel

Proyecto existente: `marketops-encargado-e3`, equipo `victoriaprodriguezs-5615s-projects`. URL: https://marketops-encargado-e3.vercel.app.

La conexión y los accesos se conservan fuera de Git. Se preparan las cuentas ficticias de técnico y administrador en la misma base de la demostración, conservando el acceso sencillo que solicitó el titular. El resultado de las comprobaciones de producción se registra en `output/integracion-e3/vercel/`.

Publicación verificada: deployment `dpl_DGzRuiUSudUhxRVr1gbdTxeo1ec2`, estado Ready, con el código de ejecución de `dbf2330`. Se repitió el recorrido real en la URL pública: nueve comprobaciones aprobadas, cero errores JavaScript y persistencia confirmada directamente en Atlas. Se probaron las siete vistas en móvil y escritorio, los permisos, el cierre de sesión y los estilos de los tres roles. Los logs de esta publicación no registraron errores del servidor durante la comprobación.

La primera publicación detectó una exclusión de estilos causada por un patrón de archivos heredado. Se corrigió la exclusión y se agregó una comprobación del tipo de contenido CSS antes del recorrido. También se ajustó la prueba para esperar la carga de la sesión antes de pulsar Cerrar sesión después de una redirección por rol.

EC2 y el video grupal siguen siendo entregables que deben acreditarse aparte. Esta integración y publicación no se presentan como evidencia de un despliegue AWS ni de un video completo de los tres roles.
