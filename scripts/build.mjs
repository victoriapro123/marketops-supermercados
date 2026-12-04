import { cp, rm } from 'node:fs/promises';
await rm('public', { recursive: true, force: true });
await cp('frontend', 'public', { recursive: true });
// El worker va en la raíz publicada para controlar todas las vistas.
await cp('frontend/pwa/sw.js', 'public/sw.js');
console.log('Frontend preparado en public.');
