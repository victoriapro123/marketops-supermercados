# Administración de usuarios

El panel permite crear, editar, desactivar y eliminar cuentas. También permite cambiar el rol y asignar una sucursal a los encargados. La tabla se carga desde la API y las modificaciones se envían a MongoDB.

## Archivos principales

- `frontend/js/admin.js`: carga la tabla, aplica filtros y envía el formulario.
- `backend/src/routes/api.js`: define las rutas y comprueba los permisos.
- `backend/src/controllers/user.controller.js`: recibe las peticiones del panel.
- `backend/src/services/user.service.js`: valida los datos de las cuentas.
- `backend/src/repositories/user.repository.js`: consulta y modifica la colección de usuarios.

Al guardar, el formulario envía los datos con fetch. El servidor revisa la sesión y el rol, valida los campos y guarda el cambio. Si hay un problema, devuelve un mensaje que se muestra en el panel.

## Rutas

| Método | Ruta | Uso |
| --- | --- | --- |
| GET | /api/admin/usuarios | Listar usuarios |
| GET | /api/admin/sucursales | Cargar las sucursales disponibles |
| POST | /api/admin/usuarios | Crear una cuenta |
| PUT | /api/admin/usuarios/:id | Editar una cuenta |
| DELETE | /api/admin/usuarios/:id | Eliminar una cuenta |

Todas requieren una sesión de administrador. Para crear, editar o eliminar también se envía el token CSRF.

## Reglas del formulario

El correo no se puede repetir y los encargados deben tener una sucursal. Los técnicos y administradores quedan sin sucursal asignada.

La contraseña debe tener entre 12 y 128 caracteres y se guarda como hash con scrypt. Al editar, dejar ese campo vacío mantiene la contraseña anterior.

Desactivar una cuenta impide que ingrese. Al editar sus datos se cierran sus sesiones, para que vuelva a entrar con los permisos actualizados. Eliminar borra la cuenta, pero conserva sus incidencias anteriores.

Un administrador no puede editarse ni eliminarse a sí mismo; debe hacerlo otro administrador. Esta validación no cubre cambios simultáneos entre varios administradores.

## Cambios respecto de la entrega 2

El login ya no pide elegir el rol: lo obtiene de la cuenta. Las vistas quedaron en `frontend/pages`, los scripts en `frontend/js` y los archivos de PWA en `frontend/pwa`. Se quitaron las versiones duplicadas y se conectaron las páginas del encargado a su API.

En el panel de administración se usa JavaScript sin Alpine. Así no depende del CDN y funciona con la política de seguridad del servidor.

La PWA guarda los archivos de las vistas, pero no las respuestas de la API. Sin conexión no se pueden consultar ni modificar cuentas.

## Recorrido para el video

1. Ingresar como administrador desde la URL con HTTPS.
2. Mostrar la búsqueda, el filtro por rol y el ordenamiento.
3. Crear un encargado con sucursal y mostrar su registro en MongoDB.
4. Recargar la página y comprobar que sigue en la tabla.
5. Editar la cuenta y mostrar el cambio en la base.
6. Ingresar con esa cuenta y revisar que vea la sucursal asignada.
7. Volver al administrador, desactivarla y comprobar que ya no pueda entrar.
8. Eliminar una cuenta de prueba y revisar que desaparezca de MongoDB.

Para consultar los usuarios se puede usar Compass o `npm run db:inspect`. No mostrar la contraseña ni la URI de conexión al grabar.

El video grupal debe durar entre 3 y 10 minutos e incluir también al encargado y al técnico. Todavía falta probar el flujo con MongoDB real, revisar las vistas en navegador y completar el despliegue con dominio y HTTPS.
