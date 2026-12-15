# Mr. Reid's Mysteries: notes for agents

- **This is a toddler game.** It's for Reid, who is nearly 3, playing alongside his dad on a ROG Ally X running Bazzite.
  - Keep it gentle, easy, fully voiced and never scary.
  - Prompts never time out, and there are no fail states.
- **Cast:**
  - Reid: a blond boy with blue eyes, the detective.
  - Ruby: his golden retriever, the sidekick.
  - An **original** caterpillar friend. Not the Very Hungry Caterpillar (Eric Carle) look.
  - Dad never appears.
- **Design direction:** a native Rust/Bevy host, with WASM mechanic plugins and RON story data. Each week is one mystery with mechanics woven into it. Ask the user before making big creative or design choices.
- **Current stage:** art-style prototypes in `prototypes/art-styles/`.
- **`prototype-web/`** is the first HTML/JS version. It's kept only as a reference and isn't developed further. The Ally still has it installed at `~/.local/share/mr-reid-mysteries`.
- **Blender** isn't on PATH: use `/Applications/Blender.app/Contents/MacOS/Blender --background --python <script>`.
