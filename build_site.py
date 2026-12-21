"""Build public EVL pages using only the Python standard library."""
import json
import re
from datetime import datetime
from html import escape as e
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
BASE = 'https://tomhunts.github.io/EVL/'
INTRO = {
    'fEjvSbI_PT4': '从心跳停止后的几秒钟开始，听旁白怎样用时间短语和状态变化描述人体反应。',
    'q_53uA4ynno': '围绕 Stop Asian Hate 运动的讨论，听辨评论者怎样回顾事件、转换话题并表达立场。',
    '5_Fayfx2NUM': '围绕康复经历练习描述个人感受和权衡选择。本课采用原创双语学习例句，并非视频逐字稿。',
    'dA7qMQp5jQg': '从 xQc 与直播编程的话题入手，练习跟上主播快速的提问、停顿和即兴回应。',
    'tKg6ab54hhI': '一款 AI 游戏为何在 Steam 走红？跟着评论者区分游戏介绍、玩家反馈与个人评价。',
    'ZuK3-j45OYI': '从游戏难度调整听起，练习听懂百分比、技能削弱和副本机制相关的英语说法。',
    'JtqP8AufO64': '听马斯克怎样谈论超级智能。留意访谈中的比喻、数量级和对未来的推测。',
    'EHLI2WZUtXs': '从罗马共和国到帝国，借历史叙事练习追踪人物指代、事件先后和政权更替。',
    'drOg1MMECHI': '跟随 Anthropic 首席执行官达里奥·阿莫迪的访谈，练习从长回答中找出观点、举例和限定条件。',
    'RYn8d5hmKgw': '听 Nate Soares 讨论人工智能风险，练习分辨访谈中的证据、假设与追问。',
    'KfODG5REyss': '从液氦实验进入量子物理，听讲解者如何描述超流现象、提出疑问并解释观察结果。',
}


GROUPS = {
    '科学与自然': ['人体与健康', '疾病与免疫', '生命与演化', '天文与宇宙', '地球与气候', '物理与数学'],
    'AI 与科技': ['人工智能与数字技术', '航天与太空探索', '能源与工程'],
    '人文与社会': ['心理与认知', '哲学与人生', '历史与文明', '社会与经济'],
    '游戏与文化': ['游戏与直播', '媒体与创作', '语言与阅读'],
}
PARENT = {subject: group for group, subjects in GROUPS.items() for subject in subjects}
SUBJECTS = json.loads((ROOT / 'topics.json').read_text(encoding='utf-8'))
# Editorial estimates account for informal speech, density and specialist terms.
LEVEL = {'fEjvSbI_PT4':'B2', 'q_53uA4ynno':'C1', '5_Fayfx2NUM':'B1',
         'dA7qMQp5jQg':'C1', 'tKg6ab54hhI':'B2', 'ZuK3-j45OYI':'C1',
         'JtqP8AufO64':'C1', 'EHLI2WZUtXs':'B2', 'drOg1MMECHI':'C1',
         'RYn8d5hmKgw':'C1', 'KfODG5REyss':'C1'}
PICKS = ['fEjvSbI_PT4', 'KfODG5REyss', 'EHLI2WZUtXs', 'drOg1MMECHI']
# Use human-selected cue numbers so intros and ads don't lead the daily exercise.
DAILY = {'fEjvSbI_PT4':3, 'KfODG5REyss':3, 'EHLI2WZUtXs':3,
         'tKg6ab54hhI':8, 'JtqP8AufO64':7, 'drOg1MMECHI':4, 'ZuK3-j45OYI':3}


def listening_level(cues):
    # A practice suggestion only. Estimate pace and density of longer words.
    words = re.findall(r"[A-Za-z]+(?:'[A-Za-z]+)?", ' '.join(c['en'] for c in cues))
    wpm = len(words) * 60000 / cues[-1]['endMs']
    long_ratio = sum(len(w) >= 8 for w in words) / max(1, len(words))
    score = wpm + 200 * (long_ratio - .12)
    return 'B1' if score < 145 else 'B2' if score < 185 else 'C1'


def subject_of(entry, vid):
    subject = entry.get('subject') or SUBJECTS.get(vid) or entry['category']
    if subject not in PARENT:
        raise ValueError(f'{vid} 请设置有效的 subject 专题，当前值为 {subject}')
    return subject


def study_info(v, cues):
    vid = v['id']
    seconds = round(cues[-1]['endMs']/1000)
    subject = subject_of(v, vid)
    level = v.get('difficulty') or LEVEL.get(vid) or listening_level(cues)
    if level not in ('A1','A2','B1','B2','C1','C2'):
        raise ValueError(f'{vid} 难度无效')
    info = dict(topic=PARENT[subject], subject=subject, seconds=seconds,
                level=level, pick=v.get('featured', vid in PICKS))
    # Original study examples are not a verbatim recording.
    first = v.get('dailyCue', DAILY.get(vid, 1 if vid != '5_Fayfx2NUM' else None))
    if first and 1 <= first <= len(cues):
        start = int(cues[first-1]['startMs']/1000)
        if start+30 <= seconds:
            info.update(first=first, start=start)
    return info


def clock(seconds):
    return f'{seconds//3600}:{seconds//60%60:02}:{seconds%60:02}' if seconds>=3600 else f'{seconds//60}:{seconds%60:02}'


def read(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


def load(entry):
    url = urlparse(entry if isinstance(entry, str) else entry['url'])
    host = re.sub(r'^(www|m|music)\.', '', url.hostname or '')
    parts = url.path.strip('/').split('/')
    if host == 'youtu.be':
        vid = parts[0]
    elif host == 'youtube.com' and parts[0] == 'watch':
        vid = parse_qs(url.query)['v'][0]
    elif host == 'youtube.com' and parts[0] in ('live', 'shorts', 'embed'):
        vid = parts[1]
    else:
        raise ValueError(url)
    if not re.fullmatch(r'[a-zA-Z0-9_-]{11}', vid):
        raise ValueError(vid)
    folder = ROOT / 'videos' / vid
    fields = ('titleEn', 'titleZh', 'category', 'publisher', 'publishedAt', 'uploadedAt')
    if isinstance(entry, str) or not all(entry.get(k) for k in fields):
        entry = read(folder / 'metadata.json')
    cues = read(folder / (vid + '.videolab.json'))['cues']
    if not cues or (folder / (vid + '.en-zh.srt')).read_text().count('-->') != len(cues):
        raise ValueError('请检查字幕条数 ' + vid)
    words = {}
    for row in cues[2:] + cues[:2]:
        for item in row['vocabs']:
            words.setdefault(item['word'], item['meaning'])
        if len(words) >= 4:
            break
    intro = entry.get('summary') or INTRO.get(vid) or (
        f"通过 {entry['publisher']} 的《{entry['titleZh']}》练习{subject_of(entry, vid)}主题的英语听力，结合双语对照和单句循环掌握 {next(iter(words))} 等表达。")
    v = dict(entry, id=vid, count=len(cues), words=words, intro=intro,
                image=f'https://i.ytimg.com/vi/{vid}/hqdefault.jpg')
    v['info'] = study_info(v, cues)
    return v


def head(path, title, description):
    return f"""<title>{e(title)}</title>
  <meta name="description" content="{e(description)}">
  <link rel="canonical" href="{BASE}{path}">"""


def page(root, meta, content):
    return f"""<!doctype html>
<html lang="zh-CN"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  {meta}
  <link rel="stylesheet" href="{root}journal.css?v=3">
</head>
<body class="course"><main>
<nav aria-label="面包屑"><a class="brand" href="{root}">EVL</a>
<a href="{root}">首页</a> / <a href="{root}courses/">全部课程</a></nav>
{content}
</main></body></html>
"""


def cards(items, prefix):
    return '\n'.join(f"""<a class="video-card" href="{prefix}{v['id']}/">
<img loading="lazy" src="{v['image']}" alt="">
<span class="category">{e(v['info']['topic'])} / {e(v['info']['subject'])} · {e(v['info']['level'])} · {clock(v['info']['seconds'])}</span>
<span class="card-title">{e(v['titleZh'])}</span>
<span class="publisher">{e(v['publisher'])}</span></a>""" for v in items)


def detail(v, items):
    vid = v['id']
    title = v.get('seoTitle') or f"{v.get('shortTitle') or v['titleZh']}｜英语精听与双语精讲 · EVL"
    desc = v.get('seoDescription') or f"{v['intro']} {v['publisher']} · {v['count']} 句双语精讲。"
    meta = head(f'courses/{vid}/', title, desc)
    terms = ''.join(f'<dt lang="en">{e(w)}</dt><dd>{e(m)}</dd>' for w, m in list(v['words'].items())[:4])
    others = sorted((x for x in items if x != v),
                    key=lambda x: (x['info']['subject'] != v['info']['subject'],
                                   x['info']['topic'] != v['info']['topic'],
                                   x['info']['level'] != v['info']['level'],
                                   abs(x['info']['seconds'] - v['info']['seconds'])))
    links = ''.join(f"""<a href="../{x['id']}/">{e(x['titleZh'])} →</a>""" for x in others[:3])
    return page('../../', meta, f"""
<article><div>
<span class="category">{e(v['info']['topic'])} / {e(v['info']['subject'])} · {e(v['info']['level'])} · {clock(v['info']['seconds'])} · {v['count']} 句双语精讲</span>
<h1>{e(v['titleZh'])}</h1>
<p class="original" lang="en">{e(v['titleEn'])}</p>
<a class="publisher" href="https://www.youtube.com/watch?v={vid}">{e(v['publisher'])} · {e(v['publishedAt'])} · YouTube ↗</a>
<p>{e(v['intro'])}</p>
<a class="play" href="../../#study={vid}">▶　开始精听</a>
</div><img src="{v['image']}" alt=""></article>
<section><h2>本课重点表达</h2><dl>{terms}</dl></section>
<section><h2>接着听</h2><a href="../../#subject={vid}">浏览「{e(v['info']['subject'])}」全部课程 →</a>{links}</section>""")


def build():
    items = sorted(map(load, read('videos.json')),
                   key=lambda v: datetime.fromisoformat(v['uploadedAt'].replace('Z', '+00:00')), reverse=True)
    if len({v['id'] for v in items}) != len(items):
        raise ValueError('课程 ID 重复')
    folders = {p.name for p in (ROOT / 'videos').iterdir() if p.is_dir() and not p.name.startswith('.')}
    if folders != {v['id'] for v in items}:
        raise ValueError(f"课程目录与清单不一致 {folders ^ {v['id'] for v in items}}")
    home = (ROOT / 'templates/home.tmpl').read_text()
    data = json.dumps({v['id']:v['info'] for v in items},ensure_ascii=False).replace('<', r'\u003c')
    home = home.replace('<!-- INFO -->', data)
    meta = head('', 'EVL 双语精学｜YouTube 英语精听、双语字幕与逐句精讲',
                '用原版科普、科技访谈和人文视频练习英语听力。通过中英双语字幕、单句循环、词汇解析和自测，逐句听懂英语。')
    pages = {'': home.replace('<!-- SEO -->', meta).replace('<!-- CARDS -->', cards(items, './courses/'))}
    catalog = head('courses/', '全部英语精听课程｜EVL 双语精学',
                   f'浏览 {len(items)} 门原版视频英语课程，按兴趣挑选科普、访谈、历史和游戏内容，查看每课重点表达并开始精听。')
    pages['courses/'] = page('../', catalog, '<h1>全部英语精听课程</h1><div id="homeVideoGrid">'+cards(items, './')+'</div>')
    from collections import Counter
    names = Counter(v.get('shortTitle') or v['titleZh'] for v in items)
    for v in items:
        name = v.get('shortTitle') or v['titleZh']
        if names[name] > 1:
            v.setdefault('seoTitle', f"{name}（{v['publishedAt']}）｜EVL 英语精听")
            v.setdefault('seoDescription', f"{v['publishedAt']} · {v['intro']}")
        pages[f"courses/{v['id']}/"] = detail(v, items)
    for path, html in pages.items():
        (ROOT / path).mkdir(exist_ok=True, parents=True)
        (ROOT / path / 'index.html').write_text(html, encoding='utf-8')
    urls = ''.join(f'  <url><loc>{BASE}{path}</loc></url>\n' for path in pages)
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls+'</urlset>\n')
    print(f'生成 {len(pages)} 个页面和 sitemap.xml')


if __name__ == '__main__':
    build()
