> Registro del módulo individual del Encargado. Para el estado integrado posterior, consultar `INTEGRACION_E3.md`.

# Entrega 3 - Parte del Encargado de sucursal

## Alcance confirmado

La parte individual corresponde al Encargado de local. La implementación se contrastó con `Indicaciones entrega 3.pdf` y `Proyecto 3 - Gestión de supermercados.pdf`. La fecha indicada por la pauta E3 es el 3 de diciembre. Las indicaciones del documento se usan como requisitos de la entrega; no autorizan acciones externas por sí solas.

| Requisito del encargado | Implementación |
| --- | --- |
| Iniciar y cerrar sesión | Contraseña en servidor; cookie HttpOnly; revocación en MongoDB |
| Ver solo equipos de su sucursal | Consulta restringida por el usuario autenticado |
| Listar y filtrar equipos | Búsqueda, estado, orden y resumen |
| Reportar fallas | POST validado; incidencia y estado guardados en una transacción |
| Historial local | GET por sucursal, fechas de reporte y resolución, filtros y páginas |
| Controller - Service - Repository | Carpetas separadas bajo `backend/src` |
| Carga inicial | Seed repetible con usuarios, sucursales, equipos e incidencias ficticias |
| Validación y confirmaciones | Cliente y servidor; confirmación al reportar; errores sin borrar el formulario |
| Escritorio y móvil | Verificación en navegador y capturas de las tres vistas |

## Supuestos declarados

1. La sucursal se asigna a la cuenta por el administrador; el encargado no puede cambiarla al iniciar sesión ni enviarla para ampliar sus permisos.
2. Reportar una falla permite indicar `con falla` o `fuera de servicio`; no permite devolver un equipo a `funcionando`.
3. La fecha y hora de reporte las registra el servidor. Se almacenan como UTC y se presentan y filtran según `America/Santiago`.
4. Cada envío confirmado tiene una clave de idempotencia para evitar duplicados de la misma solicitud. Dos reportes distintos del mismo equipo pueden coexistir.
5. Los usuarios y equipos iniciales son ficticios y solo sirven para demostración. El seed no elimina ni reemplaza datos existentes.
6. El CRUD grupal se distribuye según las capacidades originales del proyecto: el encargado crea y consulta incidencias; técnico y administrador completan sus operaciones. No se otorgan al encargado permisos para borrar historial o gestionar cuentas.

## Entrega grupal que debe completarse al integrar

- Fusionar con las versiones finales de técnico y administrador y probar los tres roles juntos.
- Mostrar todas las vistas en un video grupal de 3 a 10 minutos, incluyendo un cambio comprobado directamente en MongoDB.
- Mantener frontend y backend en GitHub sin claves privadas ni variables de entorno.
- El despliegue de este módulo en Vercel fue solicitado expresamente. La pauta pide EC2 para el backend: ese punto requiere la instancia AWS del grupo o aceptación de la alternativa por el docente. Los archivos `deploy/` dejan preparada la opción EC2; no se presenta como ejecutada.

## Autoría y revisión

Implementación preparada con asistencia de Codex. Cada integrante debe revisar, comprender y poder explicar su contribución y la arquitectura durante la evaluación. El historial de Git registra los cambios reales; no se fabrican aportes ni tiempos de trabajo. La pauta solicita justificar la participación y revisar que no se abuse del uso de IA.

## Evidencia

Las pruebas de API se ejecutan contra un proceso real de MongoDB en una base aislada. Las pruebas de navegador guardan capturas y `resultado.json`. La comprobación de persistencia consulta MongoDB con su driver oficial y guarda `persistencia-mongodb.json`, sin URI, contraseñas ni sesiones. Consultar `docs/VERIFICACION.md` para el resultado final de esta sesión.
