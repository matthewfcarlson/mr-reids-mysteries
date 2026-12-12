# Mr. Reid's Mysteries: notes for agents

- **This is a toddler game** for a nearly-3-year-old, played together with his dad on a ROG Ally X running Bazzite. Keep it gentle, easy, fully voiced and never scary. See README.md for the architecture.
- **Weekly content:** follow AUTHORING.md exactly. Every episode must:
  - pass `tools/build.py` (build + validate);
  - pass `node tools/playtest.mjs --ep <id> --shots`;
  - get a human-style look at the screenshots before you push to `main`.
- **Pushing to `main` ships to the handheld** within the hour. The device runs `tools/validate.py --quick` before switching, so the validator must stay standard-library-only and backwards-compatible.
- **Never change an existing episode `id`.** Saves and stickers are keyed by it.
- **Engine changes (`game/`) must keep every existing episode working.** Run the full `node tools/playtest.mjs`.
- **Art is hand-written SVG** in `game/js/art/*.js`:
  - no `id`s, gradients, filters or `<text>`;
  - `#4a3428` outlines;
  - check it with `game/gallery.html`.
- **Audio:** `audio/*.ogg` is generated. Don't hand-edit manifests.
- **Device access:** `ssh mcarlson@bazzite`. The install is in `~/.local/share/mr-reid-mysteries` and its logs are `update.log` and `launch.log`. Its disk is nearly full, so keep assets small.
