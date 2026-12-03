// Solo se publican archivos del frontend; nunca backend, data, tmp o .env.
import { mkdir, copyFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const files = [
    'index.html', 'styles.css', 'script.js', 'pwa.js', 'sw.js',
    'manifest.webmanifest', 'favicon.svg', 'encargado-api.js',
    'encargado.css', 'encargado.html', 'historial-local.html', 'reporte-falla.html',
    'admin.html', 'admin.js', 'admin.css',
    'tecnico.html', 'tecnico.js', 'detalle-sucursal.html', 'historial-incidencias.html',
    'css/tecnico.css', 'js/tecnico-api.js',
    'pages/tecnico.html', 'pages/detalle-sucursal.html', 'pages/historial-incidencias.html',
    'icons/icon-192.png', 'icons/icon-512.png'
];

for (const name of files) {
    const output = join('public', name);
    await mkdir(dirname(output), { recursive: true });
    await copyFile(name, output);
}
console.log(`Frontend preparado: ${files.length} archivos de los tres roles.`);
