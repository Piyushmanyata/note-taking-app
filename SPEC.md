# SPEC.md — Space Notes (working title)

A minimal, single-user, local-first notes app wrapped in an ambient "notes in space" motion design. AMOLED true-black, drifting starfield, occasional comets, particles that react to typing. Every note is lightly rewritten for clarity by an LLM and deeply analyzed (mood, topics, tags, keywords) on save; results accumulate in an Analytics tab with charts. The goal: make writing thoughts down feel dopamine-inducing.

This spec is written for an AI coding agent to execute end-to-end. No exploratory wandering — build exactly what is specified.

---

## 1. Locked Decisions (do not revisit)

| Area | Decision |
|------|----------|
| Storage | Local browser only — IndexedDB. No backend, no sync, no auth. |
| LLM key | Client-side, user accepts exposure risk. Stored in `.env.local` as `VITE_OPENROUTER_API_KEY`. **Never commit the key.** SPEC references the env var only. |
| Cleanup | Light rewrite for clarity (tighten phrasing, remove filler, dedupe; preserve the user's voice and meaning). |
| Analysis | All 5 dimensions: sentiment, topics/themes, auto-tags, keyword frequency, volume & cadence. Charted over time. |
| Organization | Single infinite stream. No manual titles/categories. LLM tags behind the scenes. |
| Keystroke interactivity | Per-keystroke spark + ambient field reaction, both throttled/rAF-batched to hold 60fps. |
| Platform parity | Desktop and mobile must both feel first-class. |
| Input | Text only (no voice). |
| Search | Client-side full-text search over raw + cleaned text + tags. |
| Backup | One-click JSON export (full dump incl. analyses) + Markdown export. Manual JSON re-import. |
| Analysis timing | Async, non-blocking. Save is instant; cleanup + analysis run in background; Analytics updates when ready. |
| Stack | **Vite + React + TypeScript + Tailwind v4 + shadcn/ui + Framer Motion + HTML canvas + Recharts.** |

---

## 2. Stack & Tooling

- **Vite + React 18+ + TypeScript** (strict). Pure SPA, no SSR, no router (single page, tab-based views).
- **Tailwind CSS v4** (CSS-first config, `@theme` tokens). AMOLED-first palette.
- **shadcn/ui** (New York style, zinc base overridden to pure black) for primitives: Button, Input, Textarea, Tabs, Dialog, Tooltip, Toast/Sonner, Command (for search palette), Card, Skeleton.
- **Framer Motion** for UI motion (view transitions, micro-interactions, reduced-motion aware).
- **Raw HTML `<canvas>` + requestAnimationFrame** for the space ambient field (stars, comets, nebula, keystroke sparks). One full-viewport fixed canvas behind all UI.
- **Recharts** for analytics charts.
- **Dexie.js** as the IndexedDB wrapper (clean schema + queries).
- **lucide-react** for icons (thin, minimal).
- **sonner** for toasts (save confirmed, analysis ready, export done).
- **`import.meta.env.VITE_OPENROUTER_API_KEY`** for the key. Add `VITE_OPENROUTER_API_KEY=` placeholder line to `.env.example`; real value lives only in gitignored `.env.local`.

### Commands the agent must set up in `package.json`
- `npm run dev` — Vite dev server.
- `npm run build` — production build.
- `npm run preview` — preview built app.
- `npm run typecheck` — `tsc --noEmit`.
- `npm run lint` — eslint + tailwindcss preset (must pass with 0 errors).

`.gitignore` must include `.env.local`, `.env`, `node_modules`, `dist`, `.DS_Store`.

---

## 3. Project Structure

```
src/
  main.tsx
  App.tsx                      # Root: canvas + app shell + tab routing
  index.css                    # Tailwind v4 entry, @theme tokens, base styles
  lib/
    db.ts                      # Dexie schema + queries (notes, analyses, meta stores)
    llm.ts                     # OpenRouter client: cleanup() + analyze()
    search.ts                  # In-memory inverted index, build + query
    export.ts                  # JSON + Markdown export, JSON import
    motion.ts                  # prefers-reduced-motion + rAF scheduler helpers
    utils.ts                   # cn(), ids, timestamps
  hooks/
    useNotes.ts                # CRUD + stream subscription
    useAnalysis.ts             # async cleanup+analysis pipeline
    useCanvasScene.ts          # drives the ambient canvas (stars/comets/nebula/sparks)
    useKeystrokeField.ts       # typing-intensity signal fed to canvas
  components/
    canvas/
      SpaceCanvas.tsx          # the fixed background canvas
      scene.ts                 # scene graph: stars, comets, nebula, particles
    write/
      WriteView.tsx            # the infinite stream + composer
      Composer.tsx             # auto-expanding input, caret-aware spark emit
      NoteCard.tsx             # one entry in the stream (raw/cleaned toggle)
    analytics/
      AnalyticsView.tsx
      charts/
        SentimentLine.tsx
        TopicDonut.tsx
        CadenceBars.tsx
        WritingHeatmap.tsx
        KeywordCloud.tsx
        TagTrends.tsx
    search/
      SearchPalette.tsx        # cmd-k / ctrl-k command palette
    shell/
      TabBar.tsx
      TopBar.tsx
      SettingsMenu.tsx         # export/import, reduced-motion toggle
    ui/                        # shadcn primitives
.env.example
.env.local                     # gitignored, holds the real key
.gitignore
index.html
package.json
tsconfig.json
vite.config.ts
eslint.config.js
```

---

## 4. Data Model (IndexedDB via Dexie)

Database name: `space-notes`.

### Store: `notes`
```ts
type Note = {
  id: string;            // uuid
  rawText: string;       // exactly what the user typed, verbatim
  cleanedText: string;   // LLM light-rewrite; equals rawText until cleanup resolves
  cleanedAt?: number;    // epoch ms; null until cleanup done
  analysisId?: string;   // fk -> analyses.id; null until analysis done
  createdAt: number;     // epoch ms
  updatedAt: number;     // epoch ms
}
```
Index: `id`, `createdAt`.

### Store: `analyses`
```ts
type Analysis = {
  id: string;
  noteId: string;
  sentiment: number;            // -1..1
  mood: string;                 // short label, e.g. "focused", "anxious", "calm"
  topics: string[];             // 1..3 theme labels
  tags: string[];               // 1..5 short tags
  keywords: { term: string; weight: number }[]; // 5..10, weight 0..1
  wordCount: number;            // of cleanedText
  createdAt: number;
}
```
Index: `id`, `noteId`, `createdAt`.

### Store: `meta`
Key-value: `lastBackupAt`, `reducedMotion` (boolean, also mirrors system pref), `streamDirection` ("top" | "bottom").

---

## 5. Features

### 5.1 Write View (home)
- Single centered column, `max-w-[70ch]` desktop, full-bleed with `px-4` mobile.
- **Composer** at the top: auto-expanding `<textarea>` (use `useLayoutEffect` auto-resize). Placeholder: "what's on your mind?" (lowercase, muted).
- **Save**: `Cmd/Ctrl+Enter` or a subtle send button (appears on non-empty input). Enter inserts newline (Shift+Enter optional). On save:
  1. Persist `Note` immediately with `cleanedText = rawText`, no analysis. UI shows the new card instantly.
  2. Fire-and-forget the async pipeline (see §6). Toast: "saved".
  3. Clear composer.
- **Stream**: all notes, newest first by default. Each `NoteCard` shows `cleanedText` (or `rawText` while `cleanedAt` is null), relative timestamp, tags as subtle pills. Click a card to expand raw/cleaned toggle + delete.
- **Infinite scroll / virtualization**: use `@tanstack/react-virtual` once the stream exceeds ~200 entries to keep 60fps. (Add this dependency.)

### 5.2 Analytics View
- Grid of charts (responsive: 1 col mobile, 2 col desktop, 3 col xl).
- All charts read from the `analyses` store aggregated over all time, with a time-range selector (7d / 30d / 90d / all).
- **Sentiment timeline** (`SentimentLine`): line chart, sentiment over time, smoothed.
- **Topic distribution** (`TopicDonut`): donut of topic share for the selected range.
- **Cadence bars** (`CadenceBars`): words/day bar chart for the range.
- **Writing heatmap** (`WritingHeatmap`): GitHub-style calendar heatmap of words per day (last 12 months).
- **Keyword cloud** (`KeywordCloud`): top terms sized by cumulative weight; rising vs falling tinted differently vs previous range.
- **Tag trends** (`TagTrends`): multi-line chart of top 5 tags' frequency over time.
- Empty state: gentle "no notes yet" with a subtle starfield-only animation (no comets).

### 5.3 Search Palette
- Triggered by `Cmd/Ctrl+K` (desktop) and a search icon button (mobile).
- shadcn `Command` overlay, centered, blurred backdrop.
- Queries the in-memory inverted index (see `lib/search.ts`) over `rawText`, `cleanedText`, and `tags`. Returns ranked matches; selecting a match scrolls the Write view to that note and highlights it briefly.

### 5.4 Settings Menu
- Export JSON (downloads `space-notes-<date>.json` — full dump of `notes` + `analyses` + `meta`).
- Export Markdown (one `space-notes-<date>.md` file: each note as a section with timestamp, tags, and cleaned text).
- Import JSON (merge by `id`; confirm dialog before overwrite).
- Reduced-motion toggle (auto-detected from `prefers-reduced-motion`; user override persists in `meta`).
- Stream direction toggle (newest top / newest bottom).

---

## 6. LLM Integration (`lib/llm.ts`)

### Endpoint
`POST https://openrouter.ai/api/v1/chat/completions`

Headers:
```
Authorization: Bearer ${import.meta.env.VITE_OPENROUTER_API_KEY}
Content-Type: application/json
HTTP-Referer: <window.location.origin>
X-Title: Space Notes
```

Model: `nvidia/nemotron-3-ultra-550b-a55b:free`

### 6.1 Cleanup (Call A) — light rewrite
System prompt (exact):
```
You are a light editor for a personal notes app. Tighten phrasing, remove filler
and redundancy, fix grammar, and add minimal paragraph breaks for readability.
Preserve the author's voice, tone, and meaning exactly. Never add new information.
Return ONLY the cleaned text, no preamble, no quotes.
```
User: the raw note text.
On resolve: update `note.cleanedText`, `note.cleanedAt = Date.now()`, persist. `NoteCard` swaps from raw to cleaned with a soft crossfade (Framer Motion `AnimatePresence`).

### 6.2 Analysis (Call B) — runs after cleanup resolves
System prompt (exact):
```
You are an analyzer for a personal journal. Read the note and return STRICT JSON only,
no prose, no markdown fences. Schema:
{
  "sentiment": number,        // -1 (negative) .. 1 (positive)
  "mood": string,             // 1-2 word feeling label
  "topics": string[],         // 1..3 short theme labels, lowercase
  "tags": string[],           // 1..5 short tags, lowercase, hyphenated
  "keywords": [{ "term": string, "weight": number }] // 5..10, weight 0..1, sorted desc
}
```
User: the cleaned text.
On resolve: `JSON.parse` (validate with a zod schema — add `zod` dependency). Persist an `Analysis` row, set `note.analysisId`, persist `note`. Toast: "analysis ready". Analytics charts re-query and update.

### 6.3 Pipeline + error handling
- Both calls run async after save. Cleanup first, then analysis (analysis uses cleaned text).
- On any failure: leave `cleanedText = rawText`, `analysisId = null`. Toast (non-blocking, error variant): "cleanup failed — raw kept" / "analysis failed". Never block the UI or lose the raw note.
- Concurrency: debounce so a burst of saves doesn't fire 2N calls; queue pending notes and process sequentially with a max of 1 in-flight pair. A note edited again mid-pipeline cancels its pending work and re-queues.
- Timeout: 45s per call; abort via `AbortController`.

---

## 7. Visual & Motion Design — "Notes in space"

This is the soul of the app. Reference skills: `hyperframes-animation`, `frontend-design`, `design-taste-frontend`, `web-design-guidelines`, `tailwindcss-advanced-layouts`. Load and follow them when implementing this section.

### 7.1 Color & luminance (AMOLED)
- Background: pure `#000000` everywhere. True black, no off-black grays.
- Surface elevations: `rgba(255,255,255,0.02)` → `0.06` (glassy, never grey panels).
- Borders: `rgba(255,255,255,0.08)`.
- Text: `#F5F5F7` primary, `#A1A1AA` muted, `#71717A` faint. Notes text stays high-contrast for readability — the "not too bright" rule applies to ambient decor, never to content.
- Accents (cool, space-cold): electric cyan `#67E8F9`, soft violet `#A78BFA`, occasional ice blue `#93C5FD`.
- Comet streak accent (warm, rare): white head → amber `#FBBF24` trail.
- All decorative particles: low opacity (0.15–0.6), additive blending (`globalCompositeOperation = 'lighter'`) for glow.

### 7.2 The canvas scene (`useCanvasScene.ts` + `scene.ts`)
One fixed full-viewport `<canvas>` at `z-0`, pointer-events none, `position: fixed`. UI sits at `z-10+` above it.

Layers (all on the same canvas, drawn back-to-front):
1. **Nebula** — 2–3 large radial-gradient blobs (deep indigo/violet), opacity 0.08–0.12, slow morph (sin-driven position + radius over 30–60s cycles). Adds depth, not brightness.
2. **Starfield** — 3 parallax layers, total ~180–240 stars (cap). Each star: `{x, y, r (0.3–1.2px), layer (0/1/2), twPhase, twSpeed}`. Slow downward/diagonal drift proportional to layer. Subtle opacity twinkle (0.3–0.9 oscillation). Stars wrap around viewport edges.
3. **Ambient particle field** — ~60–120 soft particles, slow random walk, low opacity, cyan/violet. Their base velocity and brightness scale with the live typing-intensity signal from `useKeystrokeField` (idle → calm; typing → brighter + faster, decays back over ~1.5s when idle).
4. **Comets** — spawn every 15–40s (randomized, never on a fixed rhythm so it stays a dopamine surprise). A comet: bright head (`#FFFFFF`) + trailing ~30–50 particles fading white→amber, traveling diagonally across the viewport over ~1.1–1.4s, easing out. At most 1 comet on screen at a time. Comets pause when tab hidden.

### 7.3 Keystroke sparks (`useKeystrokeField.ts` + `Composer.tsx`)
- On each `keydown` in the composer (throttled to **one spark per animation frame**, not per raw event), spawn 2–4 short-lived particles at the **caret's screen position** (compute via a hidden mirror div or `textarea` `getBoundingClientRect` + selection — keep it simple, approximate is fine).
- Spark life ~350–500ms, drift outward with small random velocity, no gravity, opacity 0.5→0, additive blend, cyan/white.
- Additionally, each spark nudges the ambient field's intensity signal up slightly (decays over ~1.5s).
- **Hard cap**: total sparks + ambient particles ≤ ~400 to protect 60fps. Oldest sparks culled first.

### 7.4 UI motion (Framer Motion)
- View transitions (Write ↔ Analytics): crossfade + 8px vertical slide, 220ms, `easeOut`.
- NoteCard enter: fade + 6px slide-up, 180ms, spring-ish. Stagger by index only for the first screenful.
- Raw→cleaned swap: `AnimatePresence` crossfade, 200ms.
- Save send button: scale 0.96 on tap, 120ms.
- Search palette: backdrop blur-in 180ms; panel scale 0.98→1 + fade, 160ms `easeOut`.
- Toasts: sonner default, but tinted to the dark theme.

### 7.5 Motion rules (non-negotiable, from hyperframes ethos)
- Single rAF loop for the canvas; no per-element `setInterval`s.
- GPU-friendly only: `transform` + `opacity` for UI; on canvas, avoid per-frame allocations (reuse particle pools, no `new` in the loop).
- `prefers-reduced-motion` (or user toggle): disable comets, sparks, nebula morph, ambient velocity boost. Keep a **static** starfield (no drift, no twinkle) so the scene never goes fully dead. Respect this at runtime, not just build.
- Pause the canvas rAF loop on `document.visibilitychange` hidden; resume on visible. Also pause when the Write view is not mounted and Analytics is active? **No** — keep ambient running in Analytics too (it's the vibe), but comets may pause there to keep charts readable.
- `devicePixelRatio` clamped to max 2. Canvas resized on window resize (debounced 150ms).

---

## 8. Performance & Accessibility

- **Budget**: 60fps on a mid laptop at the canvas caps above; 60fps on mobile at reduced caps (mobile: stars ≤120, ambient ≤60, sparks cap 250).
- **Detect mobile / low-power**: cap particle counts based on `navigator.hardwareConcurrency` and `matchMedia('(pointer: coarse)')`. Be conservative.
- **a11y** (reference `accessibility` + `web-design-guidelines` skills):
  - All interactive elements keyboard-reachable, visible focus ring (cyan, 2px).
  - Search palette traps focus while open; `Esc` closes; arrow-key navigation.
  - `aria-label` on icon-only buttons; `aria-live="polite"` region for toasts.
  - Color contrast: notes text and chart labels must meet WCAG AA against black.
  - Respect `prefers-reduced-motion` as above.
  - `lang="en"` on `<html>`; semantic `<main>`, `<nav>`, `<article>` for cards.

---

## 9. Environment & Security

- `.env.example` contains:
  ```
  VITE_OPENROUTER_API_KEY=
  ```
- `.env.local` (gitignored) contains the real key, provided by the user out-of-band. **The agent must never write the literal key into any source file, spec, or commit.**
- `lib/llm.ts` reads `import.meta.env.VITE_OPENROUTER_API_KEY` once at module load and throws a clear, user-facing error if missing ("Add your OpenRouter key to .env.local — see .env.example").
- Since the app is local-only and client-side, the key is necessarily exposed in the bundle. The user has accepted this. Still: no analytics, no third-party trackers, no telemetry. The app makes exactly one external request: to `openrouter.ai` on save.

---

## 10. Skills to invoke during execution

When implementing, the agent must load and follow:
1. `frontend-design` + `design-taste-frontend` — for the overall aesthetic direction and anti-slop discipline.
2. `hyperframes-animation` — for motion rules and the canvas/UI motion system.
3. `tailwindcss-advanced-layouts` — for the responsive grid (Analytics) and centered stream layout.
4. `web-design-guidelines` + `accessibility` — for the a11y/UX audit pass.
5. `vercel-react-best-practices` — for React perf (virtualization, memoization, rAF hygiene).
6. `zod` — for validating LLM analysis JSON.

Do not invoke skills unrelated to concrete tasks in this spec.

---

## 11. Acceptance / Done Criteria

The agent is "done" when ALL of the following pass:

1. `npm install && npm run dev` starts the app at `http://localhost:5173` with no console errors.
2. `npm run typecheck` passes with 0 errors.
3. `npm run lint` passes with 0 errors.
4. `npm run build` succeeds and `dist/` is produced.
5. Manual flow (agent verifies in dev):
   - Type a note → `Cmd/Ctrl+Enter` → note appears instantly in the stream; a keystroke spark fires per key; ambient field brightens while typing.
   - Within ~30s the note's text swaps to a lightly cleaned version (crossfade); a toast says "analysis ready".
   - Analytics tab shows all 6 charts populated for the saved note.
   - `Cmd/Ctrl+K` opens search; the note is findable by any word in it.
   - Export JSON → file downloads; clear DB → Import JSON → notes restored.
   - Toggle reduced-motion in Settings → comets/sparks/nebula morph stop; static starfield remains.
   - Resize to mobile width → layout reflows; particle caps drop; 60fps holds.
6. `prefers-reduced-motion: reduce` in devtools renders the static variant.
7. No literal API key appears anywhere in `src/`, `dist/`, or git history (`grep -r "sk-or" .` returns nothing in tracked files).

---

## 12. Out of Scope (do not build)

- No backend, no auth, no multi-user, no sync, no cloud.
- No voice input / audio.
- No embeddings / semantic search (plain full-text only).
- No social, sharing, or publishing.
- No paid UI libs beyond shadcn (which is free) and the listed deps.
- No telemetry, analytics SDKs, or third-party fonts beyond a single tasteful Google Font (or system font stack) — pick one that fits the aesthetic.
- No notes editing (composer is append-only; a note, once saved, is immutable except for the LLM swap and deletion). Editing existing notes is explicitly out of scope to keep the app minimal.

---

## 13. Open notes for the implementing agent (judgment calls allowed)

- Font: choose one geometric/grotesque sans (e.g. Inter, or a more characterful one like Geist/Satoshi) at comfortable sizes for long-form reading. Keep one font, two weights max for UI, plus regular for body.
- Composer placement: top-anchored (newest at top of stream) is the default. If it reads better bottom-anchored, swap — but keep it consistent and persisted in `meta`.
- Chart theming: all Recharts styling must be dark-AMOLED-native (no default light grids, no bright axis lines). Use thin `rgba(255,255,255,0.1)` axes, no legends where a single series makes them redundant, tooltips styled to match.
- Particle tuning: the exact counts/opacity are guidance, not law — tune live until the scene feels "calm but alive" at 60fps. Never bright enough to distract from writing.
