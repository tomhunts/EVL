// Keys include source so a private import never replaces the public lesson.
const storageKey='evl.learning.v1';
let memory={recent:{},saved:{},sentences:{},words:{}};
try {Object.assign(memory,JSON.parse(localStorage.getItem(storageKey)||'{}'))} catch {}
function persist(){
  try {localStorage.setItem(storageKey,JSON.stringify(memory))}
  catch {el('notice').textContent='浏览器无法保存记录，当前更改仅在本页有效。'}
}
const courseKey=v=>(v.rows?'local:':'site:')+v.id;
function lookup(key){
  const [source,id]=key.split(':');
  return (source==='local'?localCourses:catalog).get(id);
}
function flip(group,key,item){
  if(memory[group][key]) delete memory[group][key];
  else memory[group][key]=item;
  persist();
}
function clock(sec){
  const t=Math.round(sec);
  return (t>=3600?Math.floor(t/3600)+':':'')+String(Math.floor(t/60)%60).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
// Prefer a pause or sentence ending near the five-minute mark.
function splitUnits(rows){
  const units=[rows[0]];
  const end=rows.at(-1).end;
  let pos=1;
  while(end-units.at(-1).start>420){
    const target=units.at(-1).start+300;
    let best=null,score=-Infinity;
    for(;pos<rows.length && rows[pos].start<=target+60;pos++){
      const r=rows[pos],prev=rows[pos-1];
      if(r.start<target-60)continue;
      const rank=20*Math.min(2,r.start-prev.end)+(/[.?!]$/.test(prev.enPlain)?30:0)-Math.abs(target-r.start);
      if(rank>score){score=rank;best=r}
    }
    if(!best)break;
    units.push(best);
  }
  return units;
}
let session,units=[],lastTracked;
function prepareSession(){
  const {v,from}=session;
  const key=courseKey(v);
  activeId=Math.max(1,Math.min(cues.length,from||memory.recent[key]?.line||1));
  lastTracked=0;
  units=splitUnits(cues);
  const menu=el('chapter');
  menu.replaceChildren(...units.map((r,i)=>new Option('单元 '+(i+1)+'　'+clock(r.start)+' – '+clock(units[i+1]?.start??cues.at(-1).end),r.id)));
  menu.hidden=units.length<2;
  menu.onchange=()=>selectCue(Number(menu.value),true);
  el('saveCourse').onclick=()=>{flip('saved',key,Date.now());updateMarks()};
  el('saveLine').onclick=()=>{
    const c=cues[activeId-1];
    flip('sentences',key+':'+activeId,{key,line:activeId,en:c.enPlain,zh:c.zh});
    updateMarks();
  };
}
function updateMarks(){
  const key=courseKey(session.v);
  for(const [id,on,label] of [['saveCourse',memory.saved[key],'课程'],['saveLine',memory.sentences[key+':'+activeId],'句子']]){
    el(id).setAttribute('aria-pressed',!!on);
    el(id).textContent=on?'已收藏'+label:'收藏'+label;
  }
}
function trackCue(c){
  if(lastTracked===c.id)return;
  lastTracked=c.id;
  el('originalVideo').href='https://www.youtube.com/watch?v='+session.v.id+'&t='+Math.floor(c.start)+'s';
  const key=courseKey(session.v);
  memory.recent[key]={line:c.id,total:cues.length,time:Date.now()};
  persist();
  el('chapter').value=units.findLast(u=>u.id<=c.id).id;
  updateMarks();
}
function vocabKey(i){return courseKey(session.v)+':'+activeId+':'+i}
function wordLabel(i){return memory.words[vocabKey(i)]?'移出生词本':'加入生词本'}
function saveVocabulary(i,button){
  const c=cues[activeId-1],v=c.vocabs[i];
  flip('words',vocabKey(i),{key:courseKey(session.v),line:activeId,word:v.word,meaning:v.meaning,en:c.enPlain});
  button.textContent=wordLabel(i);
}
function renderNotes(group){
  const entries=Object.entries(memory[group]).reverse();
  const box=el('notes');
  box.replaceChildren();
  if(!entries.length)box.textContent=group==='words'?'在逐句精讲中点击「加入生词本」，就能在这里复习。':'播放时点击「收藏句子」，把想反复听的原句留在这里。';
  for(const [id,n] of entries){
    const v=lookup(n.key),row=document.createElement('article');
    const title=group==='words'?n.word:esc(n.en);
    row.innerHTML='<div><h3 lang="en">'+title+'</h3><p>'+(group==='words'?n.meaning+' · '+esc(n.en):esc(n.zh))+'</p><small>'+esc(v?.titleZh||v?.titleEn||'课程暂不可用')+' · 第 '+n.line+' 句</small></div><button>回到原句</button><button>移除</button>';
    const [back,remove]=row.querySelectorAll('button');
    back.disabled=!v;
    back.onclick=()=>studyCourse(v,false,n.line);
    remove.onclick=()=>{delete memory[group][id];persist();renderNotes(group)};
    box.append(row);
  }
}
