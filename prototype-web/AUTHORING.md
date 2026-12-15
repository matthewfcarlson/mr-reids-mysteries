# Writing a new Mr. Reid's Mysteries episode

This guide is for whoever adds the weekly episode, usually an AI agent. Read all of it before you write anything.

## Who it's for
A dad and his **almost-3-year-old** son play together on a handheld, using the touchscreen or a controller. The boy can't read, so **every word is spoken aloud**, and the captions are only there for the parent.

The tone is bright, happy, gentle, silly and warm. Nobody is ever scary or mean. The "culprit" always has a sweet reason, like borrowing something for a party, a pet hiding, or a game of hide and seek. Wrong answers get a giggle and another try; nothing is ever lost. The puzzles should be **easy**: point at the cat, count to five, find the red one, follow the footprints. Repetition is good.

## The weekly job (checklist)
1. **Pick a theme.** Pick the season, a holiday or an everyday toddler thing (bath time, snow, the farm, a lost toy, the beach, a birthday). Read the titles in `content/catalog.json` and choose something different.
2. **Create `content/episodes/<YYYY-MM-DD>-<slug>/episode.json`.** Use today's date (the publish date), so newer episodes sort first in the menu. The folder name must equal `id`.
3. **Use only existing art.** List it with `python3 tools/validate.py --list-art`.
4. **Build the audio and validate:**
   ```sh
   bash tools/setup.sh                 # first time only: venv + Piper TTS + ffmpeg fallback + headless Chromium
   .venv/bin/python tools/build.py
   ```
   This renders every spoken line to `audio/*.ogg` with Piper TTS, writes the manifests and `content/catalog.json`, and runs the validator. Voice models download from Hugging Face to `~/.cache/mr-reid-voices`.
5. **Check the play-time estimate** the validator prints. It must be **≥ 15 and ≤ 30 minutes**; aim for about 18–22.
6. **Playtest in headless Chrome.** The test auto-plays every puzzle:
   ```sh
   node tools/playtest.mjs --ep <id> --shots
   ```
   It must print `PASS`. Then **look at the screenshots** in `playtest-shots/<id>/`, which have one per scene and per puzzle. Check that:
   - items aren't hidden behind characters or the caption bar;
   - nothing is off-screen;
   - find-targets are not confusable with the background art (see "Scene gotchas");
   - characters stand on the floor and don't float.
7. **Commit and push to `main`:**
   - Include `content/episodes/<id>/` (with `audio/`) and `content/catalog.json`.
   - Run `git status` first: the build should not have changed audio for older episodes.
   - The handheld checks GitHub hourly and at launch. It validates the new content and only then switches to it.

Never edit older episodes, unless you are fixing a bug. Episodes and stickers persist on the device, so keep `id` values stable forever.

Only change the engine (`game/`) if you really need a new feature. If you do:
- keep it backwards-compatible with every existing episode;
- run the full `node tools/playtest.mjs` before you push.

## Episode structure

```jsonc
{
  "id": "2026-12-21-snowman-surprise",          // = folder name
  "title": "The Snowman Surprise",               // spoken in the menu
  "week": "2026-12-21",
  "cover": { "scene": "snow", "characters": ["reid", "pip"], "item": "snowman" },
  "sticker": { "art": "snowman", "name": "Snow Detective" },   // reward for finishing
  "voices": { "mrsnow": "big" },                 // optional: actor id -> voice (see content/voices.json)
  "chapters": [ /* 4-5 chapters */ ]
}
```

**Chapters** are the units of play. Each is roughly 3–5 minutes long and is saved when finished; the menu shows a star per chapter. Aim for **4 main chapters plus an optional calm "Bonus" bedtime or wind-down chapter**.

```jsonc
{ "id": "c1", "label": "Mystery 1", "title": "Who Built the Snowman?", "icon": "snowman", "music": "happy",
  "steps": [ /* first step MUST be a "scene" */ ] }
```

Each chapter opens with a title card (its `icon` art) while the narrator reads the `title`. `music` is one of `happy`, `mystery`, `calm`, `party` or `off`.

### The story shape that works
1. **Set the scene.** Reid and Pip arrive, and a friend has a problem (something is missing, or strange clues have appeared).
2. **Ask questions and find clues.** Each clue comes from a puzzle: find the crumbs, follow the prints, ask Kitty after counting her fish.
3. **Narrow it down.** Use "who has tiny feet / a long tail / is yellow?" choose puzzles.
4. **The reveal.** The answer is sweet: everyone is happy, someone shares, there's a party.
5. **Celebrate.** Use the `celebrate` step, then end the episode with the bonus chapter.

Mr. Reid (`reid`) is the boy detective with a magnifying glass, and Pip (`pip`) is his puppy. They appear in every episode, and recurring friends are welcome. Reid speaks as a kid; Pip is excitable ("Woof! Sniff sniff!").

### Writing lines
- Keep lines short, at most about 12 words, and use one idea per line. Split long thoughts across several `say` steps.
- Use words a 3-year-old knows, plus repetition and sound effects ("Knock knock!", "Hop hop!").
- Name colours, shapes, numbers, animals and their sounds. These puzzles are learning, disguised.
- Write numbers as words ("three", not "3"). For "Mister", spell it out so TTS reads it right.
- Avoid unusual punctuation and emoji. TTS reads what's written.
- `who` must be the id of an actor that is on stage, or `"narrator"`. Speakers get their own voice from `content/voices.json`.

## Stage and coordinates
- The stage is 16:9. `x` is the horizontal **centre** in % (0 = left, 100 = right). `y` is the **bottom edge** (feet) in % (0 = top, 100 = bottom). `size` is the height in % of stage height.
- The floor/ground runs from about `y` 70 down to 100. Put characters at **y 88–92**, sized: `reid` 40, `pip` 26, other characters 26–40, and grown-ups (`grandma`, `baker`) 40.
- Put Reid and Pip on the left (x 16 and 29). Put the friend on the right (x 70–76) with `"flip": true` so they face left.
- **The caption bar covers roughly y 86–100** (the characters' feet) while a line is spoken. During puzzles it tucks away after the prompt, but keep **find targets at y ≤ 90** and away from character bodies.
- Find targets work best at `size` 10–13. Spread them across the screen (x 8–92).

## Steps reference

Unless noted otherwise, any step may also carry `"music": "<mood>"` and/or `"sfx": "<name>"`.

### Staging
| type | fields | notes |
|---|---|---|
| `scene` | `scene`, `time` (`day`/`night`), `actors[]`, `props[]` | Clears the stage. Each actor/prop is `{id, art, x, y, size, flip, color, emote, rotate}`; `id` defaults to `art`. Props sit behind actors. |
| `say` | `who`, `text`, `emote`, `anim` | The speaker bounces while talking. It auto-advances after the audio (the parent can switch to press-A-to-continue). |
| `add` | `actor: {...}` or `prop: {...}` | Pops in with a sound. |
| `remove` | `id` | Poof. |
| `move` | `who`, `x`, `y`, `flip` | Walks there, taking about 1 s. |
| `emote` | `who`, `emote` | One of `happy`, `surprised`, `thinking`, `sad`. |
| `anim` | `who`, `anim` | One of `hop`, `wiggle`, `spin`. |
| `sfx` | `name` | Plays a sound effect (names below). |
| `music` | `mood` | Changes the music. |
| `wait` | `ms` | Pauses. |
| `reveal` | `art`, `color`, `text`, `who` | The big "ta-da!" item with a sunburst. |
| `celebrate` | `text`, `confetti` | Confetti, a cheer and everyone hops. |

### Puzzles (the fun part)
Every puzzle has a spoken `prompt`, an optional `success` line (otherwise a random "Great job!"), and an optional `hint`. The hint is spoken when the child is idle for about 13 s, and the right answer then wiggles. **There's no failing.**

**`choose`**: pick one of 2–4 big cards.
```json
{ "type": "choose", "who": "owl", "prompt": "Which one is a heart?",
  "show": [{ "art": "cookie" }, { "art": "cupcake" }, "?"],
  "options": [
    { "art": "shape-heart", "color": "#ff6b8b", "correct": true },
    { "art": "triangle", "says": "That's a triangle! Three pointy corners." }
  ],
  "hint": "Look for the one that looks like a valentine!", "success": "A heart! I love it!" }
```
- `show` (optional) is a row above the cards: use it for patterns ("what comes next?" with `"?"`), a clue item, or a shadow (`"silhouette": true` on the item, for "whose shadow is this?").
- Options are shuffled; set `"shuffle": false` to keep their order.
- `says` on a wrong option is a gentle, educational correction. After two misses the right card glows.
- `label` adds a small caption under a card, e.g. "Big" or "Tiny".
- Good uses: which animal, which colour, which shape, bigger or smaller, who matches the clue, which shadow, what comes next, how many (use the `n1`–`n10` numeral art).

**`find`**: tap the hidden things in the scene.
```json
{ "type": "find", "who": "bunny", "prompt": "Find Bunny's three strawberries!",
  "targets": [ { "art": "strawberry", "x": 42, "y": 70, "size": 11, "rotate": -20 } ],
  "decoys":  [ { "art": "flower", "x": 8, "y": 66, "size": 12, "says": "What a pretty flower!" } ],
  "success": "You found them all!" }
```
- Use 1–5 targets; three is ideal.
- Decoys are optional, funny wrong items, each with its own `says`.
- A tray at the top fills in as targets are found.
- `targets[].says` overrides the default "You found one!".
- Set `"keep": true` to leave the found items visible.

**`path`**: follow a trail. Each press stamps the next glowing print.
```json
{ "type": "path", "who": "reid", "prompt": "Let's follow the footprints!", "art": "pawprint", "color": "#9a8c98",
  "size": 6, "follower": "pip", "points": [[38,94],[44,89],[50,94],[56,89]], "success": "They go to the door!" }
```
- Prints rotate to point along the path.
- Alternate the `y` values so it looks like walking.
- `follower` is an actor who walks along the trail.
- Use 5–9 points.

**`count`**: tap each item and it says "One!", "Two!" and so on.
```json
{ "type": "count", "who": "cat", "art": "fish", "n": 4, "size": 14,
  "prompt": "Let's count Kitty's fish!", "success": "Four fish!" }
```
- `n` is 1–10; keep it ≤ 6 for this age.
- Items are auto-laid out in the middle of the screen, or you can give `positions: [[x,y],...]`.

**`tap`**: press an on-stage actor or prop a number of times (knock on a door, wake a sleepy cat, ring a bell, turn off a lamp).
```json
{ "type": "tap", "target": "door", "who": "reid", "times": 2, "tapSfx": "knock", "anim": "wiggle",
  "prompt": "Let's knock on the door!", "success": "Knock knock! Who's there?" }
```

**Mix the puzzle types.** A good episode has about 18–25 puzzles: roughly 8 choose, 5 find, 3–4 path, 3 count and 2–3 tap. Put a talky bit of 3–8 lines between puzzles, never 15 lines in a row.

### Sound effects
`tick`, `pop`, `boing`, `chime`, `sparkle`, `whoosh`, `step`, `cheer`, `ding`, `mystery`, `drumroll`, `knock`, `meow`, `woof`, `quack`, `splash`, `bell`

### Art
Run `python3 tools/validate.py --list-art` for the authoritative list. To see everything, serve the repo (`python3 -m http.server`) and open `/game/gallery.html`.
- **Characters** (24): each has emotes `happy`, `surprised`, `thinking` and `sad`, and `color` recolours the fur or body.
- **Objects** (100) include food, toys, household things, nature, shapes and numerals `n1`–`n10`. `color` recolours the main part, and `"face": true` gives some objects (cookie, sun, moon, star, cloud…) a cute face.
- **Scenes** (20): `"time": "night"` works on outdoor scenes and on rooms with windows.

**Scene gotchas.** Some backgrounds already contain look-alikes, so don't hide these there:
- `bedroom`: teddy, blocks or ball (the toy shelf)
- `garden`: carrots or vegetables
- `forest`: mushrooms
- `bakery`: bread or cakes

If you truly need new art, add a function to `game/js/art/objects.js` (or `characters.js` or `scenes.js`) following the style notes at the top of that file:
- no `id` attributes, gradients or `<text>`;
- the `#4a3428` outline;
- viewBox 0 0 100 100, standing on the bottom edge.

Then check it in the gallery screenshot.

### Voices
`content/voices.json` maps each character to a Piper voice with a speed and pitch. Give a one-off actor a specific voice with the episode-level `"voices": {"actorId": "big"}`. The available voices are `narrator`, `kid`, `puppy`, `squeaky`, `sweet`, `bright`, `warm`, `big`, `gentle`, `granny` and `robot`.

## Example
`content/episodes/2026-12-14-cookie-caper/episode.json` is the reference episode, and it uses every step type. Copy its rhythm.
