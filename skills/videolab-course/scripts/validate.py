"""Check the published course bundle without altering the source or timestamps."""
import json
import re
from datetime import date, datetime
from pathlib import Path
from build import stamp, vocab_matches


META_FIELDS = ('url','titleEn','titleZh','publisher','category','publishedAt','uploadedAt')
OPTIONAL_META = ('subject','cueCount','difficulty','featured','dailyCue','summary','seoTitle','seoDescription','shortTitle')


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate_bundle(folder, index, *, strict=False):
    folder = Path(folder)
    vid = folder.name
    meta = json.loads((folder/'metadata.json').read_text(encoding='utf-8'))
    course = json.loads((folder/(vid+'.videolab.json')).read_text(encoding='utf-8'))
    require(course.get('format') == 'videolab/1' and course.get('videoId') == vid, f'{vid}: invalid course identity')
    require(all(isinstance(meta.get(k),str) and meta[k].strip() for k in META_FIELDS), f'{vid}: incomplete metadata')
    require(course.get('url') == meta['url'], f'{vid}: URL mismatch')
    if strict:
        require(isinstance(meta.get('subject'),str) and meta['subject'].strip(), f'{vid}: subject required')
        date.fromisoformat(meta['publishedAt'])
        require(datetime.fromisoformat(meta['uploadedAt'].replace('Z','+00:00')).tzinfo is not None, f'{vid}: uploadedAt timezone required')
    if isinstance(index,dict):
        for k in META_FIELDS:
            require(index.get(k) == meta[k],f'{vid}: index/metadata mismatch for {k}')
        for k in OPTIONAL_META:
            if strict or k in index and k in meta:
                require(index.get(k) == meta.get(k),f'{vid}: index/metadata mismatch for {k}')
    elif strict:
        raise ValueError(f'{vid}: new/revised course requires full index object')
    cues = course.get('cues')
    require(isinstance(cues,list) and cues,f'{vid}: missing cues')
    for obj in (meta,index):
        if isinstance(obj,dict) and ('cueCount' in obj or strict):
            require(type(obj.get('cueCount')) is int and obj['cueCount']==len(cues),f'{vid}: cueCount must equal {len(cues)}')
    raw = (folder/(vid+'.en-zh.srt')).read_text(encoding='utf-8-sig').strip()
    blocks = re.split(r'\n\s*\n',raw)
    require(len(blocks)==len(cues),f'{vid}: SRT/JSON cue counts differ')
    overlaps = word_warnings = 0
    prev_start = prev_end = -1
    for n,(block,cue) in enumerate(zip(blocks,cues),1):
        label = f'{vid} cue {n}'
        require(cue.get('id')==n,f'{label}: nonsequential cue ID')
        start,end = cue.get('startMs'),cue.get('endMs')
        require(type(start) is int and type(end) is int and 0<=start<end and start>=prev_start,f'{label}: invalid timestamps')
        if start<prev_end: overlaps += 1
        prev_start,prev_end = start,end
        for k in ('en','zh','note'):
            require(isinstance(cue.get(k),str) and cue[k].strip(),f'{label}: empty {k}')
        lines = block.splitlines()
        require(len(lines)==4 and lines[0].strip()==str(n),f'{label}: SRT block must contain index, timing, English and Chinese')
        timing=lines[1].strip()
        require(timing==f'{stamp(start)} --> {stamp(end)}',f'{label}: SRT/JSON timestamps differ')
        require(lines[2].strip()==cue['en'].strip() and lines[3].strip()==cue['zh'].strip(),f'{label}: SRT/JSON text differs')
        vocab = cue.get('vocabs')
        require(isinstance(vocab,list) and bool(vocab),f'{label}: missing vocabulary')
        for v in vocab:
            require(all(isinstance(v.get(k),str) and v[k].strip() for k in ('word','meaning','example')),f'{label}: incomplete vocabulary')
            if not vocab_matches(v['word'],cue['en']):
                if strict: raise ValueError(f'{label}: vocabulary is not a whole source expression: {v["word"]!r}')
                word_warnings+=1
    return overlaps,word_warnings
