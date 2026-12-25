// Copies the MediaPipe WASM runtime into public/ and downloads the hand landmark model,
// so camera recognition is served from this app instead of a third-party CDN.
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const wasmSrc = join(root, "node_modules", "@mediapipe", "tasks-vision", "wasm");
const outDir = join(root, "public", "mediapipe");
const wasmOut = join(outDir, "wasm");
const modelPath = join(outDir, "hand_landmarker.task");
const MODEL_URL =
  process.env.HAND_LANDMARKER_MODEL_URL ??
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

if (!existsSync(wasmSrc)) {
  console.warn("[setup-vision] @mediapipe/tasks-vision is not installed; skipping.");
  process.exit(0);
}

mkdirSync(wasmOut, { recursive: true });
for (const file of readdirSync(wasmSrc)) {
  if (file.startsWith("vision_")) copyFileSync(join(wasmSrc, file), join(wasmOut, file));
}
console.log("[setup-vision] WASM runtime copied to public/mediapipe/wasm");

if (existsSync(modelPath)) {
  console.log("[setup-vision] Hand landmark model already present.");
} else {
  try {
    const res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    writeFileSync(modelPath, Buffer.from(await res.arrayBuffer()));
    console.log("[setup-vision] Hand landmark model downloaded.");
  } catch (err) {
    console.warn(`[setup-vision] Could not download the hand landmark model (${err.message}).`);
    console.warn(`[setup-vision] Download it manually from ${MODEL_URL} to public/mediapipe/hand_landmarker.task`);
  }
}
