"""Keep validated, resumable notes batches bound to a specific audio-derived SRT."""
import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path
from build import parse, validate_notes


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write(path, obj):
    tmp = path.with_name(path.name + '.tmp')
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    tmp.replace(path)


def identity(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def init(folder, video_id, source, provenance):
    if not re.fullmatch(r'[A-Za-z0-9_-]{11}', video_id):
        raise ValueError('Invalid video ID')
    folder.mkdir(parents=True, exist_ok=True)
    m = folder / 'manifest.json'
    expected = {'videoId': video_id, 'sourceSha256': identity(source),
                'cueCount': len(parse(source)), 'provenance': provenance}
    if m.exists():
        if read(m) != expected or identity(folder/'source.en.srt') != expected['sourceSha256']:
            raise ValueError('Checkpoint belongs to another source/version; use a new directory')
        return
    if any(folder.iterdir()):
        raise ValueError('Use an empty directory for a new checkpoint')
    shutil.copyfile(source, folder/'source.en.srt')
    write(m, expected)


def state(folder):
    manifest = read(folder/'manifest.json')
    source = folder/'source.en.srt'
    if identity(source) != manifest['sourceSha256']:
        raise ValueError('Source SRT hash mismatch')
    rows = parse(source)
    if len(rows) != manifest['cueCount']:
        raise ValueError('Source cue count mismatch')
    merged = {}
    for path in sorted(folder.glob('batch-*.json')):
        items = read(path)
        if not items:
            raise ValueError(f'Empty batch {path.name}')
        first, last = items[0]['id'], items[-1]['id']
        if not (1 <= first <= last <= len(rows)) or [x['id'] for x in items] != list(range(first, last+1)):
            raise ValueError(f'Invalid contiguous range: {path.name}')
        validate_notes(rows[first-1:last], items)
        for item in items:
            if item['id'] in merged:
                raise ValueError(f'Duplicate cue {item["id"]}')
            merged[item['id']] = item
    return rows, merged


def record(folder, notes):
    rows, existing = state(folder)
    items = read(notes)
    if not items:
        raise ValueError('Empty notes batch')
    first, last = items[0]['id'], items[-1]['id']
    if not (1 <= first <= last <= len(rows)) or [x['id'] for x in items] != list(range(first,last+1)):
        raise ValueError('Batch must contain a contiguous range of source cue IDs')
    validate_notes(rows[first-1:last], items)
    path = folder/f'batch-{first:06d}-{last:06d}.json'
    if path.exists() and read(path) == items:
        return
    if any(i in existing for i in range(first,last+1)):
        raise ValueError('Batch overlaps existing checkpoint; do not silently overwrite')
    write(path, items)


def status(folder):
    rows, existing = state(folder)
    missing = [i for i in range(1,len(rows)+1) if i not in existing]
    # Compact ranges keep long-video checkpoints readable.
    ranges = []
    for i in missing:
        if ranges and i == ranges[-1][1]+1:
            ranges[-1][1] = i
        else:
            ranges.append([i,i])
    return {'cueCount':len(rows),'completed':len(existing),'missingRanges':ranges}


def merge(folder, output):
    rows, existing = state(folder)
    if len(existing) != len(rows):
        raise ValueError(f'Incomplete checkpoint: {status(folder)}')
    notes = [existing[i] for i in range(1,len(rows)+1)]
    validate_notes(rows, notes)
    write(output, notes)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    p = sub.add_parser('init'); p.add_argument('folder',type=Path); p.add_argument('video_id'); p.add_argument('source',type=Path); p.add_argument('--provenance',required=True, choices=['asr','provided-srt','official-caption','reviewed-asr'])
    p = sub.add_parser('record'); p.add_argument('folder',type=Path); p.add_argument('notes',type=Path)
    p = sub.add_parser('status'); p.add_argument('folder',type=Path)
    p = sub.add_parser('merge'); p.add_argument('folder',type=Path); p.add_argument('output',type=Path)
    a = parser.parse_args()
    if a.command == 'init': init(a.folder, a.video_id, a.source, a.provenance)
    elif a.command == 'record': record(a.folder,a.notes)
    elif a.command == 'merge': merge(a.folder,a.output)
    print(json.dumps(status(a.folder),ensure_ascii=False))


if __name__ == '__main__': main()
