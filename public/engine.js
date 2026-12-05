export const quizletUrl = 'https://quizlet.com/vn/1017889214/hcm202-chuan-nhung-hoang-flash-cards/';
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

export function readState() {
  try {
    const value = JSON.parse(localStorage.getItem('hcm202-study-v1'));
    if (value && Array.isArray(value.history)) return value;
  } catch { /* Storage may be disabled in private browsing. */ }
  return { active: null, history: [] };
}

export function saveState(state) {
  try {
    localStorage.setItem('hcm202-study-v1', JSON.stringify(state));
    return true;
  } catch { return false; }
}
