import { cpSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const src = join(process.cwd(), 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join(process.cwd(), 'public', 'wasm');
mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log('MediaPipe WASM copied.');
