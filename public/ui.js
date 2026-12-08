export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

export function renderPrompt(text, renderText=esc) {
  let html = '', cursor = 0;
  for (const match of text.matchAll(/(?<![\p{L}\p{M}])không\s+đúng(?![\p{L}\p{M}])/giu)) {
    html += renderText(text.slice(cursor, match.index))+
      '<strong class="prompt-negation">'+renderText(match[0])+'</strong>';
    cursor = match.index + match[0].length;
  }
  return html + renderText(text.slice(cursor));
}

const shapes = {
  book: '<path d="M3 5q5-1 9 2 4-3 9-2v14q-5-1-9 2-4-3-9-2zM12 7v14"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  play: '<path d="m7 4 13 8-13 8z"/>',
  history: '<path d="M3 11a9 9 0 1 1 2.5 7M3 5v6h6M12 7v5l3 2"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m15 5-7 7 7 7"/>'
};
export const icon = name => '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24">'+shapes[name]+'</svg>';
export const back = (path='home', text='Tổng quan') => '<a class="bread text-link" href="#'+path+'">'+icon('back')+esc(text)+'</a>';
export const heading = (title, desc='') => '<h1 class="page-title">'+esc(title)+'</h1>'+(desc ? '<p class="lede">'+esc(desc)+'</p>' : '');

export const chapters = [
  ['I','Khái niệm, đối tượng và phương pháp nghiên cứu','2–3','Khái niệm tư tưởng Hồ Chí Minh, đối tượng nghiên cứu và ý nghĩa học tập bộ môn.'],
  ['II','Cơ sở, quá trình hình thành và phát triển tư tưởng Hồ Chí Minh','4–6','Cơ sở thực tiễn, lý luận và nhân tố chủ quan. Các giai đoạn hình thành và phát triển tư tưởng Hồ Chí Minh.'],
  ['III','Độc lập dân tộc và chủ nghĩa xã hội','7–12','Cách mạng giải phóng dân tộc và mối quan hệ giữa độc lập dân tộc với chủ nghĩa xã hội.'],
  ['IV','Đảng Cộng sản Việt Nam và Nhà nước của nhân dân, do nhân dân, vì nhân dân','13–17','Vai trò của Đảng, xây dựng Đảng và xây dựng Nhà nước dân chủ, pháp quyền, trong sạch, vững mạnh.'],
  ['V','Đại đoàn kết toàn dân tộc và đoàn kết quốc tế','19–24','Lực lượng, hình thức tổ chức đại đoàn kết và sự kết hợp sức mạnh dân tộc với sức mạnh thời đại.'],
  ['VI','Văn hóa, đạo đức, con người','25–28','Quan điểm về văn hóa, chuẩn mực đạo đức, xây dựng con người và sự vận dụng trong thời kỳ đổi mới.']
];
