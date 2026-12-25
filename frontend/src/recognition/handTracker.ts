import type { HandLandmarker } from "@mediapipe/tasks-vision";

/** Served from public/ by scripts/setup-vision.mjs; override to use a CDN or another model. */
const WASM_PATH = process.env.NEXT_PUBLIC_MEDIAPIPE_WASM_PATH ?? "/mediapipe/wasm";
const MODEL_PATH = process.env.NEXT_PUBLIC_HAND_LANDMARKER_MODEL ?? "/mediapipe/hand_landmarker.task";

let loading: Promise<HandLandmarker> | null = null;
let lastTimestamp = 0;

/** The shared tracker runs in VIDEO mode, which rejects timestamps that do not strictly increase. */
export function nextFrameTimestamp(): number {
  lastTimestamp = Math.max(performance.now(), lastTimestamp + 1);
  return lastTimestamp;
}

export function loadHandTracker(): Promise<HandLandmarker> {
  loading ??= (async () => {
    const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks(WASM_PATH);
    const create = (delegate: "GPU" | "CPU") =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_PATH, delegate },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.5,
      });
    try {
      return await create("GPU");
    } catch {
      return await create("CPU");
    }
  })().catch((err) => {
    loading = null;
    throw new Error(
      `Could not load the hand-tracking model (${err instanceof Error ? err.message : String(err)}). ` +
        "Run `npm run setup:vision` in the frontend folder to install it.",
    );
  });
  return loading;
}

/** MediaPipe hand connections, for drawing the skeleton overlay. */
export const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];
