#!/usr/bin/env python3
"""Validate Mr. Reid's Mysteries content. Standard library only (it also runs on the handheld).

Usage:
  python3 tools/validate.py            # validate everything under content/
  python3 tools/validate.py --root DIR # validate a different checkout
  python3 tools/validate.py --quick    # skip art-name checks (used by the device updater)
  python3 tools/validate.py --list-art # print every art name you can use

Exit code 0 = OK, 1 = errors. Warnings are printed but don't fail.
"""
import json, os, re, sys

STEP_TYPES = {
    'scene', 'say', 'add', 'remove', 'move', 'emote', 'anim', 'sfx', 'music', 'wait',
    'celebrate', 'reveal', 'choose', 'find', 'path', 'count', 'tap',
}
EMOTES = {'happy', 'surprised', 'thinking', 'sad'}
ANIMS = {'hop', 'wiggle', 'spin', 'pop', 'walking', 'talking'}
MOODS = {'happy', 'mystery', 'calm', 'party', 'off'}
SFX = {'tick', 'pop', 'boing', 'chime', 'sparkle', 'whoosh', 'step', 'cheer', 'ding', 'mystery',
       'drumroll', 'knock', 'meow', 'woof', 'quack', 'splash', 'bell'}
# Rough interaction time a toddler + parent spends, in seconds (for the play-time estimate).
# Calibrated for a toddler with a parent: answers, misses, giggles, replays.
INTERACTION_SECS = {'choose': 15, 'find': 8, 'path': 3, 'count': 4, 'tap': 6}
LINE_OVERHEAD_SECS = 1.2   # pauses, transitions, animations around each spoken line
CHAPTER_OVERHEAD_SECS = 20 # title card, scene changes, "next mystery?" screen


def art_names(root):
    """Pull top-level keys out of the art modules (characters/objects/scenes)."""
    out = {}
    for kind in ('characters', 'objects', 'scenes'):
        p = os.path.join(root, 'game', 'js', 'art', kind + '.js')
        names = set()
        if os.path.exists(p):
            src = open(p, encoding='utf-8').read()
            m = re.search(r'export\s+const\s+' + kind + r'\s*=\s*\{', src)
            if m:
                # walk the object literal at depth 1 to collect keys
                i, depth, buf = m.end(), 1, ''
                key_re = re.compile(r"""^\s*(?:['"]([\w-]+)['"]|([A-Za-z_$][\w$]*))\s*[:(,]""")
                line_start = True
                while i < len(src) and depth > 0:
                    ch = src[i]
                    if depth == 1 and line_start:
                        km = key_re.match(src[i:i + 80])
                        if km:
                            names.add(km.group(1) or km.group(2))
                    if ch in '{([':
                        depth += 1
                    elif ch in '})]':
                        depth -= 1
                    elif ch in '\'"`':
                        # skip strings / templates (templates may contain ${...})
                        q, i = ch, i + 1
                        while i < len(src) and src[i] != q:
                            if src[i] == '\\':
                                i += 1
                            i += 1
                    line_start = ch in '\n,{' or (line_start and ch in ' \t')
                    i += 1
            # keys added after the literal, e.g. objects['n' + i] in a loop or objects.n10 = ...
            for m2 in re.finditer(r'\b' + kind + r'\.([A-Za-z_][\w]*)\s*=', src):
                names.add(m2.group(1))
            if kind == 'objects' and re.search(r"objects\['n' \+ i\]", src):
                names.update(f'n{i}' for i in range(1, 11))
        out[kind] = names
    return out


class Report:
    def __init__(self):
        self.errors, self.warnings = [], []

    def err(self, where, msg):
        self.errors.append(f'{where}: {msg}')

    def warn(self, where, msg):
        self.warnings.append(f'{where}: {msg}')


def spoken_lines(ep, always_only=False):
    """Yield (who, text) for every line the game may speak in an episode.
    always_only=True skips hints and wrong-answer reactions (for the play-time estimate)."""
    yield 'narrator', ep.get('title', '')
    if ep.get('sticker', {}).get('name'):
        yield 'narrator', ep['sticker']['name']
    for ch in ep.get('chapters', []):
        yield 'narrator', ch.get('title', '')
        for st in ch.get('steps', []):
            who = st.get('who', 'narrator')
            t = st.get('type')
            if t == 'say':
                yield who, st.get('text', '')
            for k in (('prompt', 'success') if always_only else ('prompt', 'success', 'hint')):
                if st.get(k) and t in ('choose', 'find', 'path', 'count', 'tap'):
                    yield who, st[k]
            if t in ('reveal', 'celebrate') and st.get('text'):
                yield who, st['text']
            for coll in (('targets',) if always_only else ('options', 'targets', 'decoys')):
                for o in st.get(coll, []) or []:
                    if isinstance(o, dict) and o.get('says'):
                        yield who, o['says']


def validate_episode(ep, where, arts, rep, root=None, ep_dir=None):
    chars, objs, scenes = arts.get('characters', set()), arts.get('objects', set()), arts.get('scenes', set())
    check_art = bool(chars or objs)
    drawables = chars | objs

    def art_ok(name, w, kinds=('drawable',)):
        if not check_art or not name:
            return
        if 'scene' in kinds:
            if name not in scenes:
                rep.err(w, f'unknown scene "{name}"')
        elif name not in drawables:
            rep.err(w, f'unknown art "{name}"')

    for k in ('id', 'title', 'week', 'chapters'):
        if k not in ep:
            rep.err(where, f'missing "{k}"')
    if ep_dir and ep.get('id') and os.path.basename(ep_dir.rstrip('/')) != ep['id']:
        rep.err(where, f'folder name must equal id "{ep["id"]}"')
    if 'week' in ep and not re.match(r'^\d{4}-\d{2}-\d{2}$', str(ep['week'])):
        rep.err(where, 'week must be YYYY-MM-DD')
    st = ep.get('sticker')
    if not st or not st.get('art'):
        rep.warn(where, 'no sticker.art (defaults to a star)')
    else:
        art_ok(st['art'], where + ' sticker')
    cover = ep.get('cover', {})
    if cover.get('scene'):
        art_ok(cover['scene'], where + ' cover', ('scene',))
    for c in cover.get('characters', []):
        art_ok(c, where + ' cover')
    if cover.get('item'):
        art_ok(cover['item'], where + ' cover')

    chapters = ep.get('chapters', [])
    if not chapters:
        rep.err(where, 'needs at least one chapter')
    ch_ids = set()
    interaction = 0.0
    puzzles = 0
    for ci, ch in enumerate(chapters):
        cw = f'{where} chapter[{ci}]'
        if not ch.get('id'):
            rep.err(cw, 'missing id')
        elif ch['id'] in ch_ids:
            rep.err(cw, f'duplicate chapter id {ch["id"]}')
        ch_ids.add(ch.get('id'))
        if not ch.get('title'):
            rep.err(cw, 'missing title')
        if ch.get('icon'):
            art_ok(ch['icon'], cw + ' icon')
        steps = ch.get('steps', [])
        if not steps:
            rep.err(cw, 'no steps')
        if steps and steps[0].get('type') != 'scene':
            rep.err(cw, 'first step must be a "scene"')
        ids = set()
        for si, s in enumerate(steps):
            sw = f'{cw} step[{si}]'
            t = s.get('type')
            if t not in STEP_TYPES:
                rep.err(sw, f'unknown type "{t}"')
                continue
            if s.get('music') and s['music'] not in MOODS:
                rep.err(sw, f'unknown music "{s["music"]}"')
            if s.get('sfx') and s['sfx'] not in SFX:
                rep.err(sw, f'unknown sfx "{s["sfx"]}"')
            if s.get('emote') and s['emote'] not in EMOTES:
                rep.err(sw, f'unknown emote "{s["emote"]}"')
            who = s.get('who')
            if who and who != 'narrator' and t in ('say', 'emote', 'anim', 'move') and who not in ids:
                rep.err(sw, f'"{who}" is not on stage (add it in a scene/add step first)')
            if t == 'scene':
                art_ok(s.get('scene'), sw, ('scene',))
                ids = set()
                for a in (s.get('actors') or []) + (s.get('props') or []):
                    art_ok(a.get('art'), sw)
                    ids.add(a.get('id') or a.get('art'))
                    for k in ('x', 'y', 'size'):
                        if k in a and not isinstance(a[k], (int, float)):
                            rep.err(sw, f'{k} must be a number')
            elif t == 'add':
                spec = s.get('actor') or s.get('prop') or s
                art_ok(spec.get('art'), sw)
                ids.add(spec.get('id') or spec.get('art'))
            elif t == 'remove':
                rid = s.get('id') or s.get('who')
                if rid not in ids:
                    rep.warn(sw, f'remove "{rid}" which is not on stage')
                ids.discard(rid)
            elif t == 'say':
                if not s.get('text'):
                    rep.err(sw, 'say needs text')
                elif len(s['text']) > 140:
                    rep.warn(sw, 'long line (>140 chars); split it for a toddler')
            elif t == 'choose':
                puzzles += 1
                interaction += INTERACTION_SECS['choose']
                opts = s.get('options') or []
                if not (2 <= len(opts) <= 4):
                    rep.err(sw, 'choose needs 2-4 options')
                if not any(o.get('correct') for o in opts):
                    rep.err(sw, 'choose needs at least one correct option')
                for o in opts:
                    art_ok(o.get('art'), sw)
                for it in s.get('show') or []:
                    if it != '?' and isinstance(it, dict) and it.get('art') != '?':
                        art_ok(it.get('art'), sw)
                if not s.get('prompt'):
                    rep.err(sw, 'choose needs a prompt')
            elif t == 'find':
                puzzles += 1
                tg = s.get('targets') or []
                interaction += INTERACTION_SECS['find'] * max(1, len(tg))
                if not tg:
                    rep.err(sw, 'find needs targets')
                for o in tg + (s.get('decoys') or []):
                    art_ok(o.get('art'), sw)
                    if 'x' not in o or 'y' not in o:
                        rep.err(sw, 'find items need x and y')
                if not s.get('prompt'):
                    rep.err(sw, 'find needs a prompt')
            elif t == 'path':
                puzzles += 1
                pts = s.get('points') or []
                interaction += INTERACTION_SECS['path'] * len(pts)
                if len(pts) < 2:
                    rep.err(sw, 'path needs 2+ points')
                art_ok(s.get('art', 'pawprint'), sw)
                if s.get('follower') and s['follower'] not in ids:
                    rep.err(sw, f'follower "{s["follower"]}" not on stage')
            elif t == 'count':
                puzzles += 1
                n = s.get('n') or len(s.get('positions') or [])
                interaction += INTERACTION_SECS['count'] * n
                if not (1 <= n <= 10):
                    rep.err(sw, 'count n must be 1-10')
                art_ok(s.get('art'), sw)
            elif t == 'tap':
                puzzles += 1
                interaction += INTERACTION_SECS['tap']
                if s.get('target') not in ids:
                    rep.err(sw, f'tap target "{s.get("target")}" not on stage')
            elif t == 'reveal':
                art_ok(s.get('art'), sw)
            elif t in ('move', 'anim', 'emote'):
                rid = s.get('id') or s.get('who')
                if rid not in ids:
                    rep.err(sw, f'"{rid}" is not on stage')
    return {'interaction_secs': interaction, 'puzzles': puzzles}


def load_json(path, rep):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        rep.err(path, f'invalid JSON: {e}')
        return None


def validate_all(root, quick=False, verbose=True):
    rep = Report()
    arts = {} if quick else art_names(root)
    content = os.path.join(root, 'content')
    ep_root = os.path.join(content, 'episodes')
    stats = {}
    catalog = load_json(os.path.join(content, 'catalog.json'), rep) if os.path.exists(os.path.join(content, 'catalog.json')) else None
    for name in sorted(os.listdir(ep_root)) if os.path.isdir(ep_root) else []:
        d = os.path.join(ep_root, name)
        p = os.path.join(d, 'episode.json')
        if not os.path.isfile(p):
            continue
        ep = load_json(p, rep)
        if ep is None:
            continue
        stats[name] = validate_episode(ep, name, arts, rep, root, d)
        # audio present?
        man_p = os.path.join(d, 'audio', 'manifest.json')
        if os.path.exists(man_p):
            man = load_json(man_p, rep) or {}
            lines = man.get('lines', {})
            speech = 0.0
            always = set(spoken_lines(ep, always_only=True))
            for who, text in spoken_lines(ep):
                if not text:
                    continue
                e = lines.get(f'{who}|{text}')
                if not e:
                    rep.err(name, f'no audio for line: {who}|{text[:50]}')
                    continue
                if (who, text) in always:
                    speech += e.get('dur', 0)
                if not os.path.exists(os.path.join(d, 'audio', e['file'])):
                    rep.err(name, f'missing audio file {e["file"]}')
            n_lines = len(always)
            stats[name]['speech_secs'] = speech + n_lines * LINE_OVERHEAD_SECS + len(ep.get('chapters', [])) * CHAPTER_OVERHEAD_SECS
        else:
            rep.err(name, 'no audio/manifest.json (run tools/build.py)')
    if catalog is not None:
        listed = {e['id'] for e in catalog.get('episodes', [])}
        if listed != set(stats):
            rep.err('catalog.json', f'out of date; listed={sorted(listed)} found={sorted(stats)} (run tools/build.py)')
    if verbose:
        for w in rep.warnings:
            print('WARN ', w)
        for e in rep.errors:
            print('ERROR', e)
        for name, s in stats.items():
            s['total_min'] = (s.get('speech_secs', 0) + s['interaction_secs']) / 60
            total = s.get('speech_secs', 0) + s['interaction_secs']
            print(f'{name}: {s["puzzles"]} puzzles, ~{s.get("speech_secs", 0) / 60:.1f} min story '
                  f'+ ~{s["interaction_secs"] / 60:.1f} min play = ~{total / 60:.0f} min')
        print('OK' if not rep.errors else f'{len(rep.errors)} error(s)')
    return rep, stats


if __name__ == '__main__':
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    args = sys.argv[1:]
    if '--root' in args:
        root = args[args.index('--root') + 1]
    if '--list-art' in args:
        for kind, names in art_names(root).items():
            print(f'{kind} ({len(names)}): ' + ', '.join(sorted(names)))
        sys.exit(0)
    rep, _ = validate_all(root, quick='--quick' in args)
    sys.exit(1 if rep.errors else 0)
