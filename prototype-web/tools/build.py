#!/usr/bin/env python3
"""Build content: render spoken audio for every line, write audio manifests and content/catalog.json.

Requirements (on the authoring machine, NOT the handheld): run tools/setup.sh once, which makes
.venv with piper-tts and imageio-ffmpeg (a bundled ffmpeg, used if ffmpeg isn't on PATH).
Then: .venv/bin/python tools/build.py
Voice models download automatically to ~/.cache/mr-reid-voices (about 60 MB each).

Usage:
  python tools/build.py              # build everything, then validate
  python tools/build.py --no-audio   # catalog + validation only
  python tools/build.py --clean      # also delete unused audio files

Audio files are named by a hash of (voice settings + text), so unchanged lines are never re-rendered
and the device only downloads new/changed files.
"""
import hashlib, json, os, shutil, subprocess, sys, tempfile, urllib.request, wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import validate  # noqa: E402

CONTENT = os.path.join(ROOT, 'content')
CACHE = os.path.expanduser('~/.cache/mr-reid-voices')
HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/'
SAMPLE_RATE = 22050

VOICES = json.load(open(os.path.join(CONTENT, 'voices.json'), encoding='utf-8'))
_loaded = {}


def model_path(name):
    rel = VOICES['models'][name]
    os.makedirs(CACHE, exist_ok=True)
    onnx = os.path.join(CACHE, os.path.basename(rel) + '.onnx')
    for suffix in ('.onnx', '.onnx.json'):
        dest = onnx if suffix == '.onnx' else onnx + '.json'
        if not os.path.exists(dest):
            print(f'  downloading voice {name}{suffix} ...')
            tmp = dest + '.part'
            urllib.request.urlretrieve(HF + rel + suffix, tmp)
            os.replace(tmp, dest)
    return onnx


def piper_voice(name):
    if name not in _loaded:
        try:
            from piper import PiperVoice  # noqa
        except ImportError:
            sys.exit('piper-tts is not installed. Run: python3 -m venv .venv && .venv/bin/pip install piper-tts')
        _loaded[name] = PiperVoice.load(model_path(name))
    return _loaded[name]


def voice_for(who, ep_voices, actor_art):
    """Resolve a speaker id to a voice spec dict."""
    if who == 'narrator':
        name = 'narrator'
    elif who in ep_voices:
        name = ep_voices[who]
    else:
        art = actor_art.get(who, who)
        name = VOICES['characters'].get(art, VOICES.get('default', 'narrator'))
    spec = VOICES['voices'].get(name) or VOICES['voices']['narrator']
    return name, spec


def ffmpeg_exe():
    exe = shutil.which('ffmpeg')
    if exe:
        return exe
    try:
        import imageio_ffmpeg  # pip install imageio-ffmpeg (bundled static ffmpeg)
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        sys.exit('ffmpeg not found. Install it, or: .venv/bin/pip install imageio-ffmpeg')


def wav_seconds(path):
    with wave.open(path, 'rb') as w:
        return w.getnframes() / float(w.getframerate())


def render(text, spec, out_path):
    """Synthesize text with Piper, pitch-shift with ffmpeg, encode to Ogg Opus."""
    from piper import SynthesisConfig  # noqa
    voice = piper_voice(spec['model'])
    cfg = SynthesisConfig(length_scale=spec.get('length', 1.0), speaker_id=spec.get('speaker'))
    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, 'a.wav')
        with wave.open(wav, 'wb') as w:
            voice.synthesize_wav(text, w, syn_config=cfg)
        p = float(spec.get('pitch', 1.0))
        filters = ['silenceremove=start_periods=1:start_threshold=-50dB']
        if abs(p - 1.0) > 0.001:
            filters.append(f'asetrate={int(SAMPLE_RATE * p)},aresample={SAMPLE_RATE},atempo={1 / p:.4f}')
        filters.append('apad=pad_dur=0.15')
        ff = ffmpeg_exe()
        processed = os.path.join(td, 'b.wav')
        subprocess.run([ff, '-loglevel', 'error', '-y', '-i', wav, '-af', ','.join(filters),
                        '-ac', '1', '-ar', str(SAMPLE_RATE), processed], check=True)
        subprocess.run([ff, '-loglevel', 'error', '-y', '-i', processed,
                        '-c:a', 'libopus', '-b:a', '32k', out_path], check=True)
        return round(wav_seconds(processed), 2)


def duration(path):
    """Duration of an existing .ogg (used when the manifest lacks it)."""
    with tempfile.TemporaryDirectory() as td:
        tmp = os.path.join(td, 'd.wav')
        subprocess.run([ffmpeg_exe(), '-loglevel', 'error', '-y', '-i', path, tmp], check=True)
        return round(wav_seconds(tmp), 2)


def actor_arts(ep):
    """Map actor ids to their art name (first definition wins)."""
    m = {}
    for ch in ep.get('chapters', []):
        for st in ch.get('steps', []):
            items = []
            if st.get('type') == 'scene':
                items = (st.get('actors') or []) + (st.get('props') or [])
            elif st.get('type') == 'add':
                items = [st.get('actor') or st.get('prop') or st]
            for a in items:
                aid = a.get('id') or a.get('art')
                if aid and aid not in m:
                    m[aid] = a.get('art')
    return m


def build_audio(lines, audio_dir, resolve, clean):
    """lines: iterable of (who, text). resolve(who) -> (voice_name, spec)."""
    os.makedirs(audio_dir, exist_ok=True)
    man_path = os.path.join(audio_dir, 'manifest.json')
    old = {}
    if os.path.exists(man_path):
        old = json.load(open(man_path, encoding='utf-8')).get('lines', {})
    new, used, rendered = {}, set(), 0
    for who, text in lines:
        if not text:
            continue
        key = f'{who}|{text}'
        if key in new:
            continue
        vname, spec = resolve(who)
        h = hashlib.sha1(json.dumps([spec, text], sort_keys=True).encode()).hexdigest()[:12]
        fname = h + '.ogg'
        fpath = os.path.join(audio_dir, fname)
        if os.path.exists(fpath):
            dur = old.get(key, {}).get('dur') if old.get(key, {}).get('file') == fname else None
            dur = dur or duration(fpath)
        else:
            print(f'  [{vname}] {text}')
            dur = render(text, spec, fpath)
            rendered += 1
        new[key] = {'file': fname, 'dur': dur, 'voice': vname}
        used.add(fname)
    with open(man_path, 'w', encoding='utf-8') as f:
        json.dump({'lines': new}, f, indent=1, ensure_ascii=False, sort_keys=True)
    removed = 0
    if clean:
        for fn in os.listdir(audio_dir):
            if fn.endswith('.ogg') and fn not in used:
                os.remove(os.path.join(audio_dir, fn))
                removed += 1
    return rendered, removed


def shared_lines():
    data = json.load(open(os.path.join(CONTENT, 'shared', 'lines.json'), encoding='utf-8'))
    for v in data.values():
        for t in (v if isinstance(v, list) else [v]):
            yield 'narrator', t


def main():
    args = sys.argv[1:]
    do_audio = '--no-audio' not in args
    clean = '--clean' in args
    if do_audio:
        ffmpeg_exe()

    ep_root = os.path.join(CONTENT, 'episodes')
    catalog = []
    if do_audio:
        print('shared lines')
        r, rm = build_audio(shared_lines(), os.path.join(CONTENT, 'shared', 'audio'),
                            lambda who: voice_for(who, {}, {}), clean)
        print(f'  {r} rendered, {rm} removed')
    for name in sorted(os.listdir(ep_root)):
        p = os.path.join(ep_root, name, 'episode.json')
        if not os.path.isfile(p):
            continue
        ep = json.load(open(p, encoding='utf-8'))
        print(name)
        if do_audio:
            arts = actor_arts(ep)
            ev = ep.get('voices', {})
            r, rm = build_audio(validate.spoken_lines(ep), os.path.join(ep_root, name, 'audio'),
                                lambda who: voice_for(who, ev, arts), clean)
            print(f'  {r} rendered, {rm} removed')
        catalog.append({
            'id': ep['id'],
            'path': f'episodes/{name}/',
            'title': ep['title'],
            'week': ep.get('week', ''),
            'cover': ep.get('cover', {}),
            'sticker': ep.get('sticker', {}),
            'chapters': [{'id': c['id'], 'title': c['title']} for c in ep.get('chapters', [])],
        })
    catalog.sort(key=lambda e: (e['week'], e['id']))
    with open(os.path.join(CONTENT, 'catalog.json'), 'w', encoding='utf-8') as f:
        json.dump({'version': 1, 'episodes': catalog}, f, indent=1, ensure_ascii=False)
    print(f'catalog: {len(catalog)} episode(s)\n')
    rep, _ = validate.validate_all(ROOT)
    sys.exit(1 if rep.errors else 0)


if __name__ == '__main__':
    main()
