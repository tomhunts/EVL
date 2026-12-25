import re,json,sys,html
from pathlib import Path
from urllib.parse import urlparse,parse_qs

def parse(path):
    raw=Path(path).read_text(encoding='utf-8-sig')
    result=[]
    def ms(t):
        parts=t.replace('.',',').replace(',',':').split(':')
        h,m,s,f=map(int,(['0'] if len(parts)==3 else [])+parts)
        assert m<60 and s<60
        return ((h*60+m)*60+s)*1000+f
    for block in re.split(r'\n\s*\n',raw.strip()):
        if '-->' not in block:continue
        lines=block.splitlines()
        k=next(i for i,l in enumerate(lines) if '-->' in l)
        a,b=re.findall(r'(?:\d+:)?\d{2}:\d{2}[,.]\d{3}',lines[k])
        en=html.unescape(re.sub('<[^>]*>','',' '.join(lines[k+1:]))).strip()
        assert en and ms(a)<ms(b) and (not result or ms(a)>=result[-1]['startMs']),block
        result.append(dict(id=len(result)+1,startMs=ms(a),endMs=ms(b),en=en))
    assert result and len(result)==raw.count('-->')
    return result

def stamp(t):
    return '%02d:%02d:%02d,%03d'%(t//3600000,t//60000%60,t//1000%60,t%1000)

def vocab_matches(word, en):
    # Require whole-word boundaries, allowing literal phrases and punctuation.
    return bool(re.search(r'(?<!\w)' + re.escape(word) + r'(?!\w)', en, re.IGNORECASE))


def validate_notes(rows, data):
    if not isinstance(data, list) or len(rows) != len(data):
        raise ValueError('Source and notes cue counts differ')
    for c,d in zip(rows,data):
        if c['id'] != d.get('id') or not all(isinstance(d.get(k),str) and d[k].strip() and '\n' not in d[k] and '\r' not in d[k] for k in ('zh','note')):
            raise ValueError(f"Invalid notes for cue {c['id']}")
        if not isinstance(d.get('vocabs'),list) or not d['vocabs']:
            raise ValueError(f"Missing vocabulary for cue {c['id']}")
        for v in d['vocabs']:
            if not all(isinstance(v.get(k),str) and v[k].strip() for k in ('word','meaning','example')) or not vocab_matches(v['word'],c['en']):
                raise ValueError(f"Vocabulary is not a complete source expression at cue {c['id']}: {v.get('word')!r}")


def build(url,source,notes,title,dest):
    u=urlparse(url)
    assert u.scheme in ['http','https'] and u.hostname in ['www.youtube.com','youtube.com','m.youtube.com','youtu.be','music.youtube.com']
    vid=parse_qs(u.query).get('v',[u.path.rstrip('/').split('/')[-1]])[0]
    assert re.fullmatch('[A-Za-z0-9_-]{11}',vid) and title.strip()
    rows=parse(source)
    data=json.loads(Path(notes).read_text(encoding='utf8'))
    validate_notes(rows, data)
    blocks=[]
    for c,d in zip(rows,data):
        c.update(zh=d['zh'],note=d['note'],vocabs=d['vocabs'])
        blocks.append(f"{c['id']}\n{stamp(c['startMs'])} --> {stamp(c['endMs'])}\n{c['en']}\n{c['zh']}")
    folder=Path(dest);folder.mkdir(parents=True,exist_ok=True)
    obj=dict(format='videolab/1',videoId=vid,title=title,url='https://www.youtube.com/watch?v='+vid,cues=rows)
    (folder/(vid+'.videolab.json')).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf8')
    (folder/(vid+'.en-zh.srt')).write_text('\n\n'.join(blocks)+'\n',encoding='utf8')
    print(vid,len(rows),stamp(rows[-1]['endMs']))
if __name__=='__main__':
    if len(sys.argv)==2:print(json.dumps(parse(sys.argv[1]),ensure_ascii=False,indent=2))
    else:build(*sys.argv[1:])
