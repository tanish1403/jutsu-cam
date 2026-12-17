import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = join(process.cwd(), 'public', 'models');
const base = 'https://storage.googleapis.com/mediapipe-models';
const models = {
  'hand_landmarker.task': `${base}/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task`,
  'face_landmarker.task': `${base}/face_landmarker/face_landmarker/float16/latest/face_landmarker.task`,
  'selfie_segmenter.tflite': `${base}/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite`,
};

mkdirSync(dir, { recursive: true });
for (const [name, url] of Object.entries(models)) {
  const out = join(dir, name);
  if (existsSync(out)) continue;
  console.log(`Downloading ${name}…`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${name}: HTTP ${res.status}`);
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
}
console.log('Models ready.');
