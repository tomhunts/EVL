function prepareCourse(p){
 const valid=x=>typeof x==='string'&&x.trim();
 if(p.format!=='videolab/1'||!valid(p.title)||!p.cues?.length||typeof p.videoId!=='string'||!/^[-\w]{11}$/.test(p.videoId))throw Error('课程包格式或视频 ID 有误');
 let last=-1;
 return p.cues.map((r,i)=>{
 if(r.id!==i+1||![r.startMs,r.endMs].every(Number.isSafeInteger)||r.startMs<0||r.startMs<last||r.endMs<=r.startMs||![r.en,r.zh,r.note].every(valid)||!r.vocabs?.length)throw Error('第 '+(i+1)+' 条字幕格式错误');
 last=r.startMs;
 const ranges=[],vocabs=r.vocabs.map(v=>{
 if(![v.word,v.meaning,v.example].every(valid))throw Error('缺少词汇或例句');
 let a=r.en.toLowerCase().indexOf(v.word.toLowerCase());
 if(a<0)throw Error('原句找不到 '+v.word);
 ranges.push([a,a+v.word.length]);
 return {word:esc(v.word),meaning:esc(v.meaning),phonetic:esc(String(v.phonetic||'')),example:v.example};
 });
 let pos=0,en='';
 for(let [a,b] of ranges.sort((x,y)=>x[0]-y[0]||y[1]-x[1])){
 if(a<pos)continue;
 en+=esc(r.en.slice(pos,a))+'<span class="inline-word">'+esc(r.en.slice(a,b))+'</span>';pos=b;
 }
 return {id:r.id,start:last/1000,end:r.endMs/1000,time:new Date(last).toISOString().slice(11,23),en:en+esc(r.en.slice(pos)),enPlain:r.en,zh:r.zh,note:esc(r.note),vocabs};
 });
}
function addCourse(p){
 const rows=prepareCourse(p);
 localCourses.set(p.videoId,{id:p.videoId,titleEn:p.title,titleZh:p.titleZh||'',
   publisher:p.publisher||'本地导入',category:p.category||'未分类',publishedAt:p.publishedAt||'',
   uploadedAt:p.importedAt||'',rows});
}
function dbOpen(){
 return new Promise((resolve,reject)=>{
 let q=indexedDB.open('videolab-courses',1);
 q.onupgradeneeded=()=>q.result.createObjectStore('courses',{keyPath:'videoId'});
 q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
 })
}
async function records(p){
 let db=await dbOpen();
 return new Promise((resolve,reject)=>{
 let tx=db.transaction('courses',p?'readwrite':'readonly'),s=tx.objectStore('courses'),q=p?s.put(p):s.getAll();
 tx.oncomplete=()=>{db.close();resolve(q.result)};tx.onabort=()=>reject(tx.error);
 })
}
async function initCourses(){
 setupLibrary();
 loadCatalog();
 try{for(const p of await records())addCourse(p)}catch(e){el('notice').textContent='本地课程库读取失败，请重新导入'}
 refreshFilters();
 el('package').onchange=async function(){
 try{
 for(const f of this.files){
 let p=JSON.parse(await f.text());
 if(p.videoId===null){
 let link=prompt('请粘贴 '+p.title+' 对应的 YouTube 链接');
 if(!link)continue;
 p.videoId=extractYtId(link);if(!p.videoId)throw Error('视频地址无效');
 }
 prepareCourse(p);
 if(localCourses.has(p.videoId)&&!confirm('该视频已有课程，是否更新？'))continue;
 p.importedAt=new Date().toISOString();
 addCourse(p);goHome();el('source').value='local';el('search').value='';refreshFilters();
 try{await records(p);el('notice').textContent='已加入课程库 · '+p.title}
 catch{el('notice').textContent='仅本次可用，浏览器未能保存课程'}
 }
 }catch(e){alert('无法导入：'+e.message)}finally{this.value=''}
 }
}
