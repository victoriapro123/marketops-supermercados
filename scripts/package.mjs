import { mkdir, copyFile, readdir } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve('output/entrega3-encargado/codigo');
await mkdir(root, { recursive: true });
const files = [
    '.gitignore', '.vercelignore', '.env.example', '.dockerignore',
    'README.md', 'package.json', 'package-lock.json', 'vercel.json',
    'index.html', 'encargado.html', 'reporte-falla.html', 'historial-local.html',
    'encargado.css', 'encargado-api.js', 'manifest.webmanifest', 'sw.js', 'pwa.js', 'favicon.svg'
];
async function copy(source, relative = source) {
    const target = path.join(root, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(source, target);
}
async function tree(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
        const file = path.join(folder, entry.name);
        if (entry.isDirectory()) await tree(file);
        else if (!entry.name.startsWith('.env') || entry.name === '.env.example') await copy(file);
    }
}
for (const file of files) await copy(file);
for (const folder of ['backend', 'api', 'frontend', 'scripts', 'tests', 'docs', 'deploy']) await tree(folder);
console.log('Copia limpia preparada en output/entrega3-encargado/codigo.');
