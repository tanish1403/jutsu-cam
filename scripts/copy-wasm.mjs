import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const src = join(process.cwd(), 'node_modules', '@mediapipe', 'tasks-vision', 'wasm');
const dest = join(process.cwd(), 'public', 'wasm');
mkdirSync(dest, { recursive: true });
// FilesetResolver.forVisionTasks() (non-module mode) only loads vision_wasm_internal.*; skip the 15 MB module variant.
for (const f of readdirSync(src)) {
  if (!f.startsWith('vision_wasm_module_internal')) cpSync(join(src, f), join(dest, f));
}
console.log('MediaPipe WASM copied.');
