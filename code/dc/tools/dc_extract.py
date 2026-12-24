#!/usr/bin/env python3
"""Pack the game data of your own US Dreamcast disc into pak0.pk3 in an ioquake3 game folder.
Usage: dc_extract.py path/to/disc.gdi path/to/ioquake3/dcq3"""
import io
import re
import shlex
import sys
import wave
import zipfile
from pathlib import Path

DATA_TRACKS = (3, 20)
MUSIC_TRACKS = range(4, 20)
PREFIX = 'QUAKE3/BASEQ3/'
MOVIES = 'QUAKE3/INTRO/'
# The title tube; the ui makes the texture coordinates of textures/sfx2/p_tube_1 itself.
TUBE = b'''
dc_tube
{
cull none
{
map textures/sfx2/bluegoal2.tga
blendfunc gl_one gl_one
}
}
'''
CONFIG = '''unbindall
bind w "+forward"
bind s "+back"
bind a "+moveleft"
bind d "+moveright"
bind SPACE "+moveup"
bind c "+movedown"
bind SHIFT "+speed"
bind MOUSE1 "+attack"
bind MOUSE2 "+zoom"
bind MWHEELDOWN "weapnext"
bind MWHEELUP "weapprev"
bind 1 "weapon 1"
bind 2 "weapon 2"
bind 3 "weapon 3"
bind 4 "weapon 4"
bind 5 "weapon 5"
bind 6 "weapon 6"
bind 7 "weapon 7"
bind 8 "weapon 8"
bind 9 "weapon 9"
bind ENTER "+button2"
bind TAB "+scores"
bind t "messagemode"
bind y "messagemode2"
bind F11 "screenshot"
bind ` "toggleconsole"
seta cl_yawspeed 140
'''


def read_tracks(gdi):
    tracks = {}
    for line in gdi.read_text(encoding='utf-8-sig').splitlines()[1:]:
        fields = shlex.split(line)
        if fields and int(fields[0]) in DATA_TRACKS:
            tracks[int(fields[1])] = (gdi.parent / fields[4], int(fields[3]))
    if len(tracks) != len(DATA_TRACKS):
        raise SystemExit(f'{gdi} does not have data tracks {DATA_TRACKS}')
    return tracks


def extent(tracks, lba, length):
    # ISO extents are absolute, and the audio tracks sit between the two data tracks.
    start = max(s for s in tracks if s <= lba)
    path, size = tracks[start]
    count = (length + 2047) // 2048
    with path.open('rb') as f:
        f.seek((lba - start) * size)
        data = f.read(count * size)
    if len(data) != count * size:
        raise SystemExit(f'{path} is truncated at LBA {lba}')
    if size == 2352:
        data = b''.join(data[i + 16:i + 2064] for i in range(0, len(data), size))
    return data[:length]


def walk(tracks):
    root = extent(tracks, 45016, 2048)
    if root[:6] != b'\x01CD001':
        raise SystemExit('No ISO volume in the high-density area')
    pending = [('', root[156:190])]
    while pending:
        prefix, row = pending.pop()
        lba, size = (int.from_bytes(row[i:i + 4], 'little') for i in (2, 10))
        data, pos = extent(tracks, lba, size), 0
        while pos < len(data):
            if not data[pos]:
                pos += 2048 - pos % 2048
                continue
            row = data[pos:pos + data[pos]]
            pos += len(row)
            raw = row[33:33 + row[32]]
            if raw in (b'\0', b'\1'):
                continue
            name = prefix + raw.split(b';')[0].decode('ascii')
            if row[25] & 2:
                pending.append((name + '/', row))
            else:
                yield name, *(int.from_bytes(row[i:i + 4], 'little') for i in (2, 10))


def unzip(data):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        return {name.lower(): z.read(name) for name in z.namelist()}


def fix_shaders(files):
    # ioquake3 only loads *.shader files from scripts/.
    body = files.pop('scripts/shaders.txt')
    # ioquake3 rejects a shader with this keyword; its 2D drawing skips the depth test anyway.
    files['scripts/shaders.shader'] = re.sub(rb'(?im)^[ \t]*nodepthtest[ \t]*\r?$', b'', body) + TUBE
    # The engine console font; the disc only has it under the menu name.
    files['gfx/2d/bigchars.pvr'] = files['ui/font3.pvr']


def fill_lods(files):
    # The disc keeps some models only as name_1.md3 or name_2.md3; ioquake3 crashes on the empty levels.
    models = {}
    for name in files:
        m = re.fullmatch(r'(.+?)(?:_([12]))?\.md3', name)
        if m:
            models.setdefault(m[1], {})[int(m[2] or 0)] = name
    count = 0
    for base, lods in models.items():
        for lod in range(max(lods)):
            if lod not in lods:
                near = lods[min(lods, key=lambda n: (abs(n - lod), n))]
                files[f'{base}_{lod}.md3' if lod else f'{base}.md3'] = files[near]
                count += 1
    return count


def write_music(gdi, pak):
    for line in gdi.read_text(encoding='utf-8-sig').splitlines()[1:]:
        fields = shlex.split(line)
        if not fields or int(fields[0]) not in MUSIC_TRACKS:
            continue
        track = io.BytesIO()
        with wave.open(track, 'wb') as w:
            w.setparams((2, 2, 44100, 0, 'NONE', ''))
            w.writeframes((gdi.parent / fields[4]).read_bytes())
        pak.writestr(f'music/track{int(fields[0]) - 3:02d}.wav', track.getvalue())


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    gdi, out = Path(sys.argv[1]), Path(sys.argv[2])
    tracks = read_tracks(gdi)
    archives, hud, loose, movies = {}, {}, {'default.cfg': CONFIG.encode()}, {}
    count, bots = 0, False
    for name, lba, size in walk(tracks):
        if name.startswith(MOVIES) and name.endswith('.SFD'):
            movies['video/' + name[len(MOVIES):].lower()] = extent(tracks, lba, size)
        elif name.startswith(PREFIX):
            rel, data = name[len(PREFIX):].lower(), extent(tracks, lba, size)
            if rel.endswith('.zip'):
                files = unzip(data)
                if rel.endswith('/aas.zip') and not bots:
                    archives.update(unzip(files['botfiles/botfiles.zip']))
                    bots = True
                if rel == 'system/system.zip':
                    fix_shaders(files)
                (hud if rel == 'cgame/gfx_main.zip' else archives).update(files)
            else:
                loose[rel] = data
        else:
            continue
        count += 1
    # Some names exist twice with different data: the HUD icons win over the level archives, and loose files win over both.
    files = {**archives, **hud, **loose}
    filled = fill_lods(files)
    out.mkdir(parents=True, exist_ok=True)
    path = out / 'pak0.pk3'
    with zipfile.ZipFile(path, 'w') as pak:
        for name, body in sorted(files.items()):
            pak.writestr(name, body, zipfile.ZIP_DEFLATED)
        # Not compressed, because the engine streams these files.
        for name, body in sorted(movies.items()):
            pak.writestr(name, body)
        write_music(gdi, pak)
    print(f'{count} disc files written to {path}, {filled} model levels filled')


if __name__ == '__main__':
    main()
