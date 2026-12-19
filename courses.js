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
    if (librarySource==='site') refreshFilters();
  } catch(error) { el('notice').textContent='清单加载失败：'+error.message; }
}
function libraryItems(){
  return Array.from((librarySource==='site'?catalog:localCourses).values());
}
function refreshFilters(){
  const items=libraryItems();
  function options(id,label,values){
    el(id).replaceChildren(new Option(label,''),...Array.from(new Set(values.filter(Boolean)),v=>new Option(v,v)));
  }
  options('category','全部分类',items.map(v=>v.category).sort());
  options('year','全部年份',items.map(v=>v.publishedAt.slice(0,4)).sort().reverse());
  renderHomeGrid(1);
}
let librarySource='site';
function setupLibrary(){
  const tabs=document.querySelectorAll('[data-source]');
  for(const tab of tabs) tab.onclick=()=>{
    librarySource=tab.dataset.source;
    for(const item of tabs) item.setAttribute('aria-pressed',String(item===tab));
    el('search').value='';
    refreshFilters();
  };
  el('category').onchange=el('year').onchange=el('search').oninput=()=>renderHomeGrid(1);
  el('prev').onclick=()=>renderHomeGrid(libraryPage-1);
  el('next').onclick=()=>renderHomeGrid(libraryPage+1);
  refreshFilters();
}
function renderHomeGrid(page){
  selection++;
  const category=el('category').value,year=el('year').value,q=el('search').value.trim().toLowerCase();
  const matches=libraryItems().filter(v=>(!category||v.category===category) &&
    v.publishedAt.startsWith(year) && [v.titleEn,v.titleZh,v.shortTitle,v.publisher].join(' ').toLowerCase().includes(q))
    .sort((a,b)=>(Date.parse(b.uploadedAt)||0)-(Date.parse(a.uploadedAt)||0));
  const pages=Math.max(1,Math.ceil(matches.length/pageSize));
  libraryPage=Math.min(pages,Math.max(1,page));
  const start=(libraryPage-1)*pageSize;
  const filtered=!!(q||category||year);
  const visible=matches.slice(start,start+pageSize);
  const featured=librarySource==='site' && !filtered && libraryPage===1 && visible.length;
  el('feature').hidden=!featured;
  if(featured) renderFeature(visible.shift());
  el('listTitle').textContent=filtered?'筛选结果':librarySource==='site'?'最新收录':'本地课程';
  el('status').textContent=matches.length?'共 '+matches.length+' 门课':filtered?'没有匹配的课程':'暂无课程';
  el('pager').hidden=pages===1;
  el('prev').disabled=libraryPage===1;
  el('next').disabled=libraryPage===pages;
  el('pageNum').textContent=libraryPage+' / '+pages;
  el('homeView').scrollTop=0;
  el('homeVideoGrid').replaceChildren(...visible.map(v=>{
    const card=document.createElement('button');
    card.className='video-card';
    card.title=[v.titleZh,v.titleEn,v.publishedAt].filter(Boolean).join(' · ');
    card.innerHTML=`<img loading="lazy" src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="">
      <span class="category">${esc(v.category)}${sentenceCount(v)}</span>
      <span class="card-title">${esc(v.shortTitle||v.titleZh||v.titleEn)}</span>
      <span class="publisher">${esc(v.publisher)}</span>`;
    card.onclick=()=>studyCourse(v);
    return card;
  }));
}

function sentenceCount(v){
  const count=v.rows?.length||v.cueCount;
  return Number.isInteger(count)?'　/　'+count.toLocaleString()+' 句':'';
}

function renderFeature(v){
  const feature=el('feature');
  feature.innerHTML=`<div>
    <span class="category">本期精读　 /　 ${esc(v.category)}</span>
    <h1>${esc(v.shortTitle||v.titleZh)}</h1>
    <p lang="en">${esc(v.titleEn)}</p>
    <div class="publisher">${esc(v.publisher)}　 ·　 ${esc(v.category)}${sentenceCount(v)}</div>
    <div class="actions"><button id="start">▶　开始精读</button><button id="preview">预览逐字稿　↗</button></div>
    </div><button id="cover" aria-label="开始精读"><img alt="" src="https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg"></button>`;
  const image=feature.querySelector('img');
  image.onerror=()=>{ image.onerror=null; image.src='https://i.ytimg.com/vi/'+v.id+'/hqdefault.jpg'; };
  el('cover').onclick=el('start').onclick=()=>studyCourse(v);
  el('preview').onclick=()=>studyCourse(v,true);
}

async function studyCourse(v,preview=false){
  const token=++selection;
  el('notice').textContent='正在加载字幕和精讲…';
  try {
    const rows=v.rows || prepareCourse(await fetchLesson(v.id));
    if(token!==selection)return;
    lessons.set(v.id,rows);
    el('notice').textContent='';
    el('byline').textContent=v.publisher+'　 /　 '+v.category;
    openStudy(v.id,v.shortTitle||v.titleZh||v.titleEn,preview);
  } catch(error) {
    if(token===selection)el('notice').textContent='课程加载失败：'+error.message;
  }
}
