# SPEC.md v2 — Space Notes

A sacred present-moment writing surface wrapped in an ambient "notes in space" cosmos. The AI does invisible backend labor — light cleanup, deep analysis, smart bucketing, embedding for retrieval, a learning profile — so the front page is a temple: just you, the note you're typing, and the stars. Every keystroke feels charged; every save feels like dropping a thought into a black hole. A cosmic companion (chatbot) can answer questions and reflect patterns back at you with full context of everything you've ever written here.

This spec supersedes SPEC v1 (SPEC.md preserved). Written for an AI coding agent to execute end-to-end. No exploratory wandering — build exactly what is specified, in the order specified.

---

## 0. Gap Closure (v1 → 100%) — MANDATORY PRE-WORK

Before any v2 feature work, close every gap from the v1 survey. Do not skip. Each item's done-criterion is the command or manual check listed.

### 0.1 Search palette a11y + completeness
- Replace the custom input with shadcn `Command` (install the primitive).
- Add focus trap while open; `Esc` closes; full arrow-key navigation (up/down to move, enter to select).
- Index `tags` alongside `rawText` + `cleanedText` in `lib/search.ts` (SPEC §5.3 breach today).
- Done: `npm run typecheck && npm run lint` pass; manual: open palette with `Cmd/Ctrl+K`, tab through results, arrow-navigate, Esc closes, a tag-only search returns matches.

### 0.2 Note stream virtualization
- Implement `@tanstack/react-virtual` (already a dep) in `WriteView.tsx` for the stream. Keep `NoteCard` as the virtualized row. Estimate row height by character count; use dynamic measurement (`measureElement`) for accuracy after render.
- Done: manual — seed 500 notes via a temp dev script (delete after); scroll is smooth at 60fps; `npm run build` still succeeds.

### 0.3 JSON import — merge-by-id + confirm + orphan safety
- Change import semantics from "skip duplicates" to **upsert by id**: incoming notes overwrite same-id locals; new ids are added. Show a `Dialog` (install shadcn `Dialog`) before applying: "Import N notes — M will overwrite existing, K are new. Continue?"
- Only `put` an analysis if its `noteId` was imported/merged (skip orphans in the import file).
- Done: manual — export, delete a note, import → note restored; export, edit one note in the JSON, import → confirm dialog → note overwritten; import a JSON with an analysis whose noteId isn't in the file → analysis skipped, no orphan in DB.

### 0.4 Markdown export — include tags + bucket
- Each note section in the `.md` file: `## <timestamp>` line, then `**Tags:** #a, #b` line (only if tags exist), then `**Bucket:** <label>` line (only if bucket assigned, post-v2), then the cleaned text. Keep the existing structure otherwise.
- Done: manual — export MD, open it, tags and bucket appear on notes that have them.

### 0.5 Tab-swap view transition
- Wrap Write ↔ Analytics (and new v2 tabs, see §6) swaps in a Framer Motion `AnimatePresence`: crossfade + 8px vertical slide, 220ms `easeOut`. Key the motion by the active tab id.
- Done: manual — switch tabs; motion is present and smooth; reduced-motion disables it (instant swap).

### 0.6 streamDirection — implement or remove
- Implement: add a toggle in Settings ("Newest at top" / "Newest at bottom"). Persist to `meta.streamDirection`. `WriteView` reads it and reverses the virtualized stream. Composer stays anchored top; when direction is "bottom", composer sits above the oldest note and new notes push in from the bottom with a slide-up.
- Done: manual — toggle direction, reload, order persists; new notes appear at the chosen end.

### 0.7 Settings — write `lastBackupAt`
- On any export (JSON or MD), `setMeta('lastBackupAt', Date.now())`. Surface "Last backup: <relative time>" in Settings.
- Done: manual — export, open Settings, last-backup line shows recent.

### 0.8 Install missing shadcn primitives
- Add: `Command`, `Dialog`, `Tooltip`, `Tabs`, `Input`, `Textarea`, `Card`, `Skeleton`. (Only `Button` exists today.) Use the New York style, zinc base overridden to pure black, per v1 §2.

**Gate:** §0 is complete only when all the above pass and `npm run typecheck && npm run lint && npm run build` all succeed. Commit this as a clean v1.1 baseline before touching v2.

---

## 1. Locked Decisions v2

| Area | Decision | Δ from v1 |
|------|----------|-----------|
| Storage | Local browser only — IndexedDB (Dexie). No backend, no sync, no auth. | Holds. |
| LLM key | Client-side, `VITE_OPENROUTER_API_KEY`, never committed. | Holds. |
| Note editing | **Append-only. Notes are immutable once saved** except the async LLM raw→cleaned swap and deletion. Chatbot cannot create/edit/delete notes. | Holds. |
| Embeddings | **BREACH of v1 §12.** Embeddings via OpenRouter API, vectors in IndexedDB, cosine similarity for chat retrieval. | NEW. |
| Save gesture | **`Enter` saves. `Shift+Enter` inserts a newline.** No `Cmd/Ctrl+Enter`. | CHANGED from v1 §5.1. |
| Front page | **While composing, only the composer + canvas are visible.** The note stream slides in after save. Tabs/Search/Settings live in a left-edge drawer (hover on desktop, swipe on mobile). | NEW. |
| Buckets | AI auto-categorizes notes into adaptive 3–8 personalized-but-general buckets. One subtle colored pill per note card. Drill-down in Analytics. | NEW. |
| Learning | A persistent `profile` accumulates mood baseline, recurring topics, cadence, bucket distribution. Feeds Analytics + chatbot context. | NEW. |
| Chatbot | "Cosmic companion" overlay with full-notes context via embedding retrieval. Q&A + reflection. Sessions persisted. Cannot mutate notes. | NEW. |
| Save ritual | **Black hole animation** on Enter-save (canvas-driven, ~1100ms). Reduced-motion: fade. | NEW. |
| Per-keystroke motion | Intensity-graded sparks + combo charge + rare letter-crystallize. | ENHANCED. |
| Space aesthetic | Mood-reactive nebula + pointer parallax + milestone double-comets + gravitational lensing on black hole. | ENHANCED. |
| Everything else from v1 §1 | Holds. | — |

---

## 2. Breach Accounting (explicit)

This spec breaches SPEC v1 §12 "Out of Scope" in exactly **one** place:

- **"No embeddings / semantic search" → BREACHED.** Reason: the chatbot's "all the context of my notes" promise requires recall beyond what keyword search provides at scale. Breach is scoped: embeddings are used **only** for chatbot retrieval. The `SearchPalette` (§5.3) stays keyword/inverted-index — semantic search does not replace it.

No other v1 locked constraint is breached. No backend, no sync, no auth, no note editing, no voice, no sharing, no telemetry. The app makes external calls only to `openrouter.ai` (cleanup, analysis, embedding, bucket refinement, chat — five call types, all to the same host).

**Future breach candidate (not in this spec):** a local in-browser embedding model (`@xenova/transformers`) to remove the per-note embedding API call. Noted for v3; do not build now.

---

## 3. Stack & Tooling Deltas

All v1 stack holds. Add:

- `react-markdown` + `remark-gfm` — render chatbot responses (markdown, lists, inline code). No syntax highlighting.
- shadcn primitives listed in §0.8.
- No new motion/render deps — black hole + lensing + parallax are pure canvas; chat UI uses Framer Motion + existing primitives.

Commands (`package.json`): unchanged — `dev`, `build`, `preview`, `typecheck`, `lint`.

---

## 4. Project Structure Deltas

New/changed files (v1 files hold unless noted):

```
src/
  App.tsx                      # shell rewrite: edge drawer + focus-while-composing + new tabs
  lib/
    db.ts                      # schema v2: + embeddings, buckets, profile, chats stores; notes.bucketId
    llm.ts                     # + embedNote(), chatComplete(), refineBuckets(), assignBucket()
    retrieval.ts               # NEW: cosine similarity over embeddings store, top-K query
    buckets.ts                 # NEW: bucket refinement orchestration + assignment logic
    profile.ts                 # NEW: learning-profile incremental update on analysis/bucket events
    export.ts                  # v2 dump includes embeddings/buckets/profile/chats; MD gets tags+bucket
    search.ts                  # index tags too (§0.1)
  hooks/
    useNotes.ts                # + bucketId in note type
    useAnalysis.ts             # pipeline now also fires embedNote + assignBucket; triggers profile update
    useChat.ts                 # NEW: chat session state, send message, retrieval-augmented completion
    useBuckets.ts              # NEW: subscribe to buckets, trigger refinement on threshold
    useCanvasScene.ts          # or Scene class — gains black hole, lensing, mood-nebula, parallax, milestone comets
    useKeystrokeField.ts       # intensity-graded sparks + combo charge + crystallize
  components/
    canvas/
      scene.ts                 # + BlackHole effect, lensing pass, mood-nebula, parallax, milestone double-comet
      SpaceCanvas.tsx          # exposes hooks for triggering black hole on save
    write/
      WriteView.tsx            # virtualized stream (§0.2); stream hidden while composing (§6.1)
      Composer.tsx             # Enter saves, Shift+Enter newline; triggers black hole; caret sparks v2
      NoteCard.tsx             # + bucket pill (colored, subtle)
    buckets/                   # NEW
      BucketPill.tsx           # the per-card pill
      BucketsPanel.tsx         # Analytics drill-down: list of buckets, click to filter stream
    chat/                      # NEW
      ChatOrb.tsx              # floating entry button (bottom-right, gentle pulse)
      ChatOverlay.tsx          # full-screen mobile / docked-right desktop panel
      ChatMessage.tsx          # rendered via react-markdown
      ChatInput.tsx
    shell/
      EdgeDrawer.tsx           # NEW: left-edge hover/swipe drawer holding Tabs + Search + Settings
      TabBar.tsx               # moves into EdgeDrawer
      TopBar.tsx               # removed or reduced to a single subtle hint to open the drawer
      SettingsMenu.tsx         # + Recluster now, Clear chat history, streamDirection (§0.6), lastBackupAt
    analytics/
      AnalyticsView.tsx        # + BucketsPanel + ProfilePanel
      ProfilePanel.tsx         # NEW: "Your patterns" — mood baseline, cadence, recurring topics
    search/
      SearchPalette.tsx        # shadcn Command, focus trap, arrow nav, + tag index, + bucket-label search
```

---

## 5. Data Model v2 (Dexie schema bump: v1 → v2)

All v1 stores/fields hold. Additions:

### `notes` (add field)
```ts
type Note = {
  // ...all v1 fields...
  bucketId?: string;   // fk -> buckets.id; null until bucket assignment resolves
}
```

### `embeddings` (NEW)
```ts
type Embedding = {
  id: string;          // uuid
  noteId: string;      // fk -> notes.id, unique
  vector: Float32Array; // dim depends on model (text-embedding-3-small → 1536)
  model: string;       // e.g. "text-embedding-3-small"
  dim: number;
  createdAt: number;
}
```
Index: `id`, `noteId` (unique). Stored as typed array — Dexie handles it. Cosine similarity is an O(n) scan over all rows; fine for personal scale (thousands of notes × 1536 dims ≈ low-ms).

### `buckets` (NEW)
```ts
type Bucket = {
  id: string;
  label: string;        // general-but-fitting, e.g. "Friction", "Flow", "People", "Wonder"
  description: string;  // one line the LLM writes explaining what lands here
  color: string;        // hex from the bucket palette (§7.1)
  noteIds: string[];    // members (denormalized for fast render; also authoritative source for pill)
  count: number;        // = noteIds.length, cached
  createdAt: number;
  updatedAt: number;
}
```
Index: `id`. ~3–8 rows total. `noteIds` is the membership truth; `notes.bucketId` is a convenience denormalization kept in sync by `lib/buckets.ts`.

### `profile` (NEW, singleton)
```ts
type Profile = {
  id: 'singleton';
  moodBaseline: { rollingSentiment: number; topMoods: { mood: string; count: number }[] };
  recurringTopics: { topic: string; count: number; lastSeen: number }[];
  cadencePattern: { byHour: number[]; byDow: number[] }; // 24-length, 7-length
  bucketDistribution: { bucketId: string; count: number }[];
  totals: { notes: number; words: number; streakDays: number; lastWriteAt: number };
  updatedAt: number;
}
```
Index: `id`. Updated incrementally on each analysis completion and on each bucket refinement (`lib/profile.ts`).

### `chats` (NEW)
```ts
type ChatMessage = { id: string; role: 'user' | 'assistant'; content: string; ts: number };
type Chat = {
  id: string;
  title: string;        // auto-generated from first user message (LLM one-liner) or first 40 chars
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}
```
Index: `id`, `createdAt`. Browsable from a "History" list inside the chat overlay. "New chat" starts fresh.

### `meta` (add keys)
- `lastBackupAt` (now actually written, §0.7)
- `streamDirection` (now actually used, §0.6)
- `chatModel` (optional override; default `nvidia/nemotron-3-ultra-550b-a55b:free`)
- `embeddingModel` (default `text-embedding-3-small`)

### Migration (v1 → v2)
On first load with the v1 DB present, Dexie upgrades to v2 schema (empty new stores). Then run a **backfill** (non-blocking, queue-based):
1. For every note with `cleanedText` non-empty and no embedding: fetch embedding via `embedNote()` in a sequential queue (1 in-flight, 200ms gap between calls — respect rate limits). Toast: "indexing your notes… (N/M)".
2. After embeddings backfill, run one initial `refineBuckets()` pass to populate buckets + assign `bucketId` to all existing notes.
3. Build the initial `profile` from all existing analyses.
4. Toast: "your notes are indexed".

Existing notes remain fully usable throughout backfill. If the user closes the tab mid-backfill, it resumes on next load (check for missing embeddings on startup and resume).

---

## 6. Features v2

### 6.1 Write View — the sacred surface

**Default state (not composing):** the canvas fills the viewport. Centered, a single auto-expanding `Composer` (`max-w-[70ch]` desktop, full-bleed `px-4` mobile) with the lowercase muted placeholder "what's on your mind?". No tab bar, no search, no settings visible — only a single subtle hint (a small `≡` glyph, 12px, 4% opacity, bottom-left) that the edge drawer exists. The note stream is **not visible** in this state.

**Composing state:** the composer is focused; per-keystroke motion fires (§6.3). The stream stays hidden. The canvas ambient field brightens with the combo charge. Nothing else is on screen. This is the "only the present and the note I'm typing" state.

**Edge drawer (chrome):** hover the left edge (desktop) or swipe right from the left edge (mobile) to open a drawer containing: Tabs (Write / Analytics / Chat is a floating orb, not a tab), Search (opens palette), Settings. Drawer auto-closes on selection or backdrop click. The drawer is a Framer Motion slide-in (260ms, `easeOut`, 280px wide). It exists so the chrome is reachable but never present unless summoned.

**After save:** the black hole ritual fires (§6.2). On completion, the note stream slides in from below (Framer `AnimatePresence`, 320ms, `easeOut`) and the new note card arrives at the top (or bottom, per `streamDirection`). After ~2.5s of inactivity, the stream fades back out and the composer re-centers — returning to the sacred default. Hovering or scrolling up keeps the stream visible; it only auto-hides when idle and the composer is refocused.

**Stream (when visible):** virtualized (§0.2), newest-first (or per `streamDirection`). Each `NoteCard` shows `cleanedText` (or `rawText` while `cleanedAt` is null), relative timestamp, the bucket pill (§6.4), and tags as subtle pills. Click a card to expand raw/cleaned toggle + delete. Bucket pill uses the bucket's color at low opacity with the label at small size.

### 6.2 The save ritual — black hole

Triggered the instant the user presses `Enter` (with non-empty input; `Shift+Enter` is newline, ignored here).

**Sequence (canvas-driven, ~1100ms total):**

1. **Capture (0ms):** read the composer's text + caret rect. Freeze the textarea (disable input, hide the caret). Snapshot the rendered text glyph positions (use a hidden mirror div matching the textarea's font metrics to get per-character screen positions — extend `lib/caret.ts`).
2. **Dissolve (0–300ms):** hide the textarea. At each glyph's screen position, spawn 1–2 particles inheriting a faint text-color tint. The glyphs "dissolve" into particles. Framer Motion fades the textarea's wrapper to 0 simultaneously.
3. **Singularity (200–900ms):** a black hole opens at the horizontal center of the composer, vertically at the composer's mid-line:
   - Event horizon: a pure-black circle growing from 0 → ~140px radius, with a thin bright ring (cyan→white) at its edge, easing out.
   - The dissolved particles spiral inward (procedural orbit + radial pull, accelerating), shrinking and brightening as they fall in. Additive blend.
   - **Gravitational lensing:** the starfield behind the black hole is distorted — stars within ~220px of the singularity are radially displaced outward and their positions curve around the event horizon. Implement as a per-star displacement in the render pass (offset = direction-from-singularity × `f(radius)` where `f` peaks at the horizon and falls off outside). No shader needed — pure canvas, cheap because the star count is capped.
   - A subtle screen-wide dim (a radial vignette darkening from the singularity outward, ~6% max) for weight.
4. **Collapse (900–1100ms):** the black hole shrinks to nothing (220ms, `easeIn`), the lensing relaxes, the dim lifts. A single bright cyan point flashes at the collapse point (one frame, additive) — the "saved" mark.
5. **Arrival (1000–1320ms, overlapping):** the note stream slides in; the new `NoteCard` materializes at the stream head with a soft arrival glow (a 320ms cyan bloom behind the card that fades out). The card shows `rawText` at this point.

The cleaned-text swap (raw→cleaned crossfade, 200ms Framer `AnimatePresence`) happens later, whenever the async cleanup resolves (~10–30s), exactly as v1 §6.1. The black hole is the **save** ritual, not the clean ritual — the AI's quiet work arrives on its own time.

**Reduced motion:** skip the entire ritual. Composer fades out (160ms), note card fades in at the stream head (160ms). No black hole, no particles, no lensing. The "saved" toast (sonner) still fires.

**Concurrency guard:** do not freeze input. The ritual runs on the canvas while a fresh composer is instantly mounted in place of the frozen one. The 1100ms is visual-only; typing the next thought is never blocked. The frozen composer's particles continue their spiral independently. This is the seamless feel.

**Pause on hidden tab:** if the tab is hidden mid-ritual, freeze the animation at the current frame and resume on visibility (don't fast-forward — the ritual is a moment, not a delay).

### 6.3 Per-keystroke motion v2

Replaces v1 §7.3. On each `keydown` in the composer (throttled to one spark-batch per animation frame):

- **Intensity grading by key:**
  - Vowels + common consonants (e, t, a, o, i, n, s, h, r): 1–2 small sparks, low brightness.
  - Less common letters: 2–3 sparks, medium.
  - Punctuation / digits: 3–5 sparks, brighter, slightly larger radius.
  - Space: a soft expanding ring pulse at the caret (one ring, 200ms life, cyan, additive), no sparks.
  - `Enter` → save ritual (not a spark).
  - `Shift+Enter` (newline) → a tiny vertical cyan line-glimmer at the caret (subtle acknowledgment).
- **Combo charge:** consecutive keystrokes within 400ms increment a charge value (0→1). Charge visibly:
  - Brightens the ambient particle field (scales the typing-intensity signal from `useKeystrokeField`).
  - Adds a faint cyan aura around the composer (a CSS `box-shadow`-like glow on the composer wrapper, opacity = `charge × 0.12`, blurred).
  - At charge = 1 (sustained typing for ~6s), the aura stabilizes and a very subtle vignette brightens at the screen edges — "you're in the flow."
  - Charge decays over 1.2s of no keystrokes, fading all the above back to calm.
- **Letter crystallize (rare flourish):** on 5% of keystrokes (random, never two in a row, never on space/punctuation), the typed glyph appears as a faint outlined letterform at the caret position (rendered to an offscreen canvas, drawn as a particle stamp), holds for 250ms, then shatters into 6–10 particles that drift outward. Delightful because rare.
- **Caps (unchanged from v1):** total sparks + ambient particles ≤ 400 (desktop) / 250 (mobile). Oldest culled first. Crystallize particles count against the cap.

All motion is GPU-friendly: canvas uses `transform`-equivalent ops (no per-frame `new`; reuse pools). The composer aura is a CSS opacity transition, not a per-frame layout.

### 6.4 Smart Buckets — auto-categorization that learns

**What buckets are:** 3–8 emergent themes derived from your actual notes. Labels are *general enough to recur* but *personal because they emerge from your content* — e.g. "Friction", "Flow", "People", "Work", "Body", "Money", "Wonder", "Static". Not "Tuesday meeting notes" (too specific), not "Thoughts" (too generic).

**Refinement (the learning step):** runs when (a) a new note is saved and the unbucketed-note count crosses the threshold (default 10), OR (b) the user clicks "Recluster now" in Settings, OR (c) on initial migration backfill.

`lib/buckets.ts` → `refineBuckets()`:
1. Gather all notes' analyses (tags, topics, keywords, sentiment, mood, cleanedText truncated to 200 chars).
2. LLM call (Call D, §7.4) with the current bucket set (if any) + all note analyses. System prompt instructs: produce 3–8 buckets; reuse existing labels where they still fit, evolve them where the content has shifted, merge buckets that have converged, split buckets that have diverged; each bucket gets a general-but-fitting label, a one-line description, and the list of noteIds belonging to it; every note must belong to exactly one bucket.
3. Validate with a zod schema. Persist each bucket (upsert by id; reuse existing ids for carried-over buckets so colors stay stable). Update `notes.bucketId` for each member. Update `profile.bucketDistribution`. Update `updatedAt`.
4. Toast: "buckets refreshed" (non-blocking; if the user is composing, suppress the toast and show a subtle status dot in the edge drawer instead).

**Assignment for new notes (between refinements):** on analysis completion (Call B resolves), fire Call E (§7.5) `assignBucket()`: given the new note's analysis + the current bucket set, return the single best bucket id OR `"new"`. If `"new"`, increment a counter; if it crosses the threshold, trigger `refineBuckets()` early. Otherwise set `note.bucketId` and update the bucket's `noteIds` + `count`.

**Bucket palette (§8.1):** each bucket gets a color from a fixed space-toned set so colors are stable across reclusters. The set: cyan `#67E8F9`, violet `#A78BFA`, ice `#93C5FD`, rose `#F472B6`, emerald `#6EE7B7`, amber `#FBBF24`, magenta `#E879F9`, slate `#94A3B8`. Refinement preserves existing bucket→color mappings for carried buckets; new buckets pick the next unused color.

**Surfacing (per your decision):**
- `BucketPill` on each `NoteCard`: the bucket label at 11px, in the bucket color, on a `rgba(color, 0.08)` chip with a `rgba(color, 0.2)` border. Small, subtle, scannable.
- `BucketsPanel` in Analytics: a grid of bucket cards (label, description, count, color bar). Click a bucket → filters the Write stream to that bucket (stream slides in, scoped). A "all notes" chip clears the filter.
- Buckets are NOT surfaced on the front page beyond the per-card pill (sacred-surface rule).

### 6.5 Cosmic Companion — chatbot

**Entry:** a floating `ChatOrb` bottom-right of the viewport — a 48px circle, space-themed (a tiny radial gradient with a slow rotating ring, like a quiet planet), 60% opacity, gentle 4s pulse. Hover (desktop) / tap (mobile) → scales to 110% + 100% opacity. Click → opens `ChatOverlay`.

The orb is the *only* chrome present on the sacred front page besides the composer and the edge-drawer hint. It does not appear while the black hole ritual is running (hidden during the 1100ms, returns after).

**Overlay:**
- Desktop: a docked panel on the right, 480px wide, full height, slides in from the right (Framer, 260ms `easeOut`). Backdrop is a subtle blur over the canvas (not over the whole app — the canvas stays alive behind).
- Mobile: full-screen panel, slides up (260ms).
- Top of panel: chat title (auto), a "New chat" button (ghost), a "History" button (toggles a list of past `chats`), and a close button.
- Middle: scrollable message list. User messages right-aligned in a subtle surface bubble; assistant messages left-aligned, rendered with `react-markdown` (no card chrome — just the text, like reading a letter). Auto-scroll to bottom on new message.
- Bottom: `ChatInput` — a growing textarea, `Enter` sends, `Shift+Enter` newline (consistent with the composer). A subtle send button appears on non-empty.
- `Esc` or backdrop click closes. Focus trapped while open.

**Retrieval (`lib/retrieval.ts`):**
1. Embed the user's message via `embedNote()` (reuse the embedding call with the message text).
2. Cosine similarity over all rows in `embeddings` store → top-K (K=10) note ids.
3. Fetch those notes' `cleanedText` (or `rawText` if not yet cleaned), `createdAt` (as relative time + ISO date), `tags`, `bucketLabel`.
4. Build the context block: a list of "Note <date> [bucket] (#tag, #tag): <text up to 400 chars>" entries, most similar first.
5. Cap total context to ~6000 tokens (truncate the list, not individual notes — keep whole notes, drop the lowest-ranked).

**Chat completion (Call C, §7.3):**
- System prompt (exact): "You are the user's quiet thinking partner. You have access to excerpts from their past notes (provided below as context). Speak plainly and briefly, in second person. Reflect patterns, answer questions, surface connections between notes. Never invent notes that aren't in the context — if you're unsure whether something was written, say so. You cannot create, edit, or delete notes. Markdown is allowed."
- Then the profile snapshot: a short factual preamble built from `profile` — "The user has written N notes (M words). Their mood baseline over the last 30 days is <trend>. They write most on <day/hour>. Their recurring topics are <…>. Current buckets: <list>."
- Then the retrieved notes context block.
- Then the conversation history (this session's messages; if it exceeds ~8000 tokens, drop the oldest — keep last 8 turns).
- Then the user's new message.
- Stream the response (OpenRouter SSE streaming — render tokens as they arrive via `react-markdown` in a streaming-friendly way — append to the last assistant message).

**Session persistence:** on first user message, create a `Chat` row. Append each user + assistant message as they complete. Title is auto-generated: on the first assistant reply, use the first 40 chars of the first user message (cheap path). "History" shows past chats sorted by `updatedAt` desc; selecting one loads it.

**Scope guardrails:**
- Chatbot cannot create/edit/delete notes (enforced in UI — no such affordances exist in the overlay).
- If the user asks the chatbot to "remember" something, it responds that it can't — the journal is the memory.
- No tool calling / function calling. Pure text in, text out, retrieval-augmented.

### 6.6 Learning profile

`lib/profile.ts` exposes `updateProfileOnAnalysis(analysis, note)` and `updateProfileOnBuckets()`:

- **On each analysis completion (incremental, cheap):**
  - `moodBaseline.rollingSentiment`: exponential moving average (α=0.1) of `analysis.sentiment`.
  - `moodBaseline.topMoods`: increment count for `analysis.mood`; keep top 6.
  - `recurringTopics`: increment count for each topic; set `lastSeen`; prune topics not seen in 90 days and below count 3.
  - `cadencePattern`: increment `byHour[new Date(note.createdAt).getHours()]` and `byDow[.getDay()]`.
  - `totals.notes++`, `totals.words += analysis.wordCount`, `totals.lastWriteAt = note.createdAt`, recompute `streakDays` from the set of note dates.
- **On each bucket refinement:**
  - Recompute `bucketDistribution` from current buckets' counts.
- **Surfacing:**
  - `ProfilePanel` in Analytics: mood trend (a small sparkline), top moods (chips sized by count), cadence (a 7×24 heatmap mini), recurring topics (chips), bucket distribution (a stacked bar), totals (numbers). All read-only.
  - Fed into chatbot context (§6.5).
  - Never shown on the front page.

### 6.7 Enhanced space aesthetic

All additions are canvas-side, in the single rAF loop, respecting the §8.6 motion rules.

- **Mood-reactive nebula:** the 2–3 nebula blobs' hue shifts based on `profile.moodBaseline.rollingSentiment` over the last 7 days (recomputed on profile update, not per-frame). Sentiment > 0.2 → cyan/indigo bias. < −0.2 → violet/magenta bias. Otherwise deep indigo. Blend smoothly toward the target hue (lerp in the render pass). Subtle — this is ambiance, not a mood ring. Never announce it.
- **Pointer parallax:** starfield layers displace based on pointer position (desktop) / device orientation (mobile, if `DeviceOrientationEvent` permission granted; skip silently if denied). Far layer: up to 8px; mid: 14px; near: 20px. Displacement is `pointerOffsetFromCenter × layerFactor × smallConstant`. Eased toward target (lerp 0.08/frame) so it glides, doesn't snap. On mobile without orientation, skip.
- **Milestone double-comets:** every 25 notes saved (tracked via `profile.totals.notes` at save time), fire a rare double-comet — two parallel streaks, ~80px apart, same direction, white heads with amber trails, ~1.6s duration. No more than one double-comet per 30s. Not announced in UI anywhere — it's a quiet celebration you notice or don't.
- **Gravitational lensing:** used in the black hole ritual (§6.2). Not used elsewhere.
- **Comet tweaks (v1 refinement):** comets now occasionally (20% chance) leave a very faint persistent trail that fades over ~3s (a few particles with long life, low opacity) — adds a "wrote something, a comet passed and left a trace" serendipity.

### 6.8 v1 features carried forward (with v2 adjustments)

- **Search palette (§5.3 v1):** now shadcn `Command`, focus-trapped, arrow-nav, indexes tags + bucket labels (§0.1). Selecting a result scrolls the (newly un-hidden) Write stream to that note and highlights it briefly (a 1.2s cyan bloom behind the card).
- **Analytics (§5.2 v1):** keep all 6 charts. Add `BucketsPanel` (§6.4) and `ProfilePanel` (§6.6) as two new grid cells. Range selector stays and now also scopes the profile snapshot shown in the panel.
- **Settings (§5.4 v1):** export/import (now v2-complete — includes embeddings/buckets/profile/chats in JSON, tags+bucket in MD), reduced-motion toggle, streamDirection toggle (§0.6), lastBackupAt display (§0.7). Add: "Recluster buckets now" button, "Clear chat history" button (with confirm), optional "Chat model" override field, optional "Embedding model" override field.
- **Export/import v2:** JSON dump is the full Dexie contents (all 6 stores). Import upserts by id across all stores with a single confirm dialog: "Import will add N new and overwrite M existing items across notes, analyses, embeddings, buckets, profile, chats. Continue?" Orphan-analyses/embeddings (whose noteId isn't in the file) are skipped.

---

## 7. LLM Integration v2 (`lib/llm.ts`)

Same endpoint, headers, model (default), and key handling as v1 §6. All new calls go to the same `openrouter.ai/api/v1` host. Six call types now:

### 7.1 Call A — cleanup (unchanged from v1 §6.1)
Light rewrite. System prompt and behavior identical to v1.

### 7.2 Call B — analysis (unchanged from v1 §6.2)
Strict JSON analysis with zod validation. Identical to v1. On resolve: persist `Analysis`, set `note.analysisId`, then **trigger** `updateProfileOnAnalysis()` and `assignBucket()` (Call E).

### 7.3 Call C — chat completion (NEW)
`POST /chat/completions` with `stream: true`. System prompt + profile snapshot + retrieved context + history + user message (per §6.5). Parse SSE stream, append tokens to the in-flight assistant message. 60s timeout. On error: surface an error bubble in the chat ("connection issue — try again"), never crash the overlay. No zod validation (free text).

### 7.4 Call D — bucket refinement (NEW)
System prompt (exact):
```
You are a clustering engine for a personal journal. You will receive the current
buckets (if any) and a JSON array of note analyses (each with tags, topics,
keywords, sentiment, mood, and a truncated cleaned text). Produce 3–8 buckets
that group the notes into emergent, recurring themes.

Rules:
- Labels must be GENERAL enough to recur across future notes but PERSONAL enough
  to fit this user's actual content. Think "Friction", "Flow", "People", "Wonder",
  not "Tuesday meeting", not "Thoughts".
- Reuse existing bucket labels where they still fit. Evolve them where the content
  has shifted. Merge buckets that converged. Split buckets that diverged.
- Every note must belong to EXACTLY one bucket.
- Return STRICT JSON only, no prose, no markdown fences. Schema:
{
  "buckets": [
    {
      "label": string,
      "description": string,        // one line, what lands here
      "noteIds": string[]           // members
    }
  ]
}
```
User: `{ currentBuckets: [...], notes: [{ id, tags, topics, keywords, sentiment, mood, text }] }`. Validate with zod. Timeout 60s. On failure: leave buckets unchanged, toast "couldn't refresh buckets — will retry next save".

### 7.5 Call E — bucket assignment (NEW)
System prompt (exact):
```
You assign a single note to one of the user's existing buckets. Given the note's
analysis and the current bucket set (label + description), return the id of the
single best-fitting bucket, or "new" if no existing bucket fits and a new one is
warranted. Return STRICT JSON only: { "bucketId": string }
```
User: `{ buckets: [{ id, label, description }], analysis: { tags, topics, keywords, sentiment, mood, text } }`. Zod-validate. Timeout 20s. On failure: leave `note.bucketId` null (the next refinement will pick it up).

### 7.6 Call F — embedding (NEW)
`POST /embeddings` with `{ model: "text-embedding-3-small", input: <cleanedText or rawText> }`. Headers same as chat (Authorization, HTTP-Referer, X-Title). Response: `{ data: [{ embedding: number[] }] }`. Store as `Float32Array` in the `embeddings` store. Timeout 30s. On failure: leave a tombstone so backfill retries on next startup; the chatbot simply won't retrieve that note until it's embedded. Never block save.

### 7.7 Pipeline + error handling (v2)

Save → persist `Note` (rawText as cleanedText) → UI: black hole ritual → fire-and-forget pipeline, **sequentially per note, max 1 in-flight bundle**:
1. Call A (cleanup) → update cleanedText.
2. Call B (analysis) → persist Analysis.
3. Call F (embedding, on cleanedText) → persist Embedding.
4. Call E (assignBucket) → set note.bucketId.
5. `updateProfileOnAnalysis()`.
6. If unbucketed count ≥ threshold → Call D (refineBuckets) → `updateProfileOnBuckets()`.

Steps 1–5 are sequential (each depends on the prior's output). Step 6 runs after 4 only if triggered. Any failure in steps 1–5: leave the prior step's result, toast the specific error, never block UI. The user always sees their raw note and the black hole ritual always completes.

**Rate-limit courtesy:** 200ms gap between any two OpenRouter calls in the queue (the queue is global, not per-note). The backfill respects this too.

---

## 8. Visual & Motion Design v2

v1 §7 holds except where superseded below.

### 8.1 Color (additions)
- Bucket palette (§6.4): cyan, violet, ice, rose, emerald, amber, magenta, slate — all at low opacity for pills (bg `rgba(color, 0.08)`, border `rgba(color, 0.2)`, text `color` at ~80%).
- Chat orb: cyan radial gradient on a dark base.
- Black hole event horizon ring: cyan → white gradient.

### 8.2 Canvas scene (additions to v1 §7.2)
- Mood-reactive nebula (§6.7).
- Pointer parallax (§6.7).
- Milestone double-comets (§6.7).
- Gravitational lensing during black hole (§6.2).
- Comet persistent-trail chance (§6.7).
- All other layers (starfield, ambient particle field, comets) hold from v1.

### 8.3 Black hole ritual (§6.2) — the marquee motion piece
Canvas-driven, ~1100ms, with Framer Motion for the textarea fade + note card arrival. Reduced-motion: fade fallback. See §6.2 for full choreography.

### 8.4 Per-keystroke motion (§6.3) — replaces v1 §7.3
Intensity grading + combo charge + rare letter crystallize. See §6.3.

### 8.5 UI motion (additions to v1 §7.4)
- Edge drawer: slide-in 260ms `easeOut`, 280px.
- Stream reveal after save: slide-up + fade 320ms `easeOut`.
- Stream auto-hide on idle: fade-out 240ms (only when composer refocuses).
- Chat overlay: desktop right-dock slide 260ms; mobile full-screen slide-up 260ms.
- Chat orb: hidden during black hole ritual (fade 120ms out, fade 200ms back in after).
- Bucket pill: subtle scale-in on note card mount (100ms, `easeOut`).
- Tab swap: crossfade + 8px slide 220ms (§0.5).
- All v1 micro-interactions (card enter, raw→cleaned crossfade, save button, search palette, toasts) hold.

### 8.6 Motion rules (non-negotiable — v1 §7.5 holds + additions)
- Single rAF loop for ALL canvas work including black hole + lensing + parallax. No per-effect `setInterval`s.
- Black hole particles come from the same pool as sparks (cap still 400/250). During the ritual, ambient particles are temporarily drawn toward the singularity (their velocity gets a radial pull component for the ritual duration) — reuses existing particles, no new allocation burst.
- Lensing is a per-star displacement in the existing star render pass — no separate pass.
- `prefers-reduced-motion`: black hole → fade; sparks → off; combo charge aura → off; crystallize → off; nebula mood → hold (color is fine, motion off); parallax → off; milestone comets → off; comet persistent trails → off. Starfield static. Ritual still completes (save still happens) — only the visual is reduced.

---

## 9. Performance & Accessibility v2

### Performance
- 60fps budget holds (v1 §8). New costs:
  - Black hole ritual: 1100ms of heavier canvas work. Profile it; the particle count during ritual is capped (spiral reuses ambient pool). Lensing is O(stars) per frame — fine at the 240-star cap.
  - Chat overlay: rendering markdown is cheap; streaming token append should use a ref-based append, not re-render the whole list per token (throttle React re-renders to ~30fps during streaming via a rAF-batched state update).
  - Embedding storage: ~6MB per 1000 notes (1536-dim Float32). IndexedDB handles it. Cosine scan: <10ms at 5000 notes. Fine.
- Mobile caps (v1 §8): stars ≤120, ambient ≤60, sparks ≤250. Black hole ritual on mobile: reduce event horizon max radius to ~90px, lensing radius to ~160px. Double-comets disabled on mobile (one comet only).
- Backfill: never blocks UI; runs in the queue with 200ms gaps. Progress toast is non-blocking.

### Accessibility
- v1 §8 a11y holds.
- Edge drawer: keyboard reachable (a focusable `≡` hint button at a stable location, not just hover); opens with `Tab` to it + `Enter`; closes with `Esc`.
- Chat orb: keyboard reachable (it's a `<button>` with `aria-label="Open chat"`); opens with `Enter`; overlay traps focus; `Esc` closes.
- Chat messages: `role="log"` `aria-live="polite"` on the message list so screen readers announce streamed assistant tokens (throttle announcements — announce on sentence boundaries, not every token).
- Bucket pill: `aria-label` includes "bucket: <label>".
- Black hole ritual: purely decorative — `aria-hidden` on the canvas. The save is confirmed via the sonner toast (audible) and the note card arriving (a live-region announcement "note saved").
- Reduced-motion: per §8.6.
- All new interactive elements get visible cyan 2px focus rings.

---

## 10. Environment & Security v2

- `.env.example`: unchanged (`VITE_OPENROUTER_API_KEY=`).
- `.env.local`: unchanged (gitignored, real key).
- `lib/llm.ts`: still reads the key once at module load, throws clear error if missing. Now serves all 6 call types.
- The app now makes up to 6 external call types, all to `openrouter.ai`: chat, embeddings, cleanup, analysis, bucket-refine, bucket-assign. Still no other hosts. Still no analytics, no telemetry, no third-party trackers.
- Key exposure: unchanged — client-side, user accepts. Never write the literal key into any source file, spec, or commit.
- Chat history is local-only and may contain sensitive reflection. The "Clear chat history" button in Settings wipes the `chats` store (with confirm).

---

## 11. Skills to invoke during execution

1. `frontend-design` + `design-taste-frontend` — sacred-surface discipline, black hole ritual aesthetics, chat overlay polish, anti-slop.
2. `hyperframes-animation` — motion rules for the black hole, lensing, combo charge, crystallize, view transitions.
3. `tailwindcss-advanced-layouts` — edge drawer, chat overlay docking, Analytics grid with new cells.
4. `web-design-guidelines` + `accessibility` — a11y pass on edge drawer, chat orb/overlay, bucket pill, focus management.
5. `vercel-react-best-practices` — streaming chat render perf, virtualization, rAF hygiene, memoization.
6. `zod` — validation for Call B (analysis), Call D (refineBuckets), Call E (assignBucket).
7. `webapp-testing` — manual-flow verification in §12 (black hole ritual, chat retrieval, bucket recluster, reduced-motion fallback).

Do not invoke skills unrelated to concrete tasks in this spec.

---

## 12. Acceptance / Done Criteria v2

The agent is "done" when ALL pass:

1. §0 gate: all v1 gaps closed; `npm run typecheck && npm run lint && npm run build` pass on the v1.1 baseline.
2. `npm install && npm run dev` starts the app at `http://localhost:5173` with no console errors.
3. `npm run typecheck`, `npm run lint`, `npm run build` all pass with 0 errors on the full v2.
4. Manual flow (agent verifies in dev):
   - **Sacred surface:** on load, only the composer + canvas are visible. No tabs, no stream, no chrome except the edge-drawer hint and the chat orb.
   - **Typing feel:** type a note — per-keystroke sparks fire with intensity grading; sustained typing builds the combo aura; a rare letter crystallize appears; space fires a ring pulse.
   - **Save ritual:** press `Enter` — black hole opens, text dissolves into particles that spiral in, lensing distorts the starfield, black hole collapses, note arrives in the stream with a cyan bloom. `Shift+Enter` inserts a newline (no save). Stream slides in after the ritual.
   - **Async clean:** within ~30s the note's text crossfades to the cleaned version; toast "analysis ready".
   - **Bucket:** within the async pipeline, the note gets a bucket pill (or after 10 unbucketed notes, a recluster fires and pills appear). Note card shows the colored bucket pill.
   - **Profile:** Analytics → ProfilePanel shows mood trend, top moods, cadence heatmap, recurring topics, bucket distribution, totals.
   - **Chat:** click the orb → overlay opens. Ask "what have I been writing about?" → response references actual notes (verified by the context containing real note text). Ask "patterns in my mood this week?" → response uses the profile snapshot. `Esc` closes. Reopen → previous chat is in History.
   - **Search:** `Cmd/Ctrl+K` (or edge drawer) → palette opens with focus trap + arrow nav; search by a tag and by a bucket label → matches return.
   - **Export/import v2:** export JSON → file contains all 6 stores. Clear DB → import → confirm dialog → everything restored (notes, analyses, embeddings, buckets, profile, chats). Export MD → tags + bucket appear per note.
   - **Reduced motion:** toggle in Settings (or devtools `prefers-reduced-motion: reduce`) → black hole becomes a fade; sparks/aura/crystallize off; parallax off; milestone comets off; starfield static. Save still works.
   - **Edge drawer:** hover left edge (desktop) / swipe right (mobile) → drawer opens with Tabs/Search/Settings. Select → drawer closes.
   - **streamDirection:** toggle in Settings → stream order flips on reload.
   - **Mobile:** resize to mobile width → composer full-bleed; chat overlay goes full-screen; particle caps drop; ritual uses mobile radii; 60fps holds.
   - **Migration:** with a v1 DB present (notes + analyses, no embeddings), load the v2 build → backfill toast appears → embeddings + buckets + profile populate without blocking UI; existing notes usable throughout.
5. `prefers-reduced-motion: reduce` in devtools renders all the static variants.
6. No literal API key in `src/`, `dist/`, or git history (`grep -r "sk-or" .` returns nothing in tracked files).
7. No per-frame allocations in the canvas rAF loop (audit `scene.ts` — no `new` in the hot path; particle pools reused).

---

## 13. Out of Scope v2 (do not build)

- No backend, no auth, no multi-user, no sync, no cloud.
- No voice input / audio.
- No semantic search in the `SearchPalette` (keyword/inverted-index only; embeddings are for chat retrieval only).
- No note editing (append-only holds; chatbot cannot mutate notes).
- No social, sharing, or publishing.
- No telemetry, analytics SDKs, or third-party fonts beyond the one chosen in v1.
- No local in-browser embedding model (OpenRouter API for now; transformers.js is a v3 candidate).
- No chatbot tool-calling / function-calling (pure text + retrieval).
- No chatbot memory across sessions beyond what's persisted in the `chats` store (no separate long-term memory store; the notes ARE the memory).
- No paid UI libs beyond shadcn and the listed deps.

---

## 14. Open notes for the implementing agent (judgment calls allowed)

- Black hole timing: the 1100ms is a target — tune live until it feels "weighty but not slow." Never longer than 1400ms.
- Combo aura opacity: tune until it reads as "the page is warming up around you" not "there's a glowing box."
- Bucket count: 3–8 is the range; if the LLM consistently returns 8, consider tightening the prompt toward fewer — more buckets = less meaning per bucket.
- Chat context window: 6000 tokens for retrieved notes is a starting point; if responses feel under-informed, raise to 8000; if they feel slow, drop to 4000.
- Crystallize frequency: 5% is a starting point — if it feels gimmicky after a day of use, drop to 3%; if it feels rare-to-the-point-of-confusing, raise to 8%.
- The edge-drawer hint glyph: keep it nearly invisible (4% opacity) — discoverability is a feature here, not a bug. The user asked for clean AF; the drawer is there when they reach for it.
