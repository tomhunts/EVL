"""Check generated HTML without executing JavaScript."""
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


courses = {f"courses/{v['id']}/": v['id'] for v in map(load, read('videos.json'))}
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
    else:
        assert set(courses) <= links, path
print(f'{len(paths)} 页静态内容、唯一标题与描述、规范地址、链接和站点地图检查通过')
