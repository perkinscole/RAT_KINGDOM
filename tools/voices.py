#!/usr/bin/env python3
"""Records a voice for every line of dialogue, into public/assets/voices.

voices.bin is every recording end to end (mp3). voices.json says how long each lasts, where it starts, and its size.

Made with ElevenLabs, which charges by the letter. Only new or changed lines are recorded. voices.txt says how each is acted.
Needs ffmpeg, and an ElevenLabs key in ELEVENLABS_API_KEY. Never write the key in a file here: this repository is public.
  python3 tools/voices.py                 record lines that have no recording
  python3 tools/voices.py --redo Barry    record again every line whose speaker or words contain "Barry" ("" for all)
  python3 tools/voices.py --check         say what would be recorded, and record nothing
"""
import json, os, pathlib, re, subprocess, sys, tempfile, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'public/src', ROOT / 'public/assets/voices'
RATE, MODEL = 44100, 'eleven_v3'
MUFFLED = 'lowpass=f=1100,volume=1.6'
def pitch(k): return f'asetrate={round(RATE * k)},aresample={RATE},atempo={1 / k:.4f}'
# who: (ElevenLabs voice, sound effect). The names in the comments are what ElevenLabs calls the voices.
CAST = {
    'Elder Berry': ('BBfN7Spa3cqLPH1xAS22', None),  # Beezle Wheezelby
    'Elder Flower': ('kkPJzQOWz2Oz9cUaEaQd', None),  # Beatrice
    'Brother Ale': ('9TYDukkUVpJPDSIuv3ir', None),  # Darren, Irish
    'Barry Cade': ('sQGQZsvZ9uPuxtTy1uNh', None),  # Jim, Cockney
    'Constance Worry': ('RU8huomG1ebFQW6nNko3', None),  # Maria, Manchester
    'Gord Zola': ('wo6udizrrtpIxWGp2qJk', None),  # Northern Terry
    'Porter Cullis': ('2LslKNCAKrrgSuf8fLbc', None),  # John, London
    'Stu Pott': ('7rQX8r6PVq3gfJ8rZzyE', None),  # John North
    'King Dom': ('7cOBG34AiHrAzs842Rdi', None),  # Tarquin
    'A voice under the throne': ('7cOBG34AiHrAzs842Rdi', MUFFLED), 'A voice behind the gate': ('7cOBG34AiHrAzs842Rdi', MUFFLED),  # King Dom, hiding
    'Somebody very tall': ('M5E055lOUxMi0kJpGyE9', pitch(0.84) + ',aecho=0.8:0.7:60|110:0.3|0.18'), 'King Gnawbert': ('M5E055lOUxMi0kJpGyE9', pitch(0.84) + ',aecho=0.8:0.7:60|110:0.3|0.18'),  # Gravel Midnight
    'Mal Practice': ('agL69Vji082CshT65Tcy', pitch(0.94) + ',aecho=0.8:0.7:70|130:0.25|0.15'),  # Lance Blackwood
    'The Piper': ('1BfrkuYXmEwp8AWqSLWk', pitch(0.9) + ',aecho=0.8:0.8:140|290:0.4|0.25'),  # Declan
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
acted = {}  # the line as the game has it -> the line with its directions
for row in (ROOT / 'tools/voices.txt').read_text().splitlines():
    if row.strip() and not row.startswith('#'): name, text = row.split(': ', 1); acted[name, re.sub(r'\[[^\]]*\] *', '', text)] = text
for name, text in acted:
    if code(name, text) not in lines: print('voices.txt has a line the game does not:', name, '|', text)

def record(name, text):
    """One line from ElevenLabs, as mp3."""
    body = {'text': acted.get((name, text), text), 'model_id': MODEL, 'language_code': 'en', 'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75}}
    ask = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{CAST[name][0]}?output_format=mp3_44100_128', json.dumps(body).encode(), {'Content-Type': 'application/json', 'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'missing')})
    try: return urllib.request.urlopen(ask, timeout=120).read()
    except urllib.error.HTTPError as e: raise SystemExit(f'ElevenLabs said no ({e.code}): {e.read().decode()[:400]}')

# Cuts the quiet off both ends, adds the effect, and makes every line as loud as the next.
TRIM = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.12,areverse'
def finish(raw, fx):
    with tempfile.TemporaryDirectory() as d:
        a, b = f'{d}/a.mp3', f'{d}/b.mp3'; pathlib.Path(a).write_bytes(raw)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', a, '-af', f'aresample={RATE},{TRIM},{fx + "," if fx else ""}loudnorm=I=-17:TP=-2,aresample={RATE}', '-ac', '1', '-b:a', '64k', '-map_metadata', '-1', b], check=True)
        sec = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', b], check=True, capture_output=True, text=True).stdout
        return round(float(sec), 2), pathlib.Path(b).read_bytes()

redo = sys.argv[sys.argv.index('--redo') + 1].lower() if '--redo' in sys.argv else None
todo = [h for h, line in lines.items() if h not in clips or (redo is not None and redo in ' '.join(line).lower())]
print(len(lines), 'lines,', len(todo), 'to record,', sum(len(acted.get(lines[h], lines[h][1])) for h in todo), 'letters')
if '--check' in sys.argv: sys.exit()
takes = os.environ.get('VOICE_TAKES')  # a folder to keep the untouched recordings in, so effects can change without paying again
def make(h):
    name, text = lines[h]; kept = pathlib.Path(takes, h + '.mp3') if takes else None
    raw = kept.read_bytes() if kept and kept.exists() else record(name, text)
    if kept: kept.write_bytes(raw)
    clips[h] = finish(raw, CAST[name][1]); print(name, '|', text, clips[h][0], flush=True)
pool = ThreadPoolExecutor(3)  # small plans allow only a few at once
try:
    for done in [pool.submit(make, h) for h in todo]: done.result()
finally: pool.shutdown(cancel_futures=True); save()  # keep what was paid for, even after an error
