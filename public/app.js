import { allGames, officialId, quizletUrl, newSession, isCorrect, readState, state, sessionKey, rememberSession, archiveSession, markStudied, recordMistake, collectMistakes, syncChange } from './engine.js';
import { back, chapters, esc, heading, icon, renderPrompt } from './ui.js';
import { createQuestionSearch } from './search.js';

const main = document.querySelector('main');
let games, official, questions, catalog, timer, chapterSets, orderedParts, searchPage;
const route = () => location.hash.slice(1) || 'home';
const currentKey = () => route().split('/')[1] || state.last;
const label = source => catalog.get(source)?.title || 'Bộ câu hỏi';
const countAnswered = session => session.ids.filter(id => Object.hasOwn(session.responses, id)).length;
const score = session => session.ids.filter(id => isCorrect(questions.get(id), session.responses[id])).length;
const modeLabel = session => session.mistakeReview ? 'Ôn câu sai' : session.mode === 'exam' ? 'Luyện đề' : 'Ôn tập';
const number = n => String(n).padStart(2, '0');
const action = (id, text, type='primary') => '<button type="button" class="'+type+'" data-action="'+id+'">'+esc(text)+'</button>';
function resume(keys) {
  return keys.filter(k=>state.sessions[k]).map(k=>{
    const s=state.sessions[k];
    return '<div class="resume"><span>'+esc(label(s.source))+' · '+modeLabel(s)+' · Câu '+(s.index+1)+'/'+s.ids.length+'</span><a class="text-link" href="#study/'+esc(k)+'">Tiếp tục</a></div>';
  }).join('');
}
const studiedCount = set => set.questions.filter(q=>state.seen.has(q.id)).length;
const progressText = set => studiedCount(set)+'/'+set.questions.length+' câu đã ôn';

function home() {
  return '<section class="hero"><div class="hero-copy"><div class="kicker">Sổ tay học phần HCM202</div><h1>Tư tưởng<br>Hồ Chí Minh</h1><p>Ôn theo chương, học từng mini game hoặc thử sức với một đề ngẫu nhiên có tính giờ.</p><div class="hero-actions"><a class="light-btn" href="#official">'+icon('book')+'Ôn theo chương</a><a class="ghost-btn" href="#exam">'+icon('play')+'Luyện đề</a></div></div><figure class="portrait"><img src="assets/tu-lieu.webp" alt="Chủ tịch Hồ Chí Minh đang đọc tài liệu"><figcaption>Ảnh tư liệu từ bài giảng HCM202</figcaption></figure></section>'+
  '<section class="section"><div class="section-head"><h2>Thư viện câu hỏi</h2><small>2 nguồn ôn tập</small></div><div class="libraries">'+
  library('official','layers','Bộ đề Quizlet','6 chương · '+progressText(official),'')+
  library('games','book','Mini game của thầy',games.length+' bộ · '+catalog.get(allGames).questions.length+' câu hỏi','green')+
  '</div></section>';
}
function library(path, symbol, title, subtitle, color) {
  return '<a class="library" href="#'+path+'"><span class="icon-tile '+color+'">'+icon(symbol)+'</span><div><h3>'+title+'</h3><p>'+subtitle+'</p></div><span class="arrow">'+icon('next')+'</span></a>';
}
function gameGrid() {
  return '<div class="game-grid">'+games.map((g,i)=>'<a href="#set/'+g.id+'" class="game"><span class="number">'+number(i+1)+'</span><div><h3>'+esc(g.title)+'</h3><p>'+progressText(g)+'</p></div></a>').join('')+'</div>';
}
function gamesPage() {
  return back()+heading('Mini game của thầy','Chọn một trò chơi để ôn trọn bộ hoặc tạo đề từ chính bộ đó.')+
    '<section class="section">'+gameGrid()+'</section><p class="note">Bộ 2 dùng các năm lân cận làm phương án nhiễu. Một số phương án nhiễu ở câu thử thách cuối bộ 2 và 3 được bổ sung khi chuyển sang trắc nghiệm.</p>';
}
function practiceButton(set) {
  const s=state.sessions[sessionKey(set.id,'practice')];
  return '<button class="primary" data-practice="'+set.id+'">'+(s?'Tiếp tục · Câu '+(s.index+1):'Bắt đầu ôn tập')+'</button>';
}
function partArrow(part, direction, verb) {
  const target = esc(verb+' '+part.title);
  return '<button type="button" class="secondary part-arrow" data-practice="'+esc(part.id)+'" aria-label="'+target+'" title="'+target+'">'+icon(direction)+'</button>';
}
function partNavigation(session) {
  if (session.mode !== 'practice') return '';
  const index = orderedParts.indexOf(catalog.get(session.source));
  if (index < 0) return '';
  const previous = orderedParts[index - 1];
  const next = orderedParts[index + 1];
  const backButton = previous ? partArrow(previous,'back','Quay lại') : '';
  const forwardButton = next ? partArrow(next,'next','Sang') : '';
  const groups = chapterSets.map(chapter => {
    const options = chapter.parts.map(part => {
      const studied = studiedCount(part);
      const total = part.questions.length;
      const [symbol, status] = studied === 0 ? ['○','Chưa ôn'] :
        studied === total ? ['✓','Đã ôn hết'] : ['◐','Đang ôn dở'];
      const title = esc(part.title);
      const ratio = studied+'/'+total;
      return '<option value="'+esc(part.id)+'" aria-label="'+title+', '+status+', '+ratio+' câu đã ôn"'+
        (part.id === session.source ? ' selected' : '')+'>'+symbol+' '+title+' ('+ratio+')</option>';
    }).join('');
    return '<optgroup label="Chương '+esc(chapter.chapter)+'">'+options+'</optgroup>';
  }).join('');
  const picker = '<select name="practice-part" aria-label="Chọn nhanh chương và phần (số câu đã ôn trên tổng số câu)" title="○ Chưa ôn · ◐ Đang ôn dở · ✓ Đã ôn hết">'+groups+'</select>';
  return '<div class="part-navigation">'+backButton+picker+forwardButton+'</div>'+
    (next ? '' : '<a class="secondary button" href="#official">Chọn chương để ôn lại</a>');
}
function mistakeReview(set) {
  const count=set.questions.filter(q=>state.mistakes.has(q.id)).length;
  const active=state.sessions['mistakes-'+set.id];
  const control=count ? '<button class="secondary" data-mistakes="'+set.id+'">'+(active?'Tiếp tục ôn câu sai':'Ôn lại '+count+' câu sai')+'</button>' : '';
  return '<div class="part mistake-review"><span><strong>Câu từng trả lời sai</strong><small>'+
    (count?count+' câu tích lũy qua các lượt học':'Chưa có câu trả lời sai trong bộ này.')+'</small></span>'+control+'</div>';
}
function startMistakeReview(source) {
  const items=catalog.get(source).questions.filter(q=>state.mistakes.has(q.id));
  if (!items.length) return;
  const key='mistakes-'+source;
  const session=state.sessions[key] || newSession(source,'practice',items);
  // Append newly missed questions without changing the learner's current position.
  session.ids=[...new Set([...session.ids,...items.map(q=>q.id)])];
  session.mistakeReview=true;
  rememberSession(key,session);
  location.hash='study/'+key;
}
function setPage(set) {
  return back('games','Mini game')+heading(set.title,set.subtitle)+
    '<div class="panel"><h2>'+progressText(set)+'</h2><div class="actions">'+practiceButton(set)+'<a class="secondary button" href="#exam/'+set.id+'">Tạo đề từ bộ này</a></div>'+mistakeReview(set)+'</div>';
}
function officialPage(openChapter) {
  return back()+heading('Ôn Quizlet theo chương',progressText(official)+'. Chọn một phần để học hoặc lấy đề ngẫu nhiên từ cả 6 chương.')+
    '<div class="actions"><a class="button" href="#exam/'+officialId+'">Luyện đề từ toàn bộ 685 câu</a><a class="text-link" href="'+quizletUrl+'" target="_blank" rel="noopener noreferrer">Mở Quizlet ↗</a></div>'+
    resume([sessionKey(officialId,'practice')])+
    '<section class="panel">'+chapterSets.map(ch=>'<details '+(openChapter===ch.chapter?'open':'')+'><summary>'+esc(ch.title)+'<small class="chapter-count">'+progressText(ch)+'</small></summary>'+mistakeReview(ch)+
    '<div class="part-list">'+ch.parts.map((part,i)=>'<div class="part"><span><strong>Phần '+(i+1)+'</strong><small>'+progressText(part)+'</small></span>'+practiceButton(part)+'</div>').join('')+'</div></details>').join('')+'</section>';
}
function examPage(source) {
  const available = [official,catalog.get(allGames),...games];
  if (catalog.get(source)?.chapter) available.push(catalog.get(source));
  const chosen = available.find(s=>s.id===source) || official;
  return back()+heading('Luyện đề','Chọn nguồn và số câu. Mỗi câu tương ứng một phút làm bài. Bạn có thể đổi đáp án trước khi nộp.')+
    '<form id="exam-form" class="panel"><div class="fields"><label class="field">Nguồn câu hỏi<select name="source">'+available.map(s=>'<option value="'+s.id+'" '+(s.id===chosen.id?'selected':'')+'>'+esc(s.title)+' ('+s.questions.length+')</option>').join('')+
    '</select></label><label class="field">Số câu<input type="number" required min="1" max="'+chosen.questions.length+'" name="count" value="'+Math.min(20,chosen.questions.length)+'"></label></div>'+
    '<label class="exam-shuffle"><input type="checkbox" name="shuffleOptions"> Đảo vị trí đáp án</label>'+
    '<div class="actions"><button class="primary">Bắt đầu làm đề</button></div></form>'+resume(['exam']);
}
function chapterPage() {
  return back()+heading('Mục lục giáo trình','Nội dung tham khảo từ slide bài giảng HCM202, bản cập nhật SP24.')+
    '<div class="panel">'+chapters.map(([roman,title,sessions,desc])=>'<details><summary>Chương '+roman+' · '+esc(title)+'</summary><p>'+esc(desc)+'</p><p class="meta">Slide bài giảng · Session '+sessions+'</p></details>').join('')+'</div>';
}

function start(source,mode,{count,ids,shuffleOptions=false}={}) {
  const key=sessionKey(source,mode,!!ids);
  const existing=state.sessions[key];
  if(existing && (mode==='exam' || ids) && !confirm('Bạn muốn thay '+(ids?'lượt ôn câu sai':'đề thi')+' đang dở bằng lượt mới?')) return;
  const items = ids ? ids.map(id=>questions.get(id)) : catalog.get(source).questions;
  const session=mode==='practice' && !ids && existing ? existing : newSession(source,mode,items,count);
  if(mode==='exam') session.shuffleOptions=shuffleOptions;
  rememberSession(key,session);
  location.hash='study/'+key;
}
function finish(auto=false, key=currentKey()) {
  const s = state.sessions[key];
  if (!s) return;
  const remaining = s.ids.length-countAnswered(s);
  if (!auto && !confirm(remaining ? 'Còn '+remaining+' câu chưa trả lời. Kết thúc lượt này?' : 'Kết thúc lượt học và xem kết quả?')) return;
  const result = {...s, ended:Date.now(), expired:auto};
  collectMistakes(result,questions,true);
  archiveSession(key,result);
  if(!auto || (route().split('/')[0]==='study' && currentKey()===key)) location.hash='result/'+result.id;
  else render();
}
function sessionOptionOrder(key, session, question) {
  const saved = session.optionOrders?.[question.id];
  if (saved) return saved;
  const shuffle = session.shuffleOptions || session.mistakeReview || key.startsWith('review-');
  if (!question.options || !shuffle) return;
  // Keep the letters already shown in a review saved before shuffling was added.
  if (Object.hasOwn(session.responses, question.id)) return;
  const order = [...question.options.keys()];
  for (let end = order.length - 1; end > 0; end--) {
    // Excluding end moves every option out of its original position.
    const other = Math.floor(Math.random() * end);
    [order[end], order[other]] = [order[other], order[end]];
  }
  session.optionOrders ??= {};
  session.optionOrders[question.id] = order;
  rememberSession(key, session);
  return order;
}
function optionText(q, index, order) {
  const text = q.options[index];
  if (!order) return text;
  if (/^Tất cả (các )?phương án trên$/i.test(text)) return 'Tất cả các phương án còn lại';
  if (text === 'Cả a và b') return 'Cả '+String.fromCharCode(65+order.indexOf(0))+' và '+String.fromCharCode(65+order.indexOf(1));
  return text;
}
function questionPage() {
  const key=currentKey(), s=state.sessions[key];
  if (!s) return back()+heading('Chưa có lượt học đang dở')+'<div class="actions"><a class="button" href="#games">Chọn bộ câu hỏi</a></div>';
  const q=questions.get(s.ids[s.index]), value=s.responses[q.id], checked=!!s.checked[q.id], practice=s.mode==='practice';
  const title=label(s.source);
  const set=catalog.get(s.source);
  const parent=set.chapter ? back('official/'+set.chapter,'Bộ đề Quizlet') : s.source===officialId ? back('official','Bộ đề Quizlet') : s.source===allGames ? back('games','Mini game') : back('set/'+s.source,'Mini game');
  const order=sessionOptionOrder(key,s,q);
  const options=q.options ? '<div class="choices" role="group" aria-label="Các phương án">'+(order || [...q.options.keys()]).map((i,position)=>{
    const selected=Array.isArray(value) ? value.includes(i) : value===i;
    const correct=Array.isArray(q.answer) ? q.answer.includes(i) : q.answer===i;
    const status=checked && correct ? ' · Đáp án đúng' : checked && selected ? ' · Đã chọn sai' : '';
    const cls=checked && correct ? 'correct' : checked && selected ? 'incorrect' : selected ? 'selected' : '';
    return '<button class="choice '+cls+'" aria-pressed="'+selected+'" data-choice="'+i+'" '+(checked?'disabled':'')+'><span class="letter">'+String.fromCharCode(65+position)+'</span><span>'+esc(optionText(q,i,order))+status+'</span></button>';
  }).join('')+'</div>' : '<label class="field choices">Câu trả lời<input class="response" value="'+esc(value)+'" '+(checked?'disabled':'')+'></label>';
  let feedback='';
  if (checked) feedback='<div class="feedback" role="status"><strong>'+(isCorrect(q,value)?'Chính xác':'Cần ôn lại')+'</strong><p>Đáp án: '+esc(answerText(q,q.answer,order))+'</p>'+answerNotes(q)+'</div>';
  const instruction=Array.isArray(q.answer)?'<p class="note">'+(practice?'Chọn '+q.answer.length+' phương án. Kết quả sẽ hiện khi bạn chọn đủ.':'Chọn tất cả phương án đúng.')+'</p>':'';
  return '<div class="reading">'+(practice?parent:back('exam','Luyện đề'))+heading(title,modeLabel(s))+'<div class="panel"><div class="quiz-top"><span>Câu '+(s.index+1)+' / '+s.ids.length+'</span><span class="clock">'+(practice?'Ôn theo thứ tự':'')+'</span></div><progress aria-label="Vị trí hiện tại" value="'+(s.index+1)+'" max="'+s.ids.length+'"></progress><h2 class="prompt">'+renderPrompt(q.prompt)+'</h2>'+instruction+options+feedback+
    '<div class="quiz-nav"><button class="secondary" data-action="prev" '+(s.index===0?'disabled':'')+'>Câu trước</button><div class="actions">'+
    (s.index<s.ids.length-1 ? action('next','Câu tiếp',practice&&!checked?'secondary':'primary') : action('finish',practice?'Kết thúc':'Nộp bài'))+
    '</div></div></div><div class="score-line note"><span>Đã trả lời '+countAnswered(s)+' / '+s.ids.length+' câu</span><div class="actions">'+partNavigation(s)+(s.index<s.ids.length-1?action('finish',practice?'Kết thúc lượt ôn':'Nộp bài','secondary'):'')+'</div></div></div>';
}
function answerText(q,value,order) {
  if (value===undefined) return 'Chưa trả lời';
  if (Array.isArray(value)) return value.map(i=>answerText(q,i,order)).join('\n');
  return q.options ? String.fromCharCode(65+(order ? order.indexOf(value) : value))+'. '+optionText(q,value,order) : value;
}
function answerNotes(q, renderText=esc) {
  const chars=Array.from(q.explanation || '');
  const fragments=[];
  let cursor=0;
  for (const [start,end] of q.explanationBold || []) {
    fragments.push(renderText(chars.slice(cursor,start).join('')), '<strong>'+renderText(chars.slice(start,end).join(''))+'</strong>');
    cursor=end;
  }
  fragments.push(renderText(chars.slice(cursor).join('')));
  return (chars.length?'<p class="source-note">'+fragments.join('')+'</p>':'')+
    (q.reviewedAlternative?'<small class="meta">Phương án in đậm được đối chiếu theo nội dung đáp án của câu chính.</small>':'')+
    (q.answerImages || []).map(url=>'<p><a class="text-link" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">Xem ảnh kèm đáp án trên Quizlet ↗</a></p>').join('');
}
function resultPage(s) {
  const correct=score(s);
  return '<div class="reading">'+back('history','Lịch sử')+heading('Kết quả '+modeLabel(s).toLowerCase(),label(s.source))+
    '<div class="panel"><div class="big-score">'+correct+' / '+s.ids.length+'</div><p>Số câu đúng · '+Math.round(100*correct/s.ids.length)+'%</p><p class="note">'+(s.expired?'Đã hết giờ. ':'')+'Đã trả lời '+countAnswered(s)+' câu.</p><div class="actions">'+partNavigation(s)+(correct<s.ids.length?'<button class="primary" data-retry="'+s.id+'">Ôn lại '+(s.ids.length-correct)+' câu sai hoặc bỏ trống</button>':'')+'<a class="secondary button" href="#exam/'+s.source+'">Tạo đề khác</a></div></div>'+
    '<section class="section"><h2>Xem lại bài làm</h2><div class="panel">'+s.ids.map((id,i)=>{
      const q=questions.get(id),value=s.responses[id],order=s.optionOrders?.[id];
      return '<details><summary>Câu '+(i+1)+' · '+(value===undefined?'Bỏ trống':isCorrect(q,value)?'Đúng':'Sai')+'</summary><p class="prompt">'+renderPrompt(q.prompt)+'</p><p>Bạn chọn: '+esc(answerText(q,value,order))+'</p><p><strong>Đáp án: '+esc(answerText(q,q.answer,order))+'</strong></p>'+answerNotes(q)+'</details>';
    }).join('')+'</div></section></div>';
}
function historyPage() {
  return back()+heading('Lịch sử học tập','30 lượt gần nhất được lưu trên trình duyệt này.')+resume(Object.keys(state.sessions))+
    '<div class="panel">'+(state.history.length?state.history.map(s=>'<div class="list-row"><h3><a href="#result/'+s.id+'">'+esc(label(s.source))+'</a></h3><p>'+modeLabel(s)+' · '+new Date(s.ended).toLocaleString('vi-VN')+' · '+score(s)+' / '+s.ids.length+' câu đúng</p><a class="text-link" href="#result/'+s.id+'">Xem bài làm</a></div>').join(''):'<h2>Chưa có lượt hoàn thành</h2><p class="sub">Kết quả và các câu cần ôn lại sẽ xuất hiện ở đây sau khi bạn kết thúc lượt học.</p>')+'</div>';
}
function tick() {
  const s=state.sessions.exam;
  if (!s?.deadline) return;
  const seconds=Math.ceil((s.deadline-Date.now())/1000);
  if(seconds<=0){finish(true,'exam');return;}
  const clock=currentKey()==='exam' ? document.querySelector('.clock') : null;
  if(clock) clock.textContent='Còn '+number(Math.floor(seconds/60))+':'+number(seconds%60);
}
function render() {
  const [page,id]=route().split('/');
  const pages={home,main:home,games:gamesPage,chapters:chapterPage,search:searchPage,exam:()=>examPage(id),official:()=>officialPage(id),set:()=>games.some(g=>g.id===id)?setPage(catalog.get(id)):gamesPage(),study:questionPage,history:historyPage,
    result:()=>{const s=state.history.find(h=>h.id===id);return s?resultPage(s):historyPage();}};
  main.innerHTML=(Object.hasOwn(pages,page)?pages[page]:home)();
  if(!state.saved) main.insertAdjacentHTML('afterbegin','<p role="status">Trình duyệt chưa lưu được tiến độ. Hãy giữ trang này mở trong lúc làm bài.</p>');
  document.querySelectorAll('nav a,.history-link').forEach(a=>{
    const current=page==='set'?'games':page==='result'?'history':page;
    if(a.hash==='#'+current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  document.title=(main.querySelector('h1')?.textContent || 'Sổ tay ôn tập')+' · HCM202';
  clearInterval(timer);
  if (state.sessions.exam?.deadline) {timer=setInterval(tick,1000);tick();}
}
main.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b || b.disabled) return;
  if(b.dataset.practice) return start(b.dataset.practice,'practice');
  if(b.dataset.mistakes) return startMistakeReview(b.dataset.mistakes);
  if(b.dataset.retry) {
    const s=state.history.find(h=>h.id===b.dataset.retry);
    return start(s.source,'practice',{ids:s.ids.filter(id=>!isCorrect(questions.get(id),s.responses[id]))});
  }
  const key=currentKey(), s=state.sessions[key];
  if(!s || route().split('/')[0]!=='study')return;
  if(s.deadline && Date.now()>=s.deadline)return finish(true);
  const id=s.ids[s.index];
  if(b.hasAttribute('data-choice')) {
    const choice=Number(b.dataset.choice);
    if(Array.isArray(questions.get(id).answer)) {
      const selected=new Set(s.responses[id] || []);
      if(selected.has(choice))selected.delete(choice);else selected.add(choice);
      if(selected.size)s.responses[id]=[...selected].sort((a,b)=>a-b);
      else delete s.responses[id];
    } else s.responses[id]=choice;
    const answer=questions.get(id).answer;
    if(s.mode==='practice' && (!Array.isArray(answer) || s.responses[id]?.length===answer.length)) {
      s.checked[id]=true;
      markStudied(id);
      recordMistake(questions.get(id),s.responses[id]);
    }
  }
  else switch(b.dataset.action){
    case 'prev': s.index=Math.max(0,s.index-1);break;
    case 'next': s.index=Math.min(s.ids.length-1,s.index+1);break;
    case 'finish': return finish();
    default:return;
  }
  rememberSession(key,s);render();
  if(b.dataset.action==='prev'||b.dataset.action==='next')main.focus();
  else if(b.hasAttribute('data-choice'))main.querySelector('[data-choice="'+b.dataset.choice+'"]')?.focus();
});
main.addEventListener('input',e=>{
  if(!e.target.matches('.response'))return;
  const key=currentKey(),s=state.sessions[key],id=s.ids[s.index];
  if(e.target.value.trim())s.responses[id]=e.target.value;else delete s.responses[id];
  rememberSession(key,s);
});
main.addEventListener('change',e=>{
  if(e.target.name==='practice-part') return start(e.target.value,'practice');
  if(e.target.matches('.response')) {
    const key=currentKey(),s=state.sessions[key],id=s.ids[s.index];
    if(s.mode==='practice' && Object.hasOwn(s.responses,id)) {
      s.checked[id]=true;markStudied(id);recordMistake(questions.get(id),s.responses[id]);rememberSession(key,s);render();
    }
    return;
  }
  if(e.target.name!=='source')return;
  const count=e.target.form.elements.count;
  count.max=catalog.get(e.target.value).questions.length;
  count.value=Math.min(Number(count.value)||20,Number(count.max));
});
main.addEventListener('submit',e=>{
  if(e.target.id!=='exam-form')return;
  e.preventDefault();
  const {source,count,shuffleOptions}=e.target.elements;
  start(source.value,'exam',{count:Number(count.value),shuffleOptions:shuffleOptions.checked});
});
async function load(name) {
  const response=await fetch(name);
  if(!response.ok)throw Error(name);
  return response.json();
}
try {
  const [sets,cards]=await Promise.all([load('games.json'),load('official.json')]);
  games=sets;
  official={id:officialId,title:'Bộ đề Quizlet',questions:cards};
  chapterSets=chapters.map(([roman,title],index)=>{
    const items=cards.filter(q=>q.chapter===index+1);
    const count=Math.ceil(items.length/20);
    const parts=Array.from({length:count},(_,i)=>({
      id:'quizlet-ch'+(index+1)+'-p'+(i+1), chapter:roman,
      title:'Chương '+roman+' · Phần '+(i+1),
      questions:items.slice(Math.floor(i*items.length/count),Math.floor((i+1)*items.length/count))
    }));
    return {id:'quizlet-ch'+(index+1),chapter:roman,title:'Chương '+roman+' · '+title,questions:items,parts};
  });
  const combined={id:allGames,title:'Tất cả mini game',questions:games.flatMap(s=>s.questions)};
  orderedParts=chapterSets.flatMap(chapter=>chapter.parts);
  catalog=new Map([combined,...games,official,...chapterSets,...orderedParts].map(s=>[s.id,s]));
  questions=new Map([...combined.questions,...cards].map(q=>[q.id,q]));
  searchPage=createQuestionSearch(main,chapterSets,games,answerText,answerNotes);
  const usable=s=>s && catalog.has(s.source) && Array.isArray(s.ids) && s.ids.length && s.ids.every(id=>questions.has(id));
  readState(usable,questions);
  window.addEventListener('storage',event=>{if(syncChange(event,usable))render();});
  document.querySelector('.history-link').insertAdjacentHTML('afterbegin',icon('history'));
  window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);main.focus({preventScroll:true});});
  render();
} catch(error) {
  console.error(error);
  main.innerHTML='<div class="panel"><h1>Chưa tải được bộ câu hỏi</h1><p>Kiểm tra kết nối rồi tải lại trang.</p><div class="actions"><button class="primary" id="reload">Tải lại</button></div></div>';
  document.querySelector('#reload').onclick=()=>location.reload();
}
