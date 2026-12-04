import { cp, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'public');
if (dirname(output) !== resolve(root)) throw new Error('Directorio de salida inválido.');
await rm(output, { recursive: true, force: true });
await cp(join(root, 'frontend'), output, { recursive: true });
// El worker va en la raíz publicada para controlar todas las vistas.
await cp(join(root, 'frontend/pwa/sw.js'), join(output, 'sw.js'));
console.log('Frontend preparado en public.');
