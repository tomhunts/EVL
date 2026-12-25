"""Check generated HTML without executing JavaScript."""
import argparse
import json
import sys
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit
from xml.etree import ElementTree
from build_site import BASE, ROOT, load, read


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.tags = []
        self.title = ''
        self.in_title = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        self.in_title = tag == 'title'

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data.strip()

    def select(self, tag, **attrs):
        return [a for name, a in self.tags if name == tag and attrs.items() <= a.items()]


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--strict-course', action='append', default=[], metavar='VIDEO_ID',
                    help='Require complete metadata and exact vocabulary expressions for new/revised courses')
args = parser.parse_args()
sys.path.insert(0, str(ROOT/'skills'/'videolab-course'/'scripts'))
from validate import validate_bundle

entries = read('videos.json')
items = list(map(load, entries))
assert set(args.strict_course) <= {v['id'] for v in items}, 'strict-course ID not found'
errors = []
for entry, v in zip(entries, items):
    try:
        overlap, vocab = validate_bundle(ROOT/'videos'/v['id'], entry, strict=v['id'] in args.strict_course)
        if overlap or vocab:
            print(f"警告 {v['id']}: 时间轴重叠 {overlap} 处，历史词汇非完整原词片段 {vocab} 处（未修改原文）")
    except (ValueError, KeyError, TypeError, OSError) as exc:
        errors.append(str(exc))
if errors:
    raise SystemExit('课程文件校验失败:\n'+'\n'.join(errors))
print(f'{len(items)} 门课程双语字幕、精讲、时间轴、词汇和索引校验通过')
courses = {f"courses/{v['id']}/": v['id'] for v in items}
expected = {v['id']:v['info'] for v in items}
folders = {p.name for p in (ROOT/'videos').iterdir() if p.is_dir() and not p.name.startswith('.')}
assert set(expected) == folders and len(expected)==len(items), '课程目录与清单不一致或有重复'
home = (ROOT/'index.html').read_text()
embedded = json.loads(home.split('id="courseInfo">',1)[1].split('</script>',1)[0])
assert embedded == expected, '线上分类索引需要重新生成'
print(f"{len(items)} 门课程分类、时长、难度和目录核对通过")
paths = {'', 'courses/', *courses}
urls = [x.text for x in ElementTree.parse(ROOT / 'sitemap.xml').iterfind('.//{*}loc')]
assert sorted(urls) == sorted(BASE + p for p in paths), '站点地图与课程清单不一致'
assert {p.parent.relative_to(ROOT).as_posix()+'/' for p in (ROOT/'courses').glob('*/index.html')} == set(courses)
titles, descriptions = set(), set()
for path in sorted(paths):
    page = Page((ROOT/path/'index.html').read_text())
    assert len(page.select('h1')) == len(page.select('title')) == 1, path
    assert page.title and page.title not in titles, path
    titles.add(page.title)
    meta, = page.select('meta', name='description')
    assert meta['content'] and meta['content'] not in descriptions, path
    descriptions.add(meta['content'])
    canonical, = page.select('link', rel='canonical')
    assert canonical['href'] == BASE + path, path
    links = set()
    for tag, attr in [('a','href'), ('script','src'), ('link','href')]:
        for item in page.select(tag):
            if attr not in item:
                continue
            url = urlsplit(urljoin(BASE + path, item[attr]))
            if url.netloc != urlsplit(BASE).netloc:
                continue
            prefix = urlsplit(BASE).path
            assert url.path.startswith(prefix), url
            target = url.path[len(prefix):]
            assert target in paths or (ROOT/target).is_file(), url
            links.add(target + ('#'+url.fragment if url.fragment else ''))
    if path in courses:
        assert '#study='+courses[path] in links, path
        assert '#subject='+courses[path] in links, path
        for field in ('topic','subject','level'):
            assert expected[courses[path]][field] in (ROOT/path/'index.html').read_text(), path
    else:
        assert set(courses) <= links, path
print(f'{len(paths)} 页静态内容、唯一标题与描述、规范地址、链接和站点地图检查通过')
