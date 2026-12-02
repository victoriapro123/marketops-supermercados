import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const folder = path.resolve('output/entrega3-encargado/video');
const parts = JSON.parse(await readFile('docs/NARRACION-VIDEO.json', 'utf8'));
const stamp = (seconds) => {
    const hours = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const minutes = Math.floor(seconds % 3600 / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${hours}:${minutes}:${secs},000`;
};
await writeFile(`${folder}/subtitulos.srt`, parts.map((p, i) => `${i + 1}\n${stamp(p.inicio)} --> ${stamp(p.fin)}\n${p.texto}\n`).join('\n'));
const args = ['-y', '-i', `${folder}/recorrido-original.webm`];
for (let i = 0; i < parts.length; i++) args.push('-i', `${folder}/audio/segmento-${i}.wav`);
args.push('-i', `${folder}/subtitulos.srt`);
const filters = parts.map((p, i) => `[${i + 1}:a]atrim=duration=${p.fin - p.inicio},adelay=${p.inicio * 1000}:all=1[a${i}]`);
filters.push(`${parts.map((_, i) => `[a${i}]`).join('')}amix=inputs=${parts.length}:normalize=0,apad=whole_dur=195[audio]`);
args.push('-filter_complex', filters.join(';'), '-map', '0:v', '-map', '[audio]', '-map', `${parts.length + 1}:s`,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-c:s', 'mov_text',
    '-metadata:s:s:0', 'language=spa', '-metadata', 'comment=Recorrido real del modulo Encargado; voz sintetica de demostracion.',
    '-movflags', '+faststart', '-t', '195', `${folder}/demo-encargado.mp4`);
const result = spawnSync(process.env.FFMPEG_PATH || 'ffmpeg', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
if (result.status) { console.error(result.stderr); process.exit(result.status || 1); }
console.log('Video listo: output/entrega3-encargado/video/demo-encargado.mp4 (3 min 15 s, voz sintetica y subtitulos seleccionables).');
