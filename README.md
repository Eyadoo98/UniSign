# Signova AI

**Breaking barriers. Connecting everyone.**

Signova AI translates text and speech into sign language performed by a 3D avatar. Every translation shows whether its signs are verified by qualified reviewers, unverified drafts, fingerspelled, or unsupported. The system never invents signs.

```
UniSign/
├── backend/    FastAPI · SQLAlchemy · PostgreSQL/SQLite · Whisper-compatible speech · translation pipeline
├── frontend/   Next.js 16 · React 19 · Tailwind 4 · React Three Fiber avatar
└── docker-compose.yml   PostgreSQL for local development
```

## Quick start

### Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
copy .env.example .env          # then set SECRET_KEY (see the comment in the file)
.venv\Scripts\python -m app.seed.run
.venv\Scripts\python -m app.scripts.create_admin you@example.com
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

The interactive API docs are at http://localhost:8000/docs. Run the tests with `.venv\Scripts\python -m pytest`.

By default the backend uses a local SQLite file (`signova.db`). To use PostgreSQL:

```powershell
docker compose up -d db
# in backend/.env
DATABASE_URL=postgresql+psycopg://signova:signova@localhost:5432/signova
```

Tables are created on startup. Add Alembic migrations before running in production.

### Frontend

```powershell
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## How translation works

`backend/app/services/translation/pipeline.py` runs these steps:

1. Normalize and validate the input (2,000 characters maximum).
2. Detect the spoken language. Low-confidence guesses are flagged as assumed.
3. Translate between spoken languages if needed, but only when an MT provider is configured.
4. Check translation memory. Reviewer-approved whole sentences are returned directly.
5. Split into sentences and classify each as a statement, WH-question or yes/no question.
6. Filter words with the sign language's grammar profile. ASL drops articles and copulas.
7. Match words and phrases (up to 4 words, longest first) against the dictionary, then reorder with the grammar profile (ASL moves time signs first and WH-signs last) and add non-manual markers. Rejected signs are never used.
8. Fingerspell words without a sign when the language has a manual alphabet, otherwise mark them unsupported.
9. Attach phonological animation data to every playable segment.
10. Compute an overall status (`verified`, `partial` or `unsupported`) plus warnings.

A translation is only **verified** when it comes from reviewer-approved translation memory with every sign verified, or when every sign is verified, the grammar profile is marked as reviewed, and no machine translation or language assumption was involved. The bundled grammar profiles are **not** reviewed yet.

## Avatar and animation data

Each sign stores a phonological description: handshape, location, palm and finger direction, movement keyframes, repetition, a non-dominant hand track, and facial/head markers. These codes are defined in `backend/app/animation/phonology.py` and mirrored in `frontend/src/avatar/phonology.ts`. The browser solves two-bone arm IK, finger joint angles and facial expressions from that data in `frontend/src/avatar/engine.ts`, and drives a procedural rigged avatar (`ProceduralAvatar.ts`).

SiGML files can be imported. A mapped subset of HamNoSys (handshapes, orientation, locations, movement directions, repetition) is converted. Unmapped symbols are recorded in the sign's notes, and the sign enters as a draft.

## Dictionary and review workflow

- Statuses: `draft` → `pending_review` → `verified` or `rejected`.
- Approval requires animation data (or an attached animation file), a source and a licence.
- A reviewer cannot approve a sign they created. Only an admin can approve their own.
- Editing a verified sign sends it back to `pending_review`.
- Users can share translations for review. Reviewers correct the gloss sequence and approve it into translation memory.
- Admins grant the `reviewer` role in the review console (`/admin` → Users & roles).

### JSON import format

```json
[
  {
    "gloss": "HELLO",
    "meaning": "hello",
    "alternative_meanings": ["hi"],
    "category": "greetings",
    "handshape": "B",
    "hand_position": "Forehead",
    "movement_description": "Salute outward",
    "facial_expression": "Friendly",
    "example_sentences": ["Hello, nice to meet you."],
    "animation": { "version": 1, "duration_ms": 900, "repeat": 1, "dominant": { "keyframes": [] }, "non_dominant": null, "symmetric": false, "nonmanual": { "facial": "neutral", "head": "none" } }
  }
]
```

The source and licence are supplied on upload. Animation JSON is validated against `backend/app/animation/spec.py`.

## Current data: read before relying on output

- **ASL starter set:** 38 everyday signs plus the A–Z manual alphabet, written from publicly documented descriptions. **All of them are unverified drafts.** A qualified Deaf ASL signer needs to review and correct them before anything is approved.
- **BSL, International Sign, Saudi, Jordanian, Egyptian, French and Spanish sign languages** are registered with empty dictionaries. Translating into them returns "unsupported" until signs are added.
- Fingerspelling is always reported as a partial fallback, never as verified.

## Integrations that need configuration

| Capability | What's needed | Setting |
|---|---|---|
| Speech to text | An OpenAI-compatible Whisper API key, **or** `pip install faster-whisper` for local transcription | `SPEECH_PROVIDER=openai` + `OPENAI_API_KEY`, or `SPEECH_PROVIDER=local` |
| Spoken-language MT (for example Arabic text into the English-glossed ASL dictionary) | An OpenAI-compatible key | `MT_PROVIDER=openai` |
| Cloud storage for animation files | An S3-compatible bucket and `pip install boto3` | `STORAGE_BACKEND=s3`, `S3_*` |
| Production database | PostgreSQL and Alembic migrations | `DATABASE_URL` |

When speech or MT isn't configured, the UI says so and disables those features. It never fakes a result. `GET /api/v1/capabilities` reports what is active.

## Still needed for production quality

1. **Verified sign data:** partnerships with Deaf organizations, licensed lexicons (for example ASL-LEX for phonology, or national sign language dictionaries with permission), and paid Deaf reviewers for each language.
2. **Reviewed grammar profiles** for each sign language, written with linguists and native signers.
3. **A Blender-authored avatar:** a rigged GLB with a hand skeleton and facial blendshapes. Implement the same `update(frame)` contract as `ProceduralAvatar` to swap it in, and add playback for uploaded BVH/GLB motion clips.
4. Alembic migrations, rate limiting, refresh tokens or HTTP-only cookies, and error monitoring.

## Camera fingerspelling to text (experimental)

`/sign-to-text` turns the webcam into a fingerspelling reader. Each letter you hold steady is typed out, and finished words can be read aloud with the browser's speech synthesis. Video never leaves the device.

- **Hand tracking:** MediaPipe Hand Landmarker (`@mediapipe/tasks-vision`) runs in the browser. `npm install` runs `scripts/setup-vision.mjs`, which copies the WASM runtime and downloads the model into `public/mediapipe/` (gitignored), so nothing is loaded from a CDN at runtime. Run `npm run setup:vision` if the download failed. `NEXT_PUBLIC_MEDIAPIPE_WASM_PATH` and `NEXT_PUBLIC_HAND_LANDMARKER_MODEL` override the paths.
- **No separate training data:** letter templates are generated from the same fingerspelling sign records the avatar performs (`src/recognition/templates.ts`). When a reviewer corrects a letter, recognition follows. Live hands are compared with templates using position- and size-invariant features (`features.ts`) and a nearest-template classifier with a hold-to-type filter (`classifier.ts`).
- **Scope:** only static letters (24 for ASL). Letters that need movement (J, Z) are detected from the animation data and excluded. Whole signs, movement, facial grammar and sentences are **not** recognised.
- **Accuracy:** U/V/R and M/N/S/T are close and often come back as "not sure". The templates come from unverified draft letters, so treat the output as a typing aid, not an interpreter. Check separability after editing letter data with `npx tsx scripts/check-recognition.mts` (needs the backend running).

## Roadmap (not implemented)

Full sign recognition (beyond static fingerspelling), real-time conversation, video calls, learning lessons, avatar customisation beyond the built-in looks, a public API and enterprise features are planned. They are shown in the UI as upcoming and are not available.
