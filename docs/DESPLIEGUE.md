# Despliegue en EC2

La configuración de `deploy` está preparada para Ubuntu, con el proyecto en `/home/ubuntu/marketops` y Node en `/usr/bin/node`. Hay que ajustar esas rutas si la instancia usa otras. El despliegue todavía está pendiente.

## Preparar el proyecto

Instalar Node.js 22 o 24, npm, Git y Nginx en la instancia. Clonar el repositorio y ejecutar:

```bash
npm ci
npm run build
```

Copiar `.env.example` a `.env` y completar la conexión a MongoDB y la contraseña inicial. La base debe ser Atlas o un replica set, porque las incidencias usan transacciones. Permitir la conexión desde la EC2 y dejar `SEED_DEMO=false`.

Cargar las cuentas y datos de prueba con:

```bash
npm run seed
```

Este comando conserva los registros que ya existen.

## Dejar el servidor ejecutándose

Revisar el usuario y las rutas de `deploy/marketops.service`. Copiarlo a `/etc/systemd/system/marketops.service` y ejecutar:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now marketops
```

Si no inicia, revisar `sudo journalctl -u marketops`.

## Dominio y HTTPS

Crear un registro DNS A que apunte a la IP pública estable de la EC2. En el security group, permitir los puertos 80 y 443 y restringir SSH. El puerto 3000 no necesita acceso público, ya que Nginx se conecta a Node dentro de la instancia.

Reemplazar el dominio de ejemplo en `deploy/nginx.conf`, habilitar esa configuración en Nginx y comprobarla con `sudo nginx -t` antes de recargar el servicio.

La configuración incluida solo tiene HTTP. Falta instalar un certificado válido, configurar su renovación y redirigir a HTTPS. Esto se puede hacer con Certbot y Nginx.

Cuando HTTPS esté funcionando, cambiar estas variables en `.env`:

```ini
NODE_ENV=production
TRUST_PROXY=true
```

Reiniciar con `sudo systemctl restart marketops`. Las cookies de sesión en producción solo se envían por HTTPS.

## Comprobación final

Abrir la URL pública y revisar `/api/health`. Probar el acceso con cada rol y comprobar que la creación, edición y eliminación de cuentas se reflejen en MongoDB. El frontend y la API deben quedar bajo el mismo dominio.

Para actualizar el proyecto: ejecutar `git pull`, `npm ci`, `npm run build` y reiniciar el servicio. En EC2 se usa `npm start` o el servicio configurado, no `npm run dev`.
