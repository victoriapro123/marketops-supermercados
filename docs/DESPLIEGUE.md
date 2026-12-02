# Despliegue

## Vercel + MongoDB Atlas

El frontend se genera en `public` y la API Express se publica con `api/index.js`. Ambos comparten origen y cookies; no se requieren CORS ni tokens en localStorage.

1. Ejecutar `npm ci`, `npm run build` y `npm test`.
2. Vincular el proyecto con `vercel link`.
3. Conectar MongoDB Atlas desde la integración de Vercel. La aceptación de términos y cualquier configuración de cuenta la realiza el titular.
4. Configurar `MONGODB_URI` como secreto. La integración puede gestionar su propia variable. Configurar `MONGODB_DB=marketops` y `NODE_ENV=production`.
5. Cargar los datos de prueba una sola vez: establecer temporalmente la conexión y `DEMO_PASSWORD`, y ejecutar `npm run seed`. El comando es idempotente. No publicar esa contraseña en Git.
6. Publicar con `vercel deploy --prod --skip-domain`, comprobar `/api/health` y probar el módulo; después promover la versión probada con `vercel promote URL`.

No ejecutar un servidor MongoDB local ni escribir archivos persistentes desde una función Vercel. La conexión usa un pool reutilizado y `attachDatabasePool` para el ciclo de suspensión de funciones.

El proyecto configurado en esta sesión es `marketops-encargado-e3`, en el equipo `victoriaprodriguezs-5615s-projects`. El acceso de demostración se guarda localmente en `tmp/acceso-vercel.json`; queda fuera del repositorio, del ZIP y del sitio. Consultar allí la contraseña de las cuentas ficticias de Centro y Norte.

Para comprobar la publicación desde este checkout:

```powershell
$env:BASE_URL='https://marketops-encargado-e3.vercel.app'
npm run test:e2e
Remove-Item Env:BASE_URL
```

La prueba crea una incidencia ficticia, la consulta directamente en Atlas, comprueba el historial y limpia únicamente ese documento. Requiere la conexión de Atlas en `.env.local` y el archivo local de acceso. No ejecutarla sobre datos reales sin preparar cuentas y equipos de prueba dedicados.

## Alternativa EC2 exigida por la pauta

Estos archivos están preparados; no constituyen evidencia de un despliegue en AWS.

1. Crear una instancia Linux con Docker Engine y Docker Compose. Se necesita un dominio cuyo registro A apunte a la IP pública de la EC2.
2. Permitir 80 y 443 en el Security Group. Limitar SSH a la IP del administrador. No abrir 27017 ni 3000 a Internet.
3. Copiar/clonar el código y copiar `deploy/.env.example` a `deploy/.env`. Definir el dominio real en `SITE_ADDRESS` y una `DEMO_PASSWORD` de al menos 12 caracteres. Mantener `SEED_DEMO=false`.
4. Desde la raíz ejecutar:

```bash
docker compose --env-file deploy/.env -f deploy/compose.yaml up -d --build
docker compose --env-file deploy/.env -f deploy/compose.yaml exec app node backend/scripts/seed.js
```

5. Abrir `https://DOMINIO` y comprobar `/api/health`, login, reporte y persistencia. Caddy obtiene y renueva el certificado para un dominio válido. `NODE_ENV=production` exige HTTPS para la cookie; no usar HTTP como sustituto de la prueba de sesión.

MongoDB se ejecuta en un replica set de un nodo para permitir la transacción incidencia/equipo. Solo se expone a la red interna de los contenedores; su volumen persiste al reiniciar. El ejemplo no pretende proporcionar alta disponibilidad. Mantener copias de seguridad del volumen o usar Atlas cambiando la conexión de `app`.

No ejecutar `docker compose down -v` para actualizar: eliminaría los volúmenes. Para actualizar el código, usar `up -d --build`. Estas instrucciones EC2 deben verificarse en la instancia del grupo cuando esté disponible.

## Fuentes técnicas consultadas

- [Express: seguridad en producción](https://expressjs.com/en/advanced/best-practice-security/).
- [MongoDB: transacciones con el driver Node.js](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/).
- [Vercel: Express](https://vercel.com/docs/frameworks/backend/express).
- [Vercel: funciones y conexiones de base de datos](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#database-connection-pool-management).
