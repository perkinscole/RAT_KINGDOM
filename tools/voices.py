#!/usr/bin/env python3
"""Records a voice for every line of dialogue, into public/assets/voices.

voices.bin is every recording end to end (mp3). voices.json says how long each lasts, where it starts, and its size.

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
    'A voice under the throne': ('bm_fable', 1.0, pitch(1.08) + ',' + MUFFLED), 'A voice behind the gate': ('bm_fable', 1.0, pitch(1.08) + ',' + MUFFLED),
    'Somebody very tall': ('am_onyx', 0.9, pitch(0.74) + ',' + ECHO), 'King Gnawbert': ('am_onyx', 0.95, pitch(0.74) + ',' + ECHO), 'Mal Practice': ('bm_lewis', 0.9, pitch(0.84) + ',' + ECHO), 'The Piper': ('af_nicole', 0.85, pitch(0.86) + ',aecho=0.8:0.8:140|290:0.45|0.3,volume=1.6'),
}

def code(name, text):  # the same sum as in audio.js
    h = 2166136261
    for b in f'{name}|{text}'.encode(): h = ((h ^ b) * 16777619) & 0xFFFFFFFF
    return f'{h:08x}'

STR = r"'((?:[^'\\]|\\.)*)'"
def strings(s): return [re.sub(r'\\(.)', r'\1', t) for t in re.findall(STR, s)]

lines = {}
for f in sorted(SRC.glob('*.js')):
    s = f.read_text()
    for name, text in re.findall(rf"\.tell\({STR}, {STR}", s): name, text = strings(f"'{name}' '{text}'"); lines[code(name, text)] = (name, text)

OUT.mkdir(parents=True, exist_ok=True); book, pack = OUT / 'voices.json', OUT / 'voices.bin'; clips = {}
if book.exists(): old = pack.read_bytes(); clips = {h: (sec, old[at:at + size]) for h, (sec, at, size) in json.loads(book.read_text()).items() if h in lines}
def save():
    data, index = b'Rat Kingdom voices\n', {}  # so nothing mistakes the whole file for one recording
    for h in sorted(clips): sec, clip = clips[h]; index[h] = [sec, len(data), len(clip)]; data += clip
    pack.write_bytes(data); book.write_text('{\n' + ',\n'.join(f'"{h}": {json.dumps(v)}' for h, v in index.items()) + '\n}\n')
todo = [h for h in lines if h not in clips]; print(len(lines), 'lines,', len(todo), 'to record')
if todo:
    import soundfile
    from kokoro_onnx import Kokoro
    where = pathlib.Path(sys.argv[1]); model = Kokoro(str(where / 'kokoro-v1.0.onnx'), str(where / 'voices-v1.0.bin'))
    for h in todo:
        name, text = lines[h]; voice, speed, fx = CAST[name]
        words = re.sub(r"\b([A-Z]{3,})\b", lambda m: m[1].lower(), text)  # or it spells out shouting
        audio, rate = model.create(words, voice=voice, speed=speed, lang='en-gb'); soundfile.write('/tmp/line.wav', audio, rate)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/line.wav', '-af', (fx + ',' if fx else '') + 'loudnorm=I=-17:TP=-2,aresample=24000', '-ac', '1', '-b:a', '48k', '/tmp/line.mp3'], check=True)
        clips[h] = (round(len(audio) / rate, 2), pathlib.Path('/tmp/line.mp3').read_bytes()); print(name, text, flush=True)
save()
