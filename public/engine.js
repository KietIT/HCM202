export const quizletUrl = 'https://quizlet.com/1017889214/';
export const officialId = 'quizlet-1017889214';
export const allGames = 'all-games';

export function shuffled(items) {
  const copy = [...items];
  for (let end = copy.length - 1; end > 0; end--) {
    const other = Math.floor(Math.random() * (end + 1));
    [copy[end], copy[other]] = [copy[other], copy[end]];
  }
  return copy;
}

export function isCorrect(question, response) {
  if (response === undefined || response === null) return false;
  if (Array.isArray(question.answer)) {
    return Array.isArray(response) && response.length === question.answer.length
      && question.answer.every(index => response.includes(index));
  }
  if (question.options) return question.answer === response;
  const normalize = value => String(value).normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
  return normalize(question.answer) === normalize(response);
}

export function newSession(source, mode, questions, count) {
  const selected = mode === 'exam' ? shuffled(questions).slice(0, count) : questions;
  const started = Date.now();
  return { id: crypto.randomUUID(), source, mode, ids: selected.map(q => q.id), index: 0,
    responses: {}, checked: {}, started, deadline: mode === 'exam' ? started + selected.length * 60_000 : null };
}

const prefix = 'hcm202-v2:';
export const sessionKey = (source, mode, retry=false) => mode==='exam' ? 'exam' : (retry?'review-':'practice-')+source;
export const state = { sessions: {}, seen: new Set(), mistakes: new Set(), history: [], last: '', saved: true };

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(prefix+key);
    else localStorage.setItem(prefix+key, JSON.stringify(value));
  } catch { state.saved=false; }
}

export function rememberSession(key, session) {
  state.sessions[key]=session;
  write('session:'+key,session);
  if (state.last!==key) {
    state.last=key;
    write('last',key);
  }
}

export function markStudied(id) {
  if (state.seen.has(id)) return;
  state.seen.add(id);
  write('seen:'+id,1);
}

export function recordMistake(question, response) {
  if (response == null || isCorrect(question,response) || state.mistakes.has(question.id)) return;
  state.mistakes.add(question.id);
  write('mistake:'+question.id,1);
}

export function collectMistakes(session, questionMap, finished) {
  for (const [id,response] of Object.entries(session.responses)) {
    const question=questionMap.get(id);
    if (question && (finished || (session.mode==='practice' && session.checked[id]))) {
      recordMistake(question,response);
    }
  }
}

export function archiveSession(key, session) {
  delete state.sessions[key];
  write('session:'+key,null);
  if (!state.history.some(s=>s.id===session.id)) state.history.unshift(session);
  state.history.sort((a,b)=>b.ended-a.ended);
  write('result:'+session.id,session);
  for (const old of state.history.splice(30)) write('result:'+old.id,null);
}

export function readState(usable, questionMap) {
  const validate = session => {
    if (!usable(session)) return false;
    session.checked ||= {};
    session.responses ||= {};
    return true;
  };
  try {
    for (const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix))) {
      const suffix=key.slice(prefix.length);
      if (suffix.startsWith('seen:')) { state.seen.add(suffix.slice(5)); continue; }
      if (suffix.startsWith('mistake:')) { state.mistakes.add(suffix.slice(8)); continue; }
      const value=JSON.parse(localStorage.getItem(key));
      if (suffix==='last') state.last=value;
      if (suffix.startsWith('session:') && validate(value)) state.sessions[suffix.slice(8)]=value;
      if (suffix.startsWith('result:') && validate(value)) state.history.push(value);
    }
    state.history.sort((a,b)=>b.ended-a.ended);
    const legacy=JSON.parse(localStorage.getItem('hcm202-study-v1'));
    if (!legacy) return;
    for (const session of legacy.history || []) {
      if (!validate(session)) continue;
      if (session.mode==='practice') Object.keys(session.responses).forEach(markStudied);
      if (!state.history.some(s=>s.id===session.id)) {
        state.history.push(session);
        write('result:'+session.id,session);
      }
    }
    state.history.sort((a,b)=>b.ended-a.ended);
    const session=legacy.active;
    if (validate(session)) {
      if (session.mode==='practice') {
        for (const [id,response] of Object.entries(session.responses)) {
          const answer=questionMap.get(id)?.answer;
          if (session.checked[id] || !Array.isArray(answer) || response?.length>=answer.length) {
            session.checked[id]=true;
            markStudied(id);
          }
        }
      }
      const key=sessionKey(session.source,session.mode);
      if (!state.sessions[key]) rememberSession(key,session);
    }
    if (state.saved) localStorage.removeItem('hcm202-study-v1');
  } catch { state.saved=false; }
  finally {
    for (const s of state.history) collectMistakes(s,questionMap,true);
    for (const s of Object.values(state.sessions)) collectMistakes(s,questionMap,false);
  }
}

export function syncChange(event, usable) {
  if (!event.key?.startsWith(prefix)) return false;
  const key=event.key.slice(prefix.length);
  const value=JSON.parse(event.newValue);
  if (key.startsWith('session:')) {
    const slot=key.slice(8);
    if (usable(value)) state.sessions[slot]=value;
    else delete state.sessions[slot];
  } else if (key.startsWith('seen:')) {
    if (value) state.seen.add(key.slice(5));
  } else if (key.startsWith('mistake:')) {
    if (value) state.mistakes.add(key.slice(8));
  } else if (key.startsWith('result:')) {
    state.history=state.history.filter(s=>s.id!==key.slice(7));
    if (usable(value)) state.history.push(value);
    state.history.sort((a,b)=>b.ended-a.ended);
  } else if (key==='last') state.last=value;
  return true;
}
