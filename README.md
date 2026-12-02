# MarketOps - Entrega 3: Encargado de sucursal

Módulo del encargado con frontend HTML/CSS/JavaScript, API REST Express y persistencia en MongoDB. Las consultas, el inicio y cierre de sesión y el registro de fallas pasan por el backend. No se usa localStorage para guardar cuentas, permisos ni incidencias.

## Ejecutar en tu computador

Requiere Node.js 22 o 24 y conexión a Internet en la primera ejecución.

```powershell
npm ci
npm run dev
```

Abrir `http://localhost:3000`. El comando inicia un **proceso real de MongoDB** como replica set local y conserva los datos en `data/mongo`. La primera ejecución descarga el binario oficial. Los accesos se guardan en `tmp/acceso-local.json`, que está excluido de Git y del despliegue. Detener con Ctrl+C.

Para utilizar MongoDB propio o Atlas, copiar `.env.example` a `.env`, definir `MONGODB_URI`, `MONGODB_DB` y una `DEMO_PASSWORD` de al menos 12 caracteres, y ejecutar:

```powershell
npm run build
npm run seed
npm start
```

MongoDB debe ser un **replica set** o Atlas: el registro de una incidencia y el cambio de estado se realizan en una sola transacción. `npm run seed` agrega únicamente documentos que no existen; no borra reportes ni restablece contraseñas.

## Alcance individual

- Inicio de sesión con contraseña verificada en el servidor y cierre que revoca la sesión.
- Listado, búsqueda, orden y filtro de equipos de la sucursal asignada a la cuenta.
- Registro de incidencias con validación, confirmación, fecha/hora del servidor y actualización del estado del equipo.
- Historial con fechas de reporte y resolución, filtros y paginación.
- Autorización por rol y sucursal en el servidor; no se confía en parámetros enviados por el navegador.
- Contraseñas con scrypt; sesiones con token aleatorio de 256 bits, hash en MongoDB, expiración y cookie HttpOnly; protección CSRF y límite de intentos de acceso.
- Interfaz adaptable a escritorio y móvil; no almacena respuestas privadas en el service worker.

El encargado crea y consulta incidencias. La administración de usuarios (incluida la eliminación), la resolución de incidencias y el cambio manual de estados corresponden a los módulos de administrador y técnico del grupo. Este paquete publica solamente las vistas del encargado y el acceso compartido. Los archivos anteriores de otros roles se conservan en el repositorio.

## Arquitectura

`backend/src/routes` → `controllers` → `services` → `repositories` → MongoDB.

Los controladores reciben HTTP, los servicios validan reglas y permisos, y los repositorios realizan las consultas. Documentación de endpoints y contrato de datos en [docs/INTEGRACION.md](docs/INTEGRACION.md).

## Verificar

```powershell
npm test
npm run test:e2e
npm run db:inspect
```

`npm test` utiliza una base aislada y comprueba permisos, persistencia, transacciones e invalidación de sesiones. `test:e2e` requiere iniciar antes `npm run dev` y tener Chrome instalado (o `BROWSER_CHANNEL=msedge`). Comprueba el recorrido navegador → API → MongoDB y genera capturas y evidencias sin secretos.

## Publicación y entrega

- [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md): Vercel, MongoDB Atlas y alternativa EC2 con Docker.
- [docs/ENTREGA3.md](docs/ENTREGA3.md): requisitos, supuestos y límites de esta parte.
- [docs/GUION-VIDEO.md](docs/GUION-VIDEO.md): segmento del encargado y demostración de cambios en MongoDB.
- `npm run package:entrega`: prepara una copia limpia para compartir, sin secretos, base local ni dependencias.

La pauta E3 solicita backend en EC2. Vercel es la opción de publicación solicitada para este módulo; no acredita por sí solo el requisito de EC2. El video grupal debe mostrar también los roles del resto del equipo y durar entre 3 y 10 minutos.
