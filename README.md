# MarketOps

Proyecto de Desarrollo Web y Móvil para gestionar el soporte técnico de una cadena de supermercados. Tiene tres tipos de usuario: encargado de sucursal, técnico y administrador.

El encargado consulta sus equipos y reporta fallas. El técnico revisa las sucursales y actualiza los estados. El administrador gestiona las cuentas, sus roles y la sucursal de cada encargado.

## Cómo ejecutarlo

Se necesita Node.js 22 o 24 y npm. Desde la carpeta del proyecto:

```bash
npm ci
npm run dev
```

Luego abrir http://localhost:3000. El proyecto se ejecuta con Express, así que no funciona abriendo el HTML directamente ni con Live Server.

La primera vez se descarga MongoDB para usarlo localmente. Los datos quedan en `data/mongo` y la contraseña de prueba se genera en `tmp/acceso-local.json`.

| Cuenta | Correo |
| --- | --- |
| Administrador | admin@marketops.cl |
| Encargado de Centro | encargado.centro@marketops.cl |
| Encargado de Norte | encargado.norte@marketops.cl |
| Técnico | tecnico@marketops.cl |

Estas cuentas usan la misma contraseña inicial. Si se cambia desde el panel, hay que ingresar con la nueva. Volver a cargar los datos iniciales no restablece las contraseñas.

## Base de datos externa

Para usar Atlas u otro servidor, copiar `.env.example` a `.env` y completar `MONGODB_URI`, `MONGODB_DB` y `DEMO_PASSWORD`. La contraseña inicial debe tener entre 12 y 128 caracteres.

```bash
npm run seed
npm run build
npm start
```

MongoDB debe funcionar como replica set, ya que el registro de incidencias usa transacciones. Atlas cumple con esto. El archivo `.env` y las carpetas `data` y `tmp` no se suben al repositorio.

## Carpetas

- `frontend`: páginas, estilos, JavaScript y archivos de la PWA.
- `backend`: API, conexión a MongoDB y datos iniciales.
- `scripts`: comandos para ejecutar y preparar el proyecto.
- `tests`: pruebas de usuarios e interfaz.
- `deploy`: configuración base de EC2 y Nginx.
- `docs`: notas del administrador y pasos de despliegue.

El backend está separado en controller, service y repository. El controller recibe la petición, el service valida los datos y el repository consulta MongoDB.

`npm run build` genera la carpeta `public`. Los cambios del frontend se hacen en `frontend`, porque `public` se vuelve a crear con cada build.

## Pruebas y pendientes

```bash
npm test
npm run test:integration
```

Las pruebas de lógica y formularios con datos simulados pasaron. Falta ejecutar la integración con MongoDB: el entorno de revisión no permitió iniciar la base.

La prueba de navegador también está pendiente. Para ejecutarla:

```bash
npx playwright install chromium
npm run test:e2e
```

Esta última usa respuestas simuladas. Para revisar los usuarios guardados en la base, con el servidor encendido se puede ejecutar `npm run db:inspect`.

Queda pendiente probar los tres roles en escritorio y móvil, desplegar en EC2 con HTTPS y grabar el video de la entrega.
