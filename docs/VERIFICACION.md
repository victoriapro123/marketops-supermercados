> Registro del módulo individual del Encargado. Para el estado integrado posterior, consultar `INTEGRACION_E3.md`.

# Verificación de la parte Encargado

Fecha: 2 de diciembre de 2026, America/Santiago.

## API y MongoDB

`npm test`: **18 pruebas aprobadas**, ninguna fallida. Se usó un proceso real de MongoDB 8.0.17, configurado como replica set, en una base aislada.

Se comprobaron: acceso con contraseña correcta e incorrecta; rechazo de objetos en credenciales; cookies HttpOnly; rol tomado del servidor; autenticación obligatoria; aislamiento de sucursales; rechazo de reportes a equipos ajenos; validación de descripción y estados; CSRF y origen; bloqueo por rol; creación y persistencia; idempotencia con solicitudes secuenciales y concurrentes; transacción revertida ante un fallo de escritura; conservación del estado fuera de servicio; filtros y fechas de Chile; logout, expiración y desactivación; exclusión de fuentes y secretos; seed repetible sin restablecer datos.

La prueba de rollback provoca deliberadamente un error de validación de MongoDB. El mensaje genérico del servidor durante esa prueba es esperado; se comprobó que no quedara incidencia ni cambio parcial del estado del equipo.

## Navegador local

`npm run test:e2e`: **11 comprobaciones aprobadas**, siete capturas y cero errores JavaScript. Navegador Chrome sin sesión previa. Se verificaron login, las tres vistas, filtros, validación, cancelación, alta real, consulta directa a MongoDB, recarga, cambio de sucursal, error de red sin perder el formulario y logout. Las tres vistas se verificaron a 390 px de ancho; no hubo desbordamiento horizontal de la página. Las tablas permiten desplazamiento dentro de su contenedor.

## Vercel y Atlas

URL: https://marketops-encargado-e3.vercel.app

Proyecto: `marketops-encargado-e3`; equipo: `victoriaprodriguezs-5615s-projects`. El despliegue se construyó como función Node/Express más frontend estático. `/api/health` respondió `{"estado":"ok"}` después de consultar la base remota.

Se repitió la prueba completa de navegador contra la URL pública y MongoDB Atlas: **11 comprobaciones aprobadas**, siete capturas y cero errores JavaScript. La prueba consultó directamente el documento creado en Atlas y verificó el nuevo estado del equipo; luego limpió únicamente la incidencia de prueba.

Las consultas de logs de producción realizadas tras la verificación devolvieron cero registros de nivel error. Se revocó el acceso temporal de automatización creado por la CLI durante la comprobación del despliegue protegido. La protección de las URL internas de Vercel se conservó.

Los resultados se guardan en `evidencias/local/resultado.json`, `evidencias/vercel/resultado.json` y sus respectivos `persistencia-mongodb.json` en el paquete de entrega. No contienen URI, contraseñas ni tokens.

## Video

Se grabó la URL real de Vercel: acceso, equipos y filtros, registro, resultado de consulta directa a Atlas, historial, segunda sucursal y cierre de sesión. El MP4 final incluye narración sintética y subtítulos opcionales; es un segmento del Encargado para integrar al video del grupo. La consulta de MongoDB se conserva en `video/consulta-mongodb.json` y corresponde al reporte creado durante la grabación, que permanece en los datos ficticios de demostración.

## Límites

- Las comprobaciones corresponden al módulo del Encargado y su autenticación compartida; no acreditan las implementaciones del resto del grupo.
- EC2 no se desplegó. Se preparó la configuración Docker/Caddy; debe comprobarse en la instancia AWS si el grupo la utiliza.
- El video del Encargado no sustituye el video grupal que incluya todos los roles.
- Las cuentas de prueba son ficticias. Las credenciales se guardan solo en el archivo local `tmp/acceso-vercel.json`, fuera del código compartido.
