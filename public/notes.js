const notebook = document.querySelector('.notebook');
const picker = document.querySelector('#note-picker');
const title = document.querySelector('#note-title');
const body = document.querySelector('#note-body');
const status = document.querySelector('#note-status');
const expand = document.querySelector('#note-expand');
const toggle = document.querySelector('#note-toggle');
const visibilityKey = 'hcm202-notes-v1:hidden';
const prefix = 'hcm202-notes-v1:page:';
const selectedKey = 'hcm202-notes-v1:selected';
const notes = new Map();
const storedIds = new Set();
const pendingFields = new Map();
let currentId;

function report(message) {
  if (status.textContent !== message) status.textContent = message;
}

function storageError() {
  report('Chưa lưu được trên trình duyệt. Hãy sao chép ghi chú trước khi đóng trang.');
}

function readNote(id) {
  const note = JSON.parse(localStorage.getItem(prefix + id));
  return note && typeof note.title === 'string' && typeof note.body === 'string' ? note : null;
}

function noteLabel(note) {
  return note.title.trim() || note.body.trim().split('\n')[0].slice(0, 60) || 'Ghi chú chưa có tiêu đề';
}

function refreshPicker() {
  picker.replaceChildren();
  const entries = [...notes.entries()].sort((a, b) => b[1].created - a[1].created);
  for (const [id, note] of entries) picker.add(new Option(noteLabel(note), id));
  picker.value = currentId;
}

function showNote(id) {
  const note = notes.get(id);
  currentId = id;
  if (title.value !== note.title) title.value = note.title;
  if (body.value !== note.body) body.value = note.body;
  refreshPicker();
}

function selectNote(id) {
  showNote(id);
  try {
    localStorage.setItem(selectedKey, id);
    if (pendingFields.has(id)) storageError();
    else report('Tự lưu trên trình duyệt này');
  } catch { storageError(); }
}

function removeNote(id) {
  if (!notes.delete(id)) return;
  pendingFields.delete(id);
  storedIds.delete(id);
  if (currentId !== id) {
    refreshPicker();
    return;
  }
  if (!notes.size) notes.set('first', { title: '', body: '', created: 0 });
  const next = [...notes.entries()].sort((a, b) => b[1].created - a[1].created)[0];
  selectNote(next[0]);
}

function saveField(field, value) {
  const note = notes.get(currentId);
  note[field] = value;
  const pending = pendingFields.get(currentId) || new Set();
  pending.add(field);
  pendingFields.set(currentId, pending);
  try {
    // Merge the other field so a title edit in another tab survives this keystroke.
    const latest = readNote(currentId);
    if (!latest && storedIds.has(currentId)) {
      removeNote(currentId);
      report('Ghi chú vừa được xóa ở tab khác.');
      return;
    }
    if (latest) {
      const other = field === 'title' ? 'body' : 'title';
      if (!pending.has(other)) note[other] = latest[other];
    }
    localStorage.setItem(prefix + currentId, JSON.stringify(note));
    storedIds.add(currentId);
    pendingFields.delete(currentId);
    report('Đã lưu trên trình duyệt này');
  } catch { storageError(); }
  const option = picker.selectedOptions[0];
  if (option) option.textContent = noteLabel(note);
}

function setExpanded(open) {
  notebook.classList.toggle('expanded', open);
  expand.setAttribute('aria-expanded', String(open));
  expand.textContent = open ? 'Thu gọn' : 'Mở rộng';
}

function showNotebook(visible) {
  notebook.hidden = !visible;
  toggle.setAttribute('aria-expanded', String(visible));
  toggle.textContent = visible ? 'Ẩn ghi chú' : 'Hiện ghi chú';
}

function toggleNotebook() {
  showNotebook(notebook.hidden);
  try {
    localStorage.setItem(visibilityKey, String(notebook.hidden));
  } catch { /* Visibility still applies to this tab. */ }
  if (notebook.hidden) toggle.focus({ preventScroll: true });
  else body.focus({ preventScroll: true });
}

try {
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    const id = key.slice(prefix.length);
    const note = readNote(id);
    if (note) {
      notes.set(id, note);
      storedIds.add(id);
    }
  }
  currentId = localStorage.getItem(selectedKey);
  showNotebook(localStorage.getItem(visibilityKey) !== 'true');
} catch { storageError(); }
if (!notes.size) notes.set('first', { title: '', body: '', created: 0 });
showNote(notes.has(currentId) ? currentId : notes.keys().next().value);

title.addEventListener('input', () => saveField('title', title.value));
body.addEventListener('input', () => saveField('body', body.value));
picker.addEventListener('change', () => selectNote(picker.value));
document.querySelector('#note-delete').addEventListener('click', () => {
  const id = currentId;
  if (!window.confirm('Xóa ghi chú “' + noteLabel(notes.get(id)) + '”?')) return;
  try {
    localStorage.removeItem(prefix + id);
  } catch {
    report('Chưa xóa được ghi chú. Hãy thử lại.');
    return;
  }
  removeNote(id);
  report('Đã xóa ghi chú.');
});
expand.addEventListener('click', () => setExpanded(!notebook.classList.contains('expanded')));
toggle.addEventListener('click', toggleNotebook);
document.querySelector('#note-hide').addEventListener('click', toggleNotebook);
document.querySelector('#note-new').addEventListener('click', () => {
  const id = crypto.randomUUID();
  notes.set(id, { title: '', body: '', created: Date.now() });
  selectNote(id);
  saveField('body', '');
  setExpanded(true);
  title.focus();
});

window.addEventListener('storage', event => {
  if (!event.key?.startsWith(prefix)) return;
  const id = event.key.slice(prefix.length);
  try {
    const note = readNote(id);
    if (!note) {
      removeNote(id);
      return;
    }
    storedIds.add(id);
    for (const field of pendingFields.get(id) || []) note[field] = notes.get(id)[field];
    notes.set(id, note);
    if (id === currentId) showNote(id);
    else refreshPicker();
  } catch { storageError(); }
});
