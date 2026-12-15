# Mr. Reid's Mysteries

A bright, cozy detective game for a dad and a toddler to play together. Mr. Reid and his puppy Pip solve gentle little mysteries through easy, fully voiced puzzles:
- **find it:** spot the hidden things in a scene;
- **which one?:** pick the right card;
- **follow the footprints:** stamp each print along a trail;
- **count with me:** tap each thing and hear it counted;
- **tap to knock or wake:** press a door, a sleepy cat or a lamp.

Every finished episode earns a sticker for the sticker book.

New episodes are plain JSON plus pre-rendered speech, pushed to this repo each week. The handheld downloads them automatically.

## Playing
- **Controller:** use the D-pad or stick to move, **A** to choose, **Y** to hear the line again, **Start** to pause, and **B** to go back.
- **Touchscreen:** just tap things.
- **Pause menu:** switch "Talking: automatic" (lines advance on their own) to "press A for next", or go back to the mystery list.
- **Quitting:** the **Bye-bye** button quits the game, as does Steam's *Exit game*.

## How it fits together
```
game/              the engine: plain HTML/JS/CSS, no build step, runs in Chrome
  js/art/          every picture is hand-written SVG (24 characters, 100 objects, 20 scenes)
content/
  catalog.json     list of episodes (generated)
  episodes/<id>/   episode.json + audio/*.ogg + audio/manifest.json
  shared/          lines every episode uses ("Great job!", numbers…)
  voices.json      Piper TTS voices per character
tools/
  build.py         render speech (Piper TTS + ffmpeg), write manifests and the catalog, validate
  validate.py      content checker (standard library only; also runs on the handheld)
  playtest.mjs     headless-Chrome autoplay + screenshots of every puzzle
launcher/          handheld side: install.sh, launch.sh, update.sh, server.py
AUTHORING.md       how to write a new weekly episode (read this first)
```

### On the handheld (Bazzite)
`launcher/install.sh <repo-url>` installs to `~/.local/share/mr-reid-mysteries`:
- `launch.sh` is the Steam entry. It starts a tiny local web server (`server.py`, port 8787), opens Chrome full-screen (`flatpak com.google.Chrome --kiosk`, with its own profile so saves persist), and closes everything on exit.
- `update.sh` runs at launch and hourly (systemd user timer). Each run it:
  1. shallow-fetches the repo over HTTPS;
  2. extracts it to `releases/<sha>`;
  3. runs `validate.py`;
  4. only if that passes, atomically swaps the `current` symlink.

  Bad or partial content never replaces a working version, and offline launches simply use the last good release.
- Progress and stickers live in Chrome's localStorage in that profile.

### Adding content
See **AUTHORING.md**. In short:
1. Write `content/episodes/<date>-<slug>/episode.json`.
2. Run `.venv/bin/python tools/build.py`.
3. Run `node tools/playtest.mjs --ep <id> --shots` and look at the screenshots.
4. Commit and push.

### Local development
```sh
python3 -m http.server 8000      # then open http://localhost:8000/game/
# ?test=1                         auto-play everything (no audio)
# ?test=1&ep=<id>&stopAt=c2:5     freeze on a step (for screenshots)
# ?screen=menu|book|reward|chapters
# /game/gallery.html              every piece of art
```

The font is Fredoka (SIL Open Font License, `game/fonts/OFL.txt`). The voices are Piper TTS models from rhasspy/piper-voices.
