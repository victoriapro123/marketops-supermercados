# Segmento del Encargado para el video grupal

Guion de aproximadamente 3 minutos. El video completo del grupo debe durar entre 3 y 10 minutos y mostrar también técnico y administrador. Ajustar los tiempos al incorporarlo; no presentar una demostración de un solo rol como video completo de los tres.

También se prepara `video/demo-encargado.mp4`: grabación de la URL real en Vercel, consulta directa a MongoDB y narración con voz sintética. Es un segmento de demostración del módulo; la explicación individual se puede volver a grabar con este guion. El archivo `recorrido-original.webm` conserva la captura sin narración.

Para volver a generarlo desde este checkout: instalar FFmpeg moderno, ejecutar `npx playwright install ffmpeg`, `node scripts/record-demo.mjs`, `powershell -File scripts/narrate-demo.ps1` y `node scripts/render-demo.mjs`. El script de voz usa Microsoft Sabina en Windows; `FFMPEG_PATH` permite indicar el ejecutable si el que figura en PATH es antiguo. La grabación necesita las credenciales locales y Atlas configurados, y crea una incidencia ficticia que conserva para mostrarla después. Revisar el clip antes de incorporarlo a la entrega grupal.

## 0:00-0:30 - Inicio de sesión

Mostrar la URL desplegada y el login, sin revelar contraseñas. Ingresar con la cuenta ficticia de Centro.

Texto sugerido: «Esta es la parte del Encargado de sucursal. El acceso comprueba la contraseña en el servidor. La sucursal se obtiene de la cuenta autenticada; el usuario no la selecciona. Al ingresar aparecen solamente los equipos de su local».

## 0:30-1:00 - Mi sucursal

Mostrar equipos, estados y resumen. Filtrar por `con falla`, buscar un equipo, limpiar y ordenar.

«En Mi sucursal se consulta la lista de cajas, balanzas e impresoras. Se puede buscar por nombre o tipo, filtrar por estado y ordenar. Los datos se solicitan a Express; no corresponden a un arreglo guardado en el navegador».

## 1:00-1:40 - Registrar falla

Abrir `Reportar falla` desde Caja 1. Seleccionar `con falla`, describir un problema y enviar. Mostrar confirmación y mensaje de éxito. Evitar llenar la descripción con etiquetas de la evaluación: describir una falla normal.

«Voy a registrar una incidencia. El formulario y el servidor validan el equipo y la descripción. Al confirmar, se crea la incidencia con fecha y hora del servidor y se actualiza el estado del equipo. Ambas escrituras están dentro de una transacción de MongoDB: se guardan juntas o se revierten juntas».

## 1:40-2:15 - Mostrar MongoDB

En otra ventana mostrar MongoDB Compass/Atlas o una terminal ejecutando `npm run db:inspect`. Este comando consulta la base directamente; no consulta el frontend. Para Atlas, configurar su conexión local sin mostrarla en pantalla. Mostrar el documento nuevo de `incidencias` y el equipo de `equipos` con el estado actualizado. Ocultar URI, credenciales y colecciones de sesiones.

«Aquí se ve el documento guardado en MongoDB: equipo, descripción, sucursal, fecha del reporte y resolución pendiente. En la colección de equipos también quedó el nuevo estado. Esta consulta va directamente a la base y permite comprobar que el cambio pasó por el backend».

## 2:15-2:40 - Historial

Volver al sitio y abrir el historial. Recargar. Mostrar una incidencia resuelta con ambas fechas y filtrar por estado.

«El reporte sigue apareciendo al recargar. El historial consulta únicamente las incidencias de esta sucursal. También muestra la fecha de resolución que registra el técnico y permite filtrar por estado o fechas».

## 2:40-3:10 - Permisos y cierre

Cerrar sesión. Ingresar con Norte y mostrar otra lista y el historial separado. Cerrar sesión y comprobar que una ruta interna redirija al login.

«Con la cuenta de Norte se ve otro conjunto de equipos. La restricción se aplica en el servidor, por lo que cambiar parámetros en el navegador no amplía los permisos. Al cerrar sesión se elimina la sesión del servidor y se bloquea el acceso posterior».

## Explicación técnica para preguntas

`routes` asocia URL y middleware. `controllers` traduce HTTP. `services` valida reglas del negocio. `repositories` consulta MongoDB. La contraseña usa scrypt y la sesión usa una cookie HttpOnly con un token aleatorio cuyo hash se guarda en MongoDB. El encargado no administra cuentas ni resuelve incidencias: esas acciones corresponden a otros integrantes.
