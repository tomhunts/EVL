window.VIDEOLAB_COURSES = [];

function catalogId(link) {
  const url = new URL(link);
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const parts = url.pathname.split('/').filter(Boolean);
  let id;
  if (host === 'youtu.be') id = parts[0];
  if (host === 'youtube.com') {
    if (parts[0] === 'watch') id = url.searchParams.get('v');
    if (['shorts','embed','live'].includes(parts[0])) id = parts[1];
  }
  if (!/^[-\w]{11}$/.test(id || '')) throw Error('无效的 YouTube 链接 ' + link);
  return id;
}

async function readSiteFile(path) {
  const response = await fetch('./' + path, {cache:'no-cache'});
  if (!response.ok) throw Error(path + ' HTTP ' + response.status);
  return response.text();
}

async function fetchLesson(id) {
  const prefix = 'videos/' + id + '/' + id;
  const [srt, raw] = await Promise.all([
    readSiteFile(prefix + '.en-zh.srt'),
    readSiteFile(prefix + '.videolab.json')
  ]);
  const course = JSON.parse(raw);
  if (course.videoId && course.videoId !== id) throw Error('精讲视频 ID 不匹配');
  course.videoId = id;
  const subtitles = parseSubtitleText(srt);
  if (!subtitles.length || subtitles.length !== course.cues?.length ||
      subtitles.length !== srt.split('-->').length - 1) throw Error('字幕与精讲条数不匹配');
  course.cues = subtitles.map((sub,i) => {
    const row = course.cues[i];
    if (row.en.trim().replace(/\s+/g,' ') !== sub.enPlain.replace(/\s+/g,' ')) {
      throw Error('第 '+(i+1)+' 条英文与精讲不符');
    }
    return {...row, startMs:Math.round(sub.start*1000), endMs:Math.round(sub.end*1000),
            en:sub.enPlain, zh:sub.zh || row.zh};
  });
  return course;
}

async function loadCatalog() {
  const status = el('status');
  try {
    const links = JSON.parse(await readSiteFile('videos.json'));
    if (!Array.isArray(links)) throw Error('videos.json 应为链接数组');
    const errors = [], seen = new Set();
    for (const link of links.slice().reverse()) {
      try {
        const id = catalogId(link);
        if (seen.has(id)) continue;
        seen.add(id);
        addCourse(await fetchLesson(id));
      } catch (error) { errors.push(link + ' · ' + error.message); }
    }
    status.textContent = errors.length ? '部分课程加载失败：' + errors.join(' / ') :
      '已加载 '+seen.size+' 门仓库课程，可另行导入本地课程包。';
  } catch (error) { status.textContent = '课程清单加载失败：' + error.message; }
}
