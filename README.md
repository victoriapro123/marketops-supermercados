# MarketOps - Entrega 3 integrada

Sistema de soporte técnico de supermercados con los módulos de Encargado, Técnico y Administrador. El frontend consume la API Express y los cambios se guardan en MongoDB.

## Partes integradas

- Encargado: inicio y cierre de sesión, equipos de su sucursal, filtros, reporte e historial de fallas.
- Técnico: panel de sucursales, filtros y ordenamiento, detalle de equipos, actualización de estados e historial y resolución de incidencias.
- Administrador: listado, creación, edición y eliminación de cuentas, roles, sucursales y control de acceso.

Se integraron los commits `4eb76ca` del Encargado, `4849f8b` de main con el Técnico y `74a3daf` de la rama `entrega3/administrador`. Se conservaron los aportes y se resolvieron los archivos compartidos de autenticación, rutas, carga inicial y publicación.

## Ejecutar

Requiere Node.js 22 o 24.

```powershell
npm ci
npm run dev
```

Abrir http://localhost:3000. Sin una conexión configurada, el comando inicia un proceso real de MongoDB como replica set y conserva los datos en `data/mongo`. La primera ejecución descarga el binario oficial. El acceso generado se guarda en `tmp/acceso-local.json`, excluido de Git.

Para usar una base propia, copiar `.env.example` a `.env`, definir la conexión, el nombre de la base y la contraseña de carga inicial, y ejecutar `npm run build`, `npm run seed` y `npm start`. MongoDB debe ser Atlas o un replica set porque se usan transacciones. La carga inicial agrega solamente documentos inexistentes y no restablece contraseñas ni borra reportes.

## Estructura publicada

El frontend utilizado se encuentra en `frontend/`: páginas en `pages`, JavaScript en `js`, estilos en `css` y PWA en `pwa`. `npm run build` genera `public/`. Los archivos antiguos de la raíz quedan como antecedentes; no se publican como aplicaciones alternativas. Los enlaces antiguos se redirigen a las páginas integradas.

La API sigue el flujo rutas → controladores → servicios → repositorios → MongoDB, bajo `backend/src`. `api/index.js` adapta la misma aplicación a Vercel. No se guardan datos del negocio ni sesiones en localStorage.

## Comprobaciones

```powershell
npm test
npm run test:e2e
```

Las pruebas de API usan bases aisladas de MongoDB. La prueba de navegador usa Chrome, crea y limpia sus propios datos y comprueba los tres roles, la persistencia y las vistas de escritorio y móvil. `npm run test:ui` conserva la prueba de interfaz con respuestas simuladas del administrador; no reemplaza la prueba completa.

## Publicación

Sitio: https://marketops-encargado-e3.vercel.app

El proyecto de Vercel mantiene su nombre original, pero sirve la integración de los tres roles. La conexión a Atlas y los accesos no se guardan en el repositorio. El titular los tiene en `tmp/acceso-vercel.json`.

Ver `docs/INTEGRACION_E3.md` para los cambios y resultados de esta integración. Los documentos individuales conservan el alcance y las verificaciones de sus respectivas versiones.

La pauta exige backend en EC2. Esta publicación se realiza en Vercel por solicitud del usuario. Los archivos de despliegue EC2 se incluyen como preparación; no son evidencia de una instalación ejecutada en AWS. El video grupal debe mostrar todas las funcionalidades y los cambios en MongoDB y durar entre 3 y 10 minutos.
