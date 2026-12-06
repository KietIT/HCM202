import { back, esc, heading } from './ui.js';

function normalize(text) {
  return text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function createQuestionSearch(main, chapterSets, games, answerText, answerNotes) {
  const entries = [];
  function indexSet(set, source, label, parentTitle) {
    set.questions.forEach((q, index) => {
      const location = label+' · Câu '+(index+1);
      entries.push({
        q, source, location, prompt: normalize(q.prompt),
        text: normalize([q.prompt, ...(q.options || []), answerText(q,q.answer),
          q.explanation || '', location, parentTitle].join(' '))
      });
    });
  }
  for (const chapter of chapterSets) {
    for (const part of chapter.parts) indexSet(part,'quizlet','Quizlet · '+part.title,chapter.title);
  }
  for (const game of games) indexSet(game,'games','Mini game · '+game.title,game.subtitle);

  let query = '', source = 'all', page = 0;
  const pageSize = 20;
  function matches() {
    const phrase = normalize(query);
    const words = phrase.split(' ').filter(Boolean);
    const results = entries.filter(entry => (source === 'all' || entry.source === source)
      && words.every(word => entry.text.includes(word)));
    if (!phrase) return results;
    const rank = entry => entry.prompt.includes(phrase) ? 0 : words.every(word => entry.prompt.includes(word)) ? 1 : 2;
    return results.sort((a,b) => rank(a)-rank(b));
  }
  function result({q,location}) {
    const options = q.options ? '<ol type="A">'+q.options.map(o=>'<li>'+esc(o)+'</li>').join('')+'</ol>' : '';
    return '<details class="search-hit"><summary><small>'+esc(location)+'</small>'+esc(q.prompt)+'</summary>'+
      options+'<p class="search-answer"><strong>Đáp án: '+esc(answerText(q,q.answer))+'</strong></p>'+answerNotes(q)+'</details>';
  }
  function resultsMarkup() {
    const items = matches();
    if (!items.length) return '<p role="status">Không tìm thấy câu hỏi. Hãy thử từ khóa ngắn hơn hoặc chọn cả hai nguồn.</p>';
    const start = page*pageSize, end = Math.min(start+pageSize,items.length);
    const pager = items.length <= pageSize ? '' : '<div class="actions" aria-label="Phân trang">'+
      '<button class="secondary" data-search-page="-1" '+(page===0?'disabled':'')+'>Trang trước</button>'+
      '<span>Trang '+(page+1)+' / '+Math.ceil(items.length/pageSize)+'</span>'+
      '<button class="secondary" data-search-page="1" '+(end===items.length?'disabled':'')+'>Trang sau</button></div>';
    return '<p class="meta" role="status">Hiển thị '+(start+1)+'–'+end+' trong '+items.length+' câu hỏi</p>'+
      items.slice(start,end).map(result).join('')+pager;
  }
  function refresh() {
    main.querySelector('#search-results').innerHTML = resultsMarkup();
  }
  main.addEventListener('input', e => {
    if (e.target.id !== 'question-query') return;
    query=e.target.value; page=0; refresh();
  });
  main.addEventListener('change', e => {
    if (e.target.id !== 'question-source') return;
    source=e.target.value; page=0; refresh();
  });
  main.addEventListener('click', e => {
    const button=e.target.closest('[data-search-page]');
    if (!button || button.disabled) return;
    page+=Number(button.dataset.searchPage);
    refresh();
    main.querySelector('#search-results').focus();
  });
  return function searchPage() {
    return back()+heading('Tìm kiếm câu hỏi','Tra theo từ khóa trong câu hỏi, phương án hoặc lời giải. Chọn một kết quả để xem đáp án.')+
      '<div class="panel"><div class="fields"><label class="field">Từ khóa<input type="search" id="question-query" placeholder="Ví dụ: đại đoàn kết" value="'+esc(query)+'"></label>'+
      '<label class="field">Nguồn câu hỏi<select id="question-source">'+[['all','Cả hai nguồn'],['quizlet','Quizlet'],['games','Mini game']].map(([id,name])=>
        '<option value="'+id+'" '+(source===id?'selected':'')+'>'+name+'</option>').join('')+'</select></label></div></div>'+
      '<section id="search-results" class="panel" tabindex="-1" aria-label="Kết quả tìm kiếm">'+resultsMarkup()+'</section>';
  };
}
