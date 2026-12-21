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
const pageSize = 12;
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
        catalog.set(id,{...data,...info[id],id});
      } catch(error) { errors.push('第 '+(i+1)+' 项：'+error.message); }
    }
    if (errors.length) el('notice').textContent=errors.join(' / ');

  } catch(error) { el('notice').textContent='清单加载失败：'+error.message; }
}
async function studyCourse(v,preview=false,from=0){
  const token=++selection;
  el('notice').textContent='正在加载字幕和精讲…';
  try {
    const rows=v.rows || prepareCourse(await fetchLesson(v.id));
    if(token!==selection)return;
    lessons.set(v.id,rows);
    el('notice').textContent='';
    el('byline').textContent=v.publisher+'　 /　 '+[v.topic||v.category,v.subject].filter(Boolean).join(' / ');
    session={v,from};
    openStudy(v.id,v.shortTitle||v.titleZh||v.titleEn,preview);
  } catch(error) {
    if(token===selection)el('notice').textContent='课程加载失败：'+error.message;
  }
}

const info=JSON.parse(document.getElementById('courseInfo').textContent);
let view='home',shelf='recent',daily;
const filterIds=['category','subject','level','length','year','sort'];
const playIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18"><path d="M6 3v18l15-9z" fill="currentColor"/></svg>';
function setupLibrary(){
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>navigate(b.dataset.view);
  for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>navigate('mine',b.dataset.tab);
  el('browse').onclick=e=>{if(!e.metaKey&&!e.ctrlKey){e.preventDefault();navigate('library')}};
  el('start').innerHTML=playIcon+'试听 30 秒';
  el('start').onclick=sample;
  el('search').oninput=()=>{
    if(view==='home')navigate('library','recent',true);
    else renderHomeGrid(1);
  };
  filterIds.forEach(id=>el(id).onchange=()=>renderHomeGrid(1));
  el('category').onchange=()=>{refreshSubjects();renderHomeGrid(1)};
  el('clear').onclick=()=>navigate(view,shelf);
  el('prev').onclick=()=>{renderHomeGrid(libraryPage-1);el('listing').scrollIntoView()};
  el('next').onclick=()=>{renderHomeGrid(libraryPage+1);el('listing').scrollIntoView()};
}
function items(){
  if(view!=='mine')return [...catalog.values()];
  if(shelf==='local')return [...localCourses.values()];
  return Object.keys(memory[shelf]).sort((a,b)=>shelf==='recent'?
    memory.recent[b].time-memory.recent[a].time:memory.saved[b]-memory.saved[a]).map(lookup).filter(Boolean);
}
function refreshSubjects(){
  const topic=el('category').value;
  const available=items().filter(v=>v.subject&&(!topic||v.topic===topic));
  const counts=new Map();
  for(const v of available)counts.set(v.subject,(counts.get(v.subject)||0)+1);
  const select=el('subject');
  select.hidden=!counts.size;
  select.replaceChildren(new Option('全部专题',''),...[...counts].sort(([a],[b])=>a.localeCompare(b,'zh')).map(([name,count])=>new Option(name+' ('+count+')',name)));
}
function navigate(next,tab='recent',keep=false){
  stopSample();
  view=next;shelf=tab;
  if(!keep)el('search').value='';
  for(const [id,label,values] of [
    ['category','全部主题',items().map(v=>v.topic||v.category)],
    ['level','建议难度',items().map(v=>v.level)],
    ['year','全部年份',items().map(v=>v.publishedAt.slice(0,4))]]){
    el(id).replaceChildren(new Option(label,''),...[...new Set(values.filter(Boolean))].sort().map(k=>new Option(k,k)));
  }
  filterIds.forEach(id=>el(id).value='');
  refreshSubjects();
  libraryPage=1;
  paintLibrary();
  el('homeView').scrollTop=0;
}
function paintLibrary(){
  const home=view==='home',mine=view==='mine',notes=mine&&['sentences','words'].includes(shelf);
  for(const b of document.querySelectorAll('#libraryNav button'))b.setAttribute('aria-pressed',b.dataset.view===view);
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===shelf);
  el('lead').hidden=el('editors').hidden=!home;
  el('mine').hidden=!mine;
  el('listing').hidden=el('search').hidden=notes;
  el('notes').hidden=!notes;
  el('resume').hidden=true;
  if(notes)return renderNotes(shelf);
  if(home){
    renderDaily();
    const all=items();
    const picks=all.filter(v=>v.pick).slice(0,4);
    el('editors').hidden=!picks.length;
    el('picks').replaceChildren(...picks.map(card));
    const last=Object.keys(memory.recent).sort((a,b)=>memory.recent[b].time-memory.recent[a].time).map(lookup).find(Boolean);
    if(last){
      const {line,total}=memory.recent[courseKey(last)];
      el('resume').hidden=false;
      el('resume').innerHTML='<b>继续学习</b><span>'+esc(last.shortTitle||last.titleZh||last.titleEn)+'</span><progress max="'+total+'" value="'+line+'"></progress><button>从第 '+line+' 句继续 →</button>';
      el('resume').querySelector('button').onclick=()=>studyCourse(last);
    }
  }
  renderHomeGrid(libraryPage);
}
function renderHomeGrid(page){
  selection++;
  if(el('notice').textContent==='正在加载字幕和精讲…')el('notice').textContent='';
  const [topic,subject,level,length,year,sort]=filterIds.map(id=>el(id).value);
  const q=el('search').value.trim().toLowerCase();
  const filtered=!!(q||topic||subject||level||length||year||sort);
  const source=items();
  const featured=view==='home'&&!filtered?source.filter(v=>v.pick).slice(0,4):[];
  const matches=source.filter(v=>!featured.includes(v)&&(!topic||topic===(v.topic||v.category))&&(!subject||subject===v.subject)&&(!level||v.level===level)&&
    (!length||Number(length)===(v.seconds<=180?5:v.seconds<=900?1:v.seconds<=1800?2:v.seconds<=3600?3:4))&&
    v.publishedAt.startsWith(year)&&[v.titleEn,v.titleZh,v.shortTitle,v.publisher,v.topic,v.subject,v.category].join(' ').toLowerCase().includes(q));
  if(sort==='short')matches.sort((a,b)=>a.seconds-b.seconds);
  else if(sort==='pick')matches.sort((a,b)=>Number(b.pick)-Number(a.pick));
  else if(view!=='mine'||shelf==='local')matches.sort((a,b)=>Date.parse(b.uploadedAt)-Date.parse(a.uploadedAt));
  const pages=Math.max(1,Math.ceil(matches.length/pageSize));
  libraryPage=Math.min(pages,Math.max(1,page));
  el('listTitle').textContent=filtered?'筛选结果':view==='mine'?document.querySelector('#shelf [aria-pressed=true]').textContent:view==='home'?'最新收录':'全部课程';
  el('status').textContent='共 '+matches.length+' 门课';
  el('clear').hidden=!filtered;
  el('sort').hidden=view==='mine';
  el('pager').hidden=pages===1;
  el('prev').disabled=libraryPage===1;el('next').disabled=libraryPage===pages;
  el('pageNum').textContent=libraryPage+' / '+pages;
  const grid=el('homeVideoGrid');
  grid.replaceChildren(...matches.slice((libraryPage-1)*pageSize,libraryPage*pageSize).map(card));
  if(!matches.length)grid.textContent=filtered?'没有匹配的课程，请更换筛选条件。':view==='mine'?({local:'当前浏览器还没有导入课程。',recent:'开始精听后，可以在这里继续学习。',saved:'点击课程封面旁的书签即可收藏。'})[shelf]:'暂无课程';
  if(view!=='home')el('homeView').scrollTop=0;
}
function card(v){
  const root=document.createElement('article'),key=courseKey(v),pos=memory.recent[key];
  const title=esc(v.shortTitle||v.titleZh||v.titleEn);
  root.className='lesson';
  root.innerHTML=`<div class="art"><img loading="lazy" src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt=""><small>${clock(v.seconds||0)}</small></div>
    <div class="meta"><span>${esc(v.subject||v.topic||v.category)}　·　${esc(v.level||'待评估')}</span>
    <button class="mark" aria-label="收藏课程 ${title}" aria-pressed="${!!memory.saved[key]}"><svg width="18" height="21" viewBox="0 0 20 24"><path d="M3 2h14v19l-7-5-7 5Z" stroke="currentColor" stroke-width="1.8" fill="none"/></svg></button></div>
    <h3>${v.rows?'<button>'+title+'</button>':'<a href="./courses/'+v.id+'/">'+title+'</a>'}</h3>
    <div class="subtitle" lang="en">${esc(v.titleEn)}</div>
    <div class="publisher">${esc(v.publisher)} · ${pos?'第 '+pos.line+' / ':''}${v.rows?.length||v.cueCount||'—'} 句</div>
    ${pos?'<progress value="'+pos.line+'" max="'+pos.total+'"></progress>':''}
    <div class="lessonActions"><button class="listen">${playIcon}${pos?'继续精听' :'开始精听'}</button><button class="preview">逐字稿</button></div>`;
  root.querySelector('img').onerror=()=>{root.querySelector('.art').dataset.label=v.publisher};
  if(v.rows)root.querySelector('h3 button').onclick=()=>studyCourse(v);
  root.querySelector('.preview').onclick=()=>studyCourse(v,true);
  root.querySelector('.listen').onclick=()=>studyCourse(v);
  root.querySelector('.mark').onclick=()=>{
    flip('saved',key,Date.now());
    if(view==='mine'&&shelf==='saved')paintLibrary();
    else for(const b of document.querySelectorAll('.mark'))if(b.dataset.key===key)b.setAttribute('aria-pressed',!!memory.saved[key]);
  };
  root.querySelector('.mark').dataset.key=key;
  return root;
}

function renderDaily(){
  const options=items().filter(v=>Number.isFinite(v.start));
  const date=new Date();
  daily=options[Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000)%options.length];
  el('daily').hidden=el('start').hidden=!daily;
  if(!daily)return;
  el('daily').innerHTML=`<button id="cover" aria-label="播放今日精听">
    <span class="coverDate">每日精听　 /　 ${date.getMonth()+1} 月 ${date.getDate()} 日</span>
    <span class="record"></span>
    <span class="track">${playIcon} 00:30</span>
    <strong>${esc(daily.shortTitle||daily.titleZh)}</strong>
    <small>${esc(daily.publisher)}</small></button>`;
  el('cover').onclick=sample;
}
function stopSample(){
  if(!el('practice').hidden)window.speechSynthesis?.cancel();
  el('practice').replaceChildren();
  el('practice').hidden=true;
}
async function sample(){
  const v=daily,box=el('practice');
  if(!v)return;
  box.hidden=false;
  box.innerHTML=`<div><iframe title="今日精听原声" src="https://www.youtube.com/embed/${v.id}?start=${v.start}&amp;end=${v.start+30}&amp;autoplay=1&amp;playsinline=1" allow="autoplay; encrypted-media"></iframe>
    <a class="originalLink" href="https://www.youtube.com/watch?v=${v.id}&amp;t=${v.start}s" target="_blank" rel="noopener">原视频 ↗</a>
    <button id="again">重听 30 秒</button>　<button id="full">进入本课精听 →</button></div>
    <div class="excerpt"><button id="closeSample">收起试听</button><h2>先听原声，再核对</h2>
    <div id="sampleLines">正在加载双语精讲…</div></div>`;
  el('again').onclick=sample;
  el('closeSample').onclick=()=>{stopSample();el('start').focus()};
  el('full').onclick=()=>studyCourse(v,false,v.first);
  const target=el('sampleLines');
  box.scrollIntoView({block:'start'});
  try{
    if(!v.sample){
      const {cues}=await fetchLesson(v.id);
      v.sample=cues.slice(v.first-1).filter(c=>c.startMs<(v.start+30)*1000).map(c=>[c.en,c.zh,c.note]);
    }
    if(!target.isConnected)return;
    target.innerHTML=`${v.sample.map(([en,zh,note],i)=>`<details><summary>第 ${i+1} 句 · 显示原文和讲解</summary>
      <p lang="en">${esc(en)}</p><p>${esc(zh)}</p><p class="publisher">${esc(note)}</p><button data-say="${i}">朗读原句</button></details>`).join('')}`;
  }catch{
    target.textContent='字幕暂时无法加载，请点击重听再试。';
    return;
  }
  box.querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>speakText(v.sample[b.dataset.say][0]));
}
