"""Transcribe authorized spoken English audio using the original EVL settings."""
import argparse
import json
from pathlib import Path


def format_ts(seconds: float) -> str:
    # Preserve the original EVL timestamp conversion.
    h = int(seconds // 3600)
    m = int((seconds % 3600) // 60)
    s = int(seconds % 60)
    ms = int((seconds - int(seconds)) * 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('audio', type=Path, help='Authorized local M4A or MP3 speech audio')
    parser.add_argument('--output', type=Path, help='Destination English SRT; default alongside audio')
    parser.add_argument('--replace', action='store_true', help='Explicitly replace a previous completed SRT')
    args = parser.parse_args()
    audio = args.audio
    if not audio.is_file() or audio.suffix.lower() not in {'.m4a', '.mp3'}:
        parser.error('Provide an existing M4A or MP3 file')
    out = args.output or audio.with_suffix('.srt')
    if out.resolve() == audio.resolve():
        parser.error('Output must not overwrite audio')
    if out.exists() and not args.replace:
        parser.error('Completed SRT already exists; validate and reuse it, or use --replace explicitly')
    out.parent.mkdir(parents=True, exist_ok=True)
    partial = out.with_name(out.name + '.partial')
    if partial.exists():
        parser.error('Incomplete transcription exists; back it up and move it aside before restarting ASR')
    from faster_whisper import WhisperModel
    model = WhisperModel('medium', device='cpu', compute_type='int8')
    segments, info = model.transcribe(str(audio), language='en', beam_size=5)
    count = 0
    with partial.open('x', encoding='utf-8') as f:
        for count, seg in enumerate(segments, 1):
            f.write(f'{count}\n{format_ts(seg.start)} --> {format_ts(seg.end)}\n{seg.text.strip()}\n\n')
            f.flush()
    if not count:
        raise RuntimeError('No speech segments returned; partial retained, no completed SRT created')
    # Only a completed ASR run becomes the final source; partial material is not publishable.
    partial.replace(out)
    print(json.dumps({'source': 'ASR', 'file': str(out), 'cueCount': count,
                      'model': 'medium', 'device': 'cpu', 'compute_type': 'int8',
                      'language': 'en', 'beam_size': 5}, ensure_ascii=False))


if __name__ == '__main__':
    main()
