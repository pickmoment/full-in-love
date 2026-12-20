"""Offline only. From app/ with numpy, TinySoundFont tsf.h and FluidR3_GM.sf2:
cc -I/path/to/header -O2 scripts/render-notes.c -o /tmp/render-notes -lm
python3 scripts/pack-instruments.py /tmp/render-notes /path/to/FluidR3_GM.sf2
"""
import pathlib
import struct
import subprocess
import sys
import numpy as np

# GM program, lowest anchor, number of anchors, sustained.
voices = {
    'piano': (0, 36, 7, False), 'celesta': (8, 52, 5, False),
    'marimba': (12, 45, 5, False), 'nylon': (24, 43, 5, False),
    'steel': (25, 43, 5, False), 'clean': (27, 43, 5, False),
    'drive': (29, 43, 5, True), 'upright': (32, 28, 4, False),
    'finger': (33, 28, 4, False), 'violin': (40, 55, 5, True),
    'cello': (42, 36, 5, True), 'pizz': (45, 42, 5, False),
    'harp': (46, 44, 6, False), 'strings': (48, 40, 6, True),
    'choir': (52, 48, 5, True), 'trumpet': (56, 55, 4, True),
    'horn': (60, 41, 5, True), 'clarinet': (71, 52, 5, True),
    'flute': (73, 60, 4, True), 'kit': (0, 36, 6, False),
}
for name, (program, low, count, sustain) in voices.items():
    kit = name == 'kit'
    keys = [36, 38, 42, 46, 45, 39] if kit else range(low, low+count*8, 8)
    frames = 22050 if kit else 33075 if sustain else 44100
    commands = ''.join(f'{128 if kit else 0} {program} {key} {frames}\n' for key in keys)
    raw = subprocess.check_output(sys.argv[1:], input=commands.encode())
    data = bytearray()
    for i, x in enumerate(np.frombuffer(raw, dtype='f').reshape(count, frames)):
        peak = max(abs(x))
        assert peak > 0
        x = x[max(0, np.argmax(abs(x) > peak*.005)-16):].astype(float)
        loop = 0
        if sustain:
            # Crossfade at the closest matching phase, leaving the original attack intact.
            size = 3000
            start = 12000
            target = x[start-size:start]
            end = len(x) - 1024 + np.argmax(np.correlate(x[-1024-size:], target, 'valid'))
            x = x[:end]
            x[-size:] += (target-x[-size:]) * np.sin(np.linspace(0, np.pi/2, size))**2
            loop = start
        else:
            x = x[:min(len(x), np.flatnonzero(abs(x) > peak*.002)[-1]+500)]
            fade = min(len(x)//4, 3600)
            x[-fade:] *= np.linspace(1, 0, fade)
        rms = np.sqrt(np.mean(x[:10000]**2))
        x *= min(.94/max(abs(x)), .19/rms)
        data += struct.pack('<BHH', 36+i if kit else keys[i], len(x), loop)
        data += np.round(x*32767).astype('<i2').tobytes()
    pathlib.Path('public/instruments', name+'.bin').write_bytes(data)
