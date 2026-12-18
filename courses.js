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

const localCourses = new Map(), catalog = new Map();
let libraryPage = 1, selection = 0;
const pageSize = 9;
const metadataFields = ['titleEn','titleZh','category','publisher','publishedAt','uploadedAt'];

async function loadCatalog() {
  try {
    const items = JSON.parse(await readSiteFile('videos.json'));
    const errors = [];
    for (const [i,entry] of items.entries()) {
      try {
        const url = typeof entry === 'string' ? entry : entry.url;
        const id = catalogId(url);
        if (catalog.has(id)) continue;
        // Complete index entries avoid an extra request per course.
        const data = metadataFields.every(k=>entry[k]) ? entry :
          JSON.parse(await readSiteFile('videos/'+id+'/metadata.json'));
        if (catalogId(data.url)!==id || metadataFields.some(k=>typeof data[k]!=='string'||!data[k].trim())
            || !Number.isFinite(Date.parse(data.publishedAt)) || !Number.isFinite(Date.parse(data.uploadedAt)))
          throw Error('课程资料或日期不完整');
        catalog.set(id,{...data,id});
      } catch(error) { errors.push('第 '+(i+1)+' 项：'+error.message); }
    }
    if (errors.length) el('notice').textContent=errors.join(' / ');
    if (el('source').value==='site') refreshFilters();
  } catch(error) { el('notice').textContent='清单加载失败：'+error.message; }
}
function libraryItems(){
  return Array.from((el('source').value==='site'?catalog:localCourses).values());
}
function refreshFilters(){
  const items=libraryItems();
  function options(id,label,values){
    el(id).replaceChildren(new Option(label,''),...Array.from(new Set(values.filter(Boolean)),v=>new Option(v,v)));
  }
  options('category','全部分类',items.map(v=>v.category).sort());
  options('year','发布年份',items.map(v=>v.publishedAt.slice(0,4)).sort().reverse());
  renderHomeGrid(1);
}
function setupLibrary(){
  el('source').onchange=()=>{el('search').value='';refreshFilters()};
  el('category').onchange=el('year').onchange=el('search').oninput=()=>renderHomeGrid(1);
  el('prev').onclick=()=>renderHomeGrid(libraryPage-1);
  el('next').onclick=()=>renderHomeGrid(libraryPage+1);
  refreshFilters();
}
function renderHomeGrid(page){
  selection++;
  const category=el('category').value,year=el('year').value,q=el('search').value.trim().toLowerCase();
  const matches=libraryItems().filter(v=>(!category||v.category===category) &&
    v.publishedAt.startsWith(year) && [v.titleEn,v.titleZh,v.publisher].join(' ').toLowerCase().includes(q))
    .sort((a,b)=>(Date.parse(b.uploadedAt)||0)-(Date.parse(a.uploadedAt)||0));
  const pages=Math.max(1,Math.ceil(matches.length/pageSize));
  libraryPage=Math.min(pages,Math.max(1,page));
  const start=(libraryPage-1)*pageSize;
  el('status').textContent=matches.length?'共 '+matches.length+' 个视频 · 最新上传优先':'暂无符合条件的视频';
  el('pager').hidden=pages===1;
  el('prev').disabled=libraryPage===1;
  el('next').disabled=libraryPage===pages;
  el('pageNum').textContent=libraryPage+' / '+pages;
  el('homeView').scrollTop=0;
  el('homeVideoGrid').replaceChildren(...matches.slice(start,start+pageSize).map(v=>{
    const card=document.createElement('button');
    card.className='video-card';
    card.innerHTML=`<span class="card-thumb"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt=""><span class="card-play-btn">▶</span></span>
      <span class="card-body">
        <span class="card-top"><span class="lvl-badge">${esc(v.category)}</span>${v.publishedAt?esc(v.publishedAt.slice(0,10))+' 发布':''}</span>
        <span class="card-title">${esc(v.titleZh||v.titleEn)}</span>
        <span class="card-desc" lang="en">${v.titleZh?esc(v.titleEn):''}</span>
        <span class="card-meta"><span>${esc(v.publisher)}</span><b>进入精学 →</b></span>
      </span>`;
    card.onclick=async()=>{
      const token=++selection;
      el('notice').textContent='正在加载字幕和精讲…';
      try {
        const rows=v.rows || prepareCourse(await fetchLesson(v.id));
        if(token!==selection)return;
        lessons.set(v.id,rows);
        el('notice').textContent='';
        openStudy(v.id,[v.titleZh,v.titleEn].filter(Boolean).join(' · '));
      } catch(error) { if(token===selection)el('notice').textContent='课程加载失败：'+error.message; }
    };
    return card;
  }));
}
