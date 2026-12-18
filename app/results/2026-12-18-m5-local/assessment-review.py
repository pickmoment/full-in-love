"""Independent M5-F archive and sample checks. Run under Python 3 with Pillow, without -O."""
import hashlib
import io
import json
import math
import re
import statistics
import sys
import wave
import zipfile
from pathlib import Path

import PIL
from PIL import Image

ROOT = Path(__file__).resolve().parent
APP = ROOT.parents[1]
MANIFEST = '.fullinlove/project.json'
LOCK = '.fullinlove/packages.lock.json'
MUSIC = 'assets/meadow_loop.wav'
COIN = 'assets/coin.wav'
SHEET = 'assets/hero_walk.png'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def hashes(files):
    return {path: digest(data) for path, data in files.items()}


def archive(path):
    with zipfile.ZipFile(path) as zipped:
        assert zipped.testzip() is None
        assert len(zipped.namelist()) == len(set(zipped.namelist()))
        return {name: zipped.read(name) for name in zipped.namelist()}


def pcm(data):
    with wave.open(io.BytesIO(data), 'rb') as sound:
        assert (sound.getframerate(), sound.getsampwidth(), sound.getnchannels()) == (48000, 2, 1)
        frames = sound.getnframes()
        samples = sound.readframes(frames)
        assert len(samples) == 2 * frames and any(samples)
        return frames


def path_for(files, suffix):
    [path] = [p for p in files if p.endswith('/' + suffix)]
    return path


def image(data):
    with Image.open(io.BytesIO(data)) as src:
        return src.convert('RGBA')


def story():
    result = {}
    backups = []
    outputs = []
    original = image((APP / 'catalog/assets/walk.png').read_bytes())
    for engine, speed, pitch, bpm, frames in [('chrome', 240, 660, 120, 48000), ('firefox', 180, 720, 60, 96000)]:
        folder = ROOT / ('story-' + engine)
        record = json.loads((folder / 'story.json').read_bytes())
        assert not record.get('failure') and not record['errors']
        backup = archive(folder / 'walk.backup.zip')
        game = archive(folder / 'walk.zip')
        assert archive(folder / 'walk.love') == game
        assert {p: b for p, b in backup.items() if not p.startswith('.fullinlove/')} == game
        assert len(game) == 17
        meta = json.loads(backup[MANIFEST])
        lock = json.loads(backup[LOCK])
        assert digest(backup[LOCK]) == meta['packageLockHash']
        assert all(digest(backup[f['path']]) == f['hash'] for f in meta['files'])
        assert game['libs/anim8.lua'] == (APP / 'catalog/packages/anim8/anim8.lua').read_bytes()
        assert game['licenses/anim8.txt'] == (APP / 'catalog/packages/anim8/MIT.txt').read_bytes()
        [package] = lock['packages']
        assert package['name'] == 'anim8' and package['version'] == '2.3.0'
        assert all(digest(game[p]) == sha for p, sha in package['files'].items())
        runs = record['runs'][:2]
        assert len({run['runId'] for run in runs}) == 2
        if engine == 'chrome':
            [recovery_run] = record['runs'][2:]
            assert recovery_run == record['checks']['combinedFailure']['recovered']
            assert recovery_run['projectId'] != meta['projectId']
        else:
            assert len(record['runs']) == 2
        for run in runs:
            assert run['projectId'] == meta['projectId'] and run['revision'] == meta['revision']
            assert hashes(game) == run['hashes']
        lua = game['main.lua'].decode()
        assert 'player.speed = ' + str(speed) + '\n' in lua
        assert 'player.x, player.y = 100, 220' in lua
        assert 'return "초원에 남자.", "meadow"' in game['game/dialogue.lua'].decode()
        assert 'count = 24,' in game['assets/spark.lua'].decode()
        scene = json.loads(backup['.fullinlove/sources/scene/placement.json'])
        assert [(item['role'], item['x'], item['y'], item['scale']) for item in scene['items']] == [
            ('background', 0, 0, 2), ('character', 100, 220, 1)]
        animation = json.loads(backup[path_for(backup, 'animation.json')])
        assert [animation[key] for key in ('pivotX', 'pivotY', 'fps')] == [16, 32, 4]
        atlas = image(game[SHEET])
        assert atlas.size == (128, 32)
        frame_hashes = {}
        for i, letter in enumerate('ACBD'):
            offset = 32 * 'ABCD'.index(letter)
            expected = original.crop((offset, 0, offset + 32, 32))
            if letter == 'A':
                expected.putpixel((0, 0), (255, 112, 153, 128))
            cell = atlas.crop((32 * i, 0, 32 * (i + 1), 32)).tobytes()
            source = image(backup[animation['frames'][i]['pngPath']]).tobytes()
            assert cell == source == expected.tobytes(), letter
            frame_hashes[letter] = digest(cell)
        frames_lua = game['assets/hero_walk_frames.lua'].decode()
        assert re.findall(r'\bx = (\d+), y = 0, w = 32, h = 32', frames_lua) == ['0', '32', '64', '96']
        assert re.findall(r'frame = (\d+), duration = 0\.25', frames_lua) == ['1', '2', '3', '4']
        assert frames_lua.count('pivotX = 16, pivotY = 32') == 4
        music = json.loads(backup[path_for(backup, 'music.json')])
        assert [music[k] for k in ('bpm', 'loopStartBeat', 'loopEndBeat')] == [bpm, 1, 3]
        assert json.loads(backup[path_for(backup, 'sfx.json')])['pitchHz'] == pitch
        assert pcm(game[MUSIC]) == frames and pcm(game[COIN]) == 5760
        result[engine] = dict(projectId=meta['projectId'], revision=meta['revision'],
                              runIds=[r['runId'] for r in runs], files=len(game),
                              frameRGBA=frame_hashes, loopFrames=frames, coinFrames=5760,
                              archives={name: digest((folder / name).read_bytes())
                                        for name in ['walk.backup.zip', 'walk.love', 'walk.zip']})
        outputs.append(game)
        backups.append(backup)

    a, b = backups
    assert result['chrome']['projectId'] != result['firefox']['projectId']
    assert set(a) == set(b)
    changed = sorted(path for path in a if a[path] != b[path])
    assert set(changed) == {MANIFEST, 'main.lua', MUSIC, COIN, path_for(a, 'music.json'), path_for(a, 'sfx.json')}
    assert a['main.lua'].replace(b'player.speed = 240', b'player.speed = 180') == b['main.lua']
    result['changedGameFiles'] = sorted(set(changed) & set(outputs[0]))

    failed = archive(ROOT / 'story-chrome/failed.backup.zip')
    restored = archive(ROOT / 'story-chrome/recovered.zip')
    assert set(a) - set(failed) == {MUSIC} and not set(failed) - set(a)
    assert {p for p in failed if failed[p] != a[p]} == {MANIFEST, path_for(a, 'music.json')}
    assert json.loads(failed[path_for(a, 'music.json')])['bpm'] == 137
    assert restored == {**outputs[0], MUSIC: b[MUSIC]}
    assert hashes(restored) == recovery_run['hashes']
    assert pcm(restored[MUSIC]) == 96000
    result['recovery'] = dict(failedBpm=137, retainedGameFiles=len(restored) - 1, regeneratedMusic=digest(restored[MUSIC]))
    desktop = json.loads((ROOT / 'story-firefox/desktop.json').read_bytes())
    assert desktop['hashes'] == hashes(outputs[1])
    assert len(desktop['launches']) == 4
    for launch in desktop['launches']:
        assert launch['code'] == 0 and not launch['signal'] and '속도 180' in launch['out']
        if 'instrumented' in launch['label']:
            out = launch['out']
            assert 'M5 movement\t190\t85\t180' in out
            assert out.count('초원에 남자.\nmeadow') == 3
            assert re.findall(r'M5 frame\s+[.0-9]+\s+(\w)', out) == list('ACBDA')
            assert 'M5 audio\t5760\t96000' in out
    result['native'] = [run['label'] for run in desktop['launches']]
    return result


def recipes():
    settings = [
        ('speed', 120, 240), ('delay', 0.25, 1), ('requiredStars', 3, 4), ('scale', 1, 2),
        ('fps', 4, 8), (None, (1280, 720), (1024, 768)), ('count', 8, 16),
        ('soundPath', 'assets/tone.wav', 'assets/chime.wav'), ('looping', True, False)]
    expected = {f'{phase}-R0{i}-{variant}-{state}'
                for phase in ['editor', 'pinned'] for i in range(1, 10)
                for variant in (['basic', 'package'] if i == 5 else ['basic'])
                for state in ['initial', 'changed']}
    matrices = []
    checked = {}
    for engine in ['chrome', 'firefox', 'desktop']:
        folder = ROOT / ('recipes-' + engine)
        web = engine != 'desktop'
        data = json.loads((folder / ('browser.json' if web else 'desktop.json')).read_bytes())
        assert not data.get('failure') and not data.get('errors')
        source = archive(folder / 'recipe-source.backup.zip')
        if web:
            files = archive(folder / 'recipe-source.zip')
            assert hashes(files) == data['checks']['editorOutputs']['hashes']
            assert all(source[path] == contents for path, contents in files.items())
        negatives = data['checks'] if web else data
        assert len(negatives['catalogFailures']) >= 3 and len(negatives['bindingFailures']) >= 11
        matrix = {}
        for row in data['trials']:
            name = row['name']
            phase, recipe, variant, state = name.split('-')
            n = int(recipe[-1])
            key, initial, changed = settings[n - 1]
            value = initial if state == 'initial' else changed
            assert row['settings'] == ({key: value} if key else {'outputWidth': value[0], 'outputHeight': value[1]})
            log = row['log'] if web else row['stdout']
            assert ('M5 recipe OK' if phase == 'editor' else 'M2 probe OK') in log
            if web:
                assert row['started']['hashes'] == row['hashes']
            else:
                assert not row['timedOut']
            assert bool(row['locked']) == (variant == 'package')
            assert len(row['bindings']) == int(phase == 'editor' and n in [4, 5, 7, 8, 9])
            for binding in row['bindings']:
                resource = source[binding['sourcePath']]
                assert digest(resource) == binding['sha256'] == row['hashes'][binding['slotPath']]
                if n == 8:
                    assert binding['slotPath'] == value
                    samples = 5760 if state == 'initial' else 3840
                    assert pcm(resource) == samples
                    if web:
                        assert [(e['offset'], e['sampleRate'], e['samples']) for e in row['audio']] == [(0, 48000, samples)] * 2
                if n == 9:
                    assert pcm(resource) == 96000
                    if web:
                        total = sum(e['samples'] for e in row['audio'])
                        assert total > 96000 if value else total == 96000
            matrix[name] = [row[k] for k in ('settings', 'bindings', 'locked', 'hashes', 'uninstrumentedLuaSha256')]
        assert len(data['trials']) == 40 and set(matrix) == expected
        matrices.append(matrix)
        checked[engine] = dict(trials=len(matrix), bindingsRejected=len(negatives['bindingFailures']),
                               catalogRejected=len(negatives['catalogFailures']))
    assert matrices[0] == matrices[1] == matrices[2]
    checked['commonMatrixSHA256'] = digest(json.dumps(matrices[0], sort_keys=True).encode())
    return checked


def reuse():
    record = json.loads((ROOT / 'performance-desktop/desktop.json').read_bytes())
    assert record['passed'] and record['seed'] == 4205
    counts = {'story-default': 142, 'story-edited': 96, 'story-transparent-last': 96, 'R05-default': 33}
    checked = {}
    for case in record['cases']:
        name = case['label']
        assert len(case['runs']) == 2
        for run in case['runs']:
            assert run['exit'] == 0
            lines = run['lines']
            assert lines[0][0] == 'initialized' and lines[0][5] == '0'
            assert lines[-1][0] == 'done' and int(lines[-1][5]) == counts[name]
            for row in lines:
                assert row[3:5] == ['1', '4']
            if name.startswith('story-'):
                assert [r[1] for r in lines if r[0] == 'visit'] == ['forest', 'meadow'] * 3
                assert [r[2] for r in lines if r[0] == 'last-non-looping'] == ['4']
            else:
                assert [r[2] for r in lines if r[0] == 'loop'] == list('123412341')
            assert all(sha in run['log'] for sha in case['rgba'])
        if name == 'story-transparent-last':
            assert case['rgba'][-1] == digest(bytes(32 * 32 * 4))
        checked[name] = dict(runs=2, draws=counts[name], sheetLoads=1, quads=4)
    assert set(checked) == set(counts)
    return checked


def p95(values):
    # Integer nearest-rank definition without floating-point rounding.
    return sorted(values)[(95 * len(values) - 1) // 100]


def timing(engine):
    folder = ROOT / ('performance-' + engine)
    data = json.loads((folder / 'browser.json').read_bytes())
    assert data['passed'] and not data['errors']
    checks = []
    attempts = [item for item in data['attempts'] if not item.get('failure')]
    assert len(attempts) == 6 and sum(item['enabled'] for item in attempts) == 3
    assert len({item['run']['runId'] for item in attempts}) == 6
    base = attempts[0]['run']
    for item in attempts:
        run, sample = item['run'], item['sample']
        assert all(run[k] == base[k] for k in ['projectId', 'revision', 'files', 'width', 'height', 'integer'])
        assert [run[k] for k in ('width', 'height', 'integer')] == [640, 360, False]
        [config] = [c for c in run['commands'] if c['type'] == 'SetMetrics']
        assert config['enabled'] == item['enabled']
        assert len([e for e in run['events'] if e['type'] == 'Size']) == 1
        assert any(e['type'] == 'Play' for e in run['events'])
        assert {e['type'] for e in item['audio']} >= {'start', 'stop'}
        frames = run['frames']
        assert [frame['frame'] for frame in frames] == list(range(1, 722))
        clock = [frame['before'] for frame in frames[120:]]
        intervals = [t2 - t1 for t1, t2 in zip(clock, clock[1:])]
        assert len(intervals) == 600 and min(intervals) > 0
        measured = dict(fps=600000 / (clock[-1] - clock[0]), median=statistics.median(intervals), p95=p95(intervals))
        assert all(math.isclose(measured[k], sample[k], rel_tol=1e-12) for k in measured)
        reports = [e for e in run['events'] if e['type'] == 'Performance' and e['lastFrame'] <= 721]
        assert bool(reports) == item['enabled']
        last = None
        for report in reports:
            assert all(report[k] == run[k] for k in ['projectId', 'revision', 'runId'])
            assert report['epoch'] == config['epoch']
            end = report['lastFrame']
            start = end - report['intervals']
            assert last is None or last == start
            last = end
            rows = frames[start - 1:end]
            assert len(rows) == report['intervals'] + 1 and len(rows) > 1
            assert rows[-1]['before'] - rows[0]['after'] <= report['elapsedMs'] <= rows[-1]['after'] - rows[0]['before']
            assert report['fps']['value'] == 1000 * report['intervals'] / report['elapsedMs']
            low = [b['before'] - a['after'] for a, b in zip(rows, rows[1:])]
            high = [b['after'] - a['before'] for a, b in zip(rows, rows[1:])]
            for k, compute in [('median', statistics.median), ('p95', p95)]:
                assert compute(low) <= report['frameMs']['value'][k] <= compute(high)
            for k in ['drawCalls', 'textureBytes']:
                assert report[k] == {'status': 'unavailable', 'reason': 'unsupported'}
        checks.append(dict(runId=run['runId'], enabled=item['enabled'], reports=len(reports), **measured))
    for mode in ['enabled', 'disabled']:
        for ext in ['zip', 'love']:
            assert hashes(archive(folder / (mode + '.' + ext))) == base['files']
    life = data['lifecycle']
    old = life['old']
    commands = [c for c in old['commands'] if c['type'] == 'SetMetrics']
    assert [c['enabled'] for c in commands] == [True, False, True, True]
    assert all(b['epoch'] > a['epoch'] for a, b in zip(commands, commands[1:]))
    assert life['restarted']['revision'] == old['revision'] and life['restarted']['runId'] != old['runId']
    assert life['force']['commands'][-1]['type'] == 'Terminate'
    assert life['narrow']['width'] == life['narrow']['scrollWidth'] == 360
    return dict(visibility=life['visibility'], sample=checks, reports=sum(r['reports'] for r in checks),
                build=data['build']['runner'], gameFiles=len(base['files']))


if __name__ == '__main__':
    if not __debug__:
        raise RuntimeError('Checks require assertions')
    checks = {'story': story, 'recipes': recipes, 'reuse': reuse,
              'chrome': lambda: timing('chrome'), 'firefox': lambda: timing('firefox')}
    results = {name: checks[name]() for name in sys.argv[1:] or checks}
    print(json.dumps(dict(python=sys.version.split()[0], pillow=PIL.__version__, checks=results),
                     ensure_ascii=False, indent=2))
