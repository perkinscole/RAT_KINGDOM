#!/usr/bin/env python3
"""Records a voice for every line of dialogue and every shout, into public/assets/voices.

Placeholder voices, made with Kokoro (an open speech model, Apache 2.0). Only new or changed lines are recorded.
  pip install kokoro-onnx soundfile, and have ffmpeg
  python3 tools/voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin>
"""
import json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'public/src', ROOT / 'public/assets/voices'
ECHO, MUFFLED = 'aecho=0.8:0.7:60|110:0.35|0.2', 'lowpass=f=900,volume=1.8'
def pitch(k): return f'asetrate={round(24000 * k)},aresample=24000,atempo={1 / k:.4f}'
# who: (voice, speed, sound effect)
CAST = {
    'Elder Berry': ('bm_george', 0.92, None), 'Elder Flower': ('bf_isabella', 0.88, pitch(0.93)), 'Brother Ale': ('bm_lewis', 0.95, None), 'Barry Cade': ('bm_daniel', 1.05, pitch(0.92)),
    'Constance Worry': ('bf_alice', 1.05, None), 'Gord Zola': ('bm_fable', 1.0, pitch(0.94)), 'Porter Cullis': ('bm_daniel', 1.0, pitch(1.07)), 'Stu Pott': ('am_santa', 1.05, None), 'King Dom': ('bm_fable', 0.95, pitch(1.08)),
    'A voice under the throne': ('bm_fable', 1.0, pitch(1.08) + ',' + MUFFLED), 'A voice behind the gate': ('bm_fable', 1.0, pitch(1.08) + ',' + MUFFLED), 'A voice from a drain': ('bf_lily', 0.9, pitch(1.3) + ',' + ECHO), 'A cow, probably': ('bm_lewis', 0.6, pitch(0.75)), 'Someone behind you': ('bf_lily', 1.0, None),
    'Somebody very tall': ('am_onyx', 0.9, pitch(0.74) + ',' + ECHO), 'King Gnawbert': ('am_onyx', 0.95, pitch(0.74) + ',' + ECHO), 'Mal Practice': ('bm_lewis', 0.9, pitch(0.84) + ',' + ECHO), 'The Piper': ('af_nicole', 0.85, pitch(0.86) + ',aecho=0.8:0.8:140|290:0.45|0.3,volume=1.6'),
}
CROWD = ['bm_fable', 'bf_emma', 'bm_lewis', 'bf_lily', 'bm_daniel', 'bf_alice', 'bm_george', 'bf_isabella']

def code(name, text):  # the same sum as in audio.js
    h = 2166136261
    for b in f'{name}|{text}'.encode(): h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return f'{h:08x}'

STR = r"'((?:[^'\\]|\\.)*)'"
def strings(s): return [re.sub(r'\\(.)', r'\1', t) for t in re.findall(STR, s)]
def call(s, i):  # the text from an opening bracket to its partner, minding quotes
    depth, q = 0, False
    for j in range(i, len(s)):
        c = s[j]
        if q: q = not (c == "'" and s[j - 1] != '\\')
        elif c == "'": q = True
        elif c in '([{': depth += 1
        elif c in ')]}':
            depth -= 1
            if not depth: return s[i:j + 1]

lines = {}
for f in sorted(SRC.glob('*.js')):
    s = f.read_text()
    for name, text in re.findall(rf"\.tell\({STR}, {STR}", s): name, text = strings(f"'{name}' '{text}'"); lines[code(name, text)] = (name, text)
    shouts = [call(s, m.end() - 1) for m in re.finditer(r'\.bark\(', s)] + [call(s, m.end() - 1) for m in re.finditer(r'const (?:BARKS|says) = [\[{]', s)]
    for text in {t for c in shouts for t in strings(c)} - {'flee', 'saved', 'hurt'}: lines[code('', text)] = ('', text)

OUT.mkdir(parents=True, exist_ok=True); book = OUT / 'voices.json'; done = json.loads(book.read_text()) if book.exists() else {}
for old in set(done) - set(lines): (OUT / f'{old}.mp3').unlink(missing_ok=True); del done[old]
todo = [h for h in lines if h not in done or not (OUT / f'{h}.mp3').exists()]; print(len(lines), 'lines,', len(todo), 'to record')
if todo:
    import soundfile
    from kokoro_onnx import Kokoro
    where = pathlib.Path(sys.argv[1]); model = Kokoro(str(where / 'kokoro-v1.0.onnx'), str(where / 'voices-v1.0.bin'))
    for h in todo:
        name, text = lines[h]; voice, speed, fx = CAST[name] if name else (CROWD[int(h, 16) % len(CROWD)], 1.15, None)
        words = re.sub(r"\b([A-Z]{3,})\b", lambda m: m[1].lower(), text)  # or it spells out shouting
        audio, rate = model.create(words, voice=voice, speed=speed, lang='en-gb'); soundfile.write('/tmp/line.wav', audio, rate)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/line.wav', '-af', (fx + ',' if fx else '') + 'loudnorm=I=-17:TP=-2,aresample=24000', '-ac', '1', '-b:a', '48k', str(OUT / f'{h}.mp3')], check=True)
        done[h] = round(len(audio) / rate, 2); book.write_text(json.dumps(done, indent=0, sort_keys=True)); print(name or '(shout)', text, flush=True)
