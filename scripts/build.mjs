import { mkdir, copyFile } from 'node:fs/promises';
// Solo se publica esta lista; se excluyen servidor, documentos y archivos privados.
export const frontendFiles = [
    'index.html', 'encargado.html', 'reporte-falla.html', 'historial-local.html',
    'encargado.css', 'encargado-api.js', 'manifest.webmanifest', 'sw.js', 'pwa.js', 'favicon.svg'
];
await mkdir('public', { recursive: true });
await Promise.all(frontendFiles.map((name) => copyFile(name, `public/${name}`)));
console.log(`Frontend preparado: ${frontendFiles.length} archivos.`);
