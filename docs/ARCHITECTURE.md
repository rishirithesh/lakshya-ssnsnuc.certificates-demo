# Architecture

## Why no database

The MVP scope (see the project's PRD) explicitly excludes accounts, a
database, and cloud storage. Instead:

- Each **project** is a single JSON file at `backend/storage/projects/<id>.json`,
  containing the template reference, the list of canvas elements, and the
  imported CSV rows.
- Each **template** and uploaded **asset** (signature, logo) is a plain file
  under `backend/storage/templates/<project_id>/`.
- Each **generation job** writes its output under
  `backend/storage/generated/<project_id>/<job_id>/`.

This keeps the whole backend backup-able by copying a folder, and makes the
self-hosting story trivial: one Docker volume, zero migrations.

At the scale this tool targets (a few hundred projects per deployment, each
with up to a few thousand participants), flat-file JSON reads/writes are not
a bottleneck — the actual work is image compositing, which is CPU-bound
regardless of where the data lives.

## Coordinate system

Canvas elements store `x`, `y`, `width`, `height`, and `rotation` in the
**same pixel space as the uploaded template's natural resolution** — not in
some normalized 0–1 range, and not in on-screen editor pixels.

The frontend's `Canvas` component sets the Konva `Stage`'s `scaleX`/`scaleY`
to fit the template into the available viewport, and every child element is
given its natural-resolution coordinates directly. Konva handles the visual
scaling. This means:

- The editor's rendering and the backend's final rendering never need to
  agree on a separate scaling factor — they both just use the numbers
  stored on the element.
- Zooming the editor is "free" (just change the stage scale); no coordinate
  conversion is needed anywhere else.

Rotation is applied around each element's **center**, not its top-left
corner — both the Konva editor (via a `Group` with a center offset) and the
backend renderer (via a padded transparent layer that's rotated then pasted)
implement this the same way, so what you see in the editor matches the
final output.

## Rendering pipeline

1. `render_engine.render_certificate()` opens the template PNG with Pillow
   and composites elements onto it in `z_index` order.
2. Text elements are drawn onto a separate transparent RGBA layer sized to
   the element's bounding box (plus rotation padding), word-wrapped to the
   element's width, then rotated and alpha-composited onto the base image.
   Drawing onto a separate layer — rather than directly onto the base
   image — is what makes clean rotation possible without clipping.
3. Image/signature/logo elements resolve either a fixed uploaded asset or a
   per-row placeholder (e.g. `{{photo}}` resolving to a filename column),
   then resize and alpha-composite the same way.
4. `image_to_pdf_bytes()` wraps the finished RGBA image into a single
   full-page PDF sized to the image's pixel dimensions at 96 DPI, using
   ReportLab.
5. For bulk jobs, `generation_service.run_generation_job()` repeats this per
   CSV row and streams results into a `zipfile.ZipFile` — chosen over
   writing-then-zipping-after because it avoids holding N files on disk
   simultaneously for large batches.

## Placeholder resolution

`{{name}}`-style tokens are matched with a single regex
(`\{\{\s*([a-zA-Z0-9_]+)\s*\}\}`) used consistently in three places:

- `csv_service.extract_placeholders()` — scans element content to find
  which placeholders a design uses, for the "unmapped placeholder" warning
  shown after CSV import.
- `render_engine.resolve_placeholders()` — the actual per-row substitution
  at generation time.
- The frontend's editor canvas resolves placeholders locally (against the
  first imported CSV row, or `[bracketed]` stand-ins if no CSV is
  imported yet) purely for live WYSIWYG display — this never touches the
  backend and has no effect on generation.

CSV column headers are normalized to snake_case
(`csv_service._normalize_column`) so `"Full Name"` and `{{full_name}}` match
without the organizer needing to rename spreadsheet columns.

## Frontend state

Editor state lives in a single Zustand store (`lib/store.ts`). The one
subtlety worth documenting: **undo/redo snapshots are captured at the start
of a gesture, not the end.**

A naive implementation that pushes a history entry every time an element
changes would mean "undo" after a drag only reverts the last few pixels of
movement, not the whole drag — because by the time you call the commit
handler, the "current" state already reflects the live-updated position.

Instead, `updateElementLive()` captures a `pendingSnapshot` on the *first*
call of a gesture (drag move, resize, or a burst of typing) and ignores
subsequent calls; `endEdit()` — called once, on drag end / transform end /
blur — pushes that pre-gesture snapshot onto the undo stack and clears it.
This makes a single Ctrl+Z revert an entire drag, resize, or edit in one
step, matching what people expect from a design tool.

## Why React Konva

The PRD calls for drag, resize, and rotate on arbitrary text/image
elements over a background image, with pixel-accurate output matching a
server-side renderer. Konva's retained-mode canvas model (vs. plain SVG or
raw `<canvas>` imperative code) gives transform handles, hit-testing, and
layering for free via `Transformer`, while still letting the backend own
the actual pixel output — the frontend canvas is a faithful *preview*, not
the thing that generates final certificates.
