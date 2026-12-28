const D = window.DATA;
const $ = s => document.querySelector(s);

// 一律用 textContent 建立節點，表格內容不會被當成 HTML
function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) n[k] = v; else if (v !== false && v !== '') n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.filter(k => k !== null && k !== false && k !== ''));
  return n;
}
const link = (href, text) => href ? el('a', { class: 'btn', href, target: '_blank', rel: 'noopener' }, text) : null;
function picture(src, alt, empty) {
  if (!src) return el('div', { class: 'pic' }, empty);
  const img = el('img', D.public ? { alt } : { src, alt, loading: 'lazy' });
  if (D.public) window.loadPhoto(img, src);  // 公開版照片是加密檔
  return el('div', { class: 'pic' }, img);
}
const years = p => [...new Set(p.jobs.map(j => j.y))].sort((a, b) => a - b);
const span = p => { const y = years(p); return (y.length > 1 ? `${y[0]}、…、${y.at(-1)}` : `${y[0]}`) + ` 學年度 · ${y.length} 冊`; };
const latestPhoto = p => [...p.photos].sort((a, b) => b.y - a.y).find(f => f.file);
const role = j => [j.dept, j.cls && `${j.cls} 班`, j.title !== j.dept && j.title, j.subject].filter(Boolean).join('／');

function open(...content) {
  const d = $('dialog');
  d.replaceChildren(el('button', { class: 'close', onclick: () => d.close() }, '關閉'), ...content.filter(Boolean));
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

// 主表裡已整理（含部分）的學年度
const arranged = () => D.books.filter(b => b.done === '完成' || b.done === '部分').map(b => b.y).sort((a, b) => a - b);

// 高三班級合照
function classPhoto(src, alt) {
  const img = el('img', D.public ? { alt } : { src, alt });
  const a = el('a', { class: 'classphoto', href: D.public ? '' : src, target: '_blank', rel: 'noopener' }, img);
  if (D.public) {
    img.onload = () => { a.href = img.src; };  // 解密後才有可開啟的原圖
    window.loadPhoto(img, src);
  }
  return a;
}
function showClass(p, y) {
  open(
    el('button', { class: 'back', onclick: () => showPerson(p) }, `← 回到 ${p.name}`),
    el('h2', {}, `${y} 學年度班級合照`),
    ...p.classes[y].flatMap(c => [
      el('h3', {}, `${c.cls} 班／導師 ${p.name}`),
      ...c.photos.map((src, i) => classPhoto(src, `${y} 學年度 ${c.cls} 班合照 ${i + 1}`))]),
    el('p', { class: 'hint' }, '點照片可開啟原圖。合照含學生，僅供校內檢視，請勿轉傳。'));
}

function showPerson(p) {
  const ys = years(p);
  const has = y => Boolean(p.classes && p.classes[y]);
  const classNames = y => p.classes[y].map(c => c.cls).join('、');
  const jobsOf = y => p.jobs.filter(j => j.y === y);
  const homeroom = ys.filter(y => jobsOf(y).some(j => j.cls || j.dept.includes('導師') || j.title.includes('導師'))).length;
  const stat = (n, label) => el('div', { class: 'stat' }, el('b', {}, String(n)), el('span', {}, label));
  const depts = [...new Set([...p.jobs].sort((a, b) => a.y - b.y).map(j => j.dept).filter(Boolean))];
  open(
    el('h2', {}, p.name),
    p.name !== p.orig ? el('p', {}, `原冊寫法：${p.orig}`) : null,
    el('div', { class: 'stats' },
      stat(ys.length, '個入冊年度'), stat(`${ys[0]}–${ys.at(-1)}`, '首次–最後入冊（學年度）'), stat(homeroom, '年擔任導師')),
    el('p', {}, `曾列名：${depts.join('、')}`),
    el('h3', {}, '任職年度統計'),
    el('div', { class: 'timeline' }, ...arranged().map(y => has(y)
      ? el('button', { class: 'on photo', title: `看 ${classNames(y)} 班合照`, onclick: () => showClass(p, y) }, String(y))
      : el('span', { class: ys.includes(y) ? 'on' : '', title: jobsOf(y).map(role).join('；') || '未列名' }, String(y)))),
    el('p', { class: 'hint' }, '深色＝該年紀念冊有列名。只計已整理的冊別，不代表到職或離職年。' + (p.classes ? '有底線的年度可點選，看高三導師班合照。' : '')),
    el('h3', {}, '歷年照片與職務'),
    el('div', { class: 'grid' }, ...ys.map(y => {
      const f = p.photos.find(f => f.y === y && f.file) || p.photos.find(f => f.y === y);
      return el('figure', {},
        picture(f && f.file, `${p.name} ${y} 學年度`, '尚無照片'),
        el('figcaption', {}, el('a', { href: `books.html?y=${y}` }, `${y} 學年度`),
          ...jobsOf(y).map(j => el('div', {}, role(j))),
          has(y) ? el('button', { class: 'classbtn', onclick: () => showClass(p, y) }, `${classNames(y)} 班合照`) : null,
          f && !f.file && f.cloud ? el('a', { href: f.cloud, target: '_blank', rel: 'noopener' }, '雲端原檔') : null));
    })));
}

function teachers() {
  const q = $('#q'), y = $('#year'), dept = $('#dept'), more = $('#more'), sort = $('#sort');
  const fill = (s, list, label) => list.forEach(v => s.append(el('option', { value: v }, label(v))));
  fill(y, [...new Set(D.people.flatMap(years))].sort((a, b) => b - a), v => `${v} 學年度`);
  fill(dept, [...new Set(D.people.flatMap(p => p.jobs.map(j => j.dept)).filter(Boolean))].sort(), v => v);
  let limit = 60;
  function render(reset) {
    if (reset) limit = 60;
    const k = q.value.trim();
    const list = D.people.filter(p =>
      p.jobs.some(j => (!y.value || j.y === +y.value) && (!dept.value || j.dept === dept.value)) &&
      (!k || [p.name, p.orig, ...p.jobs.map(role)].join(' ').includes(k)))
      .sort((a, b) => (sort.value === 'count' ? years(b).length - years(a).length : 0) ||
        Math.max(...years(b)) - Math.max(...years(a)) || years(b).length - years(a).length);
    $('#count').textContent = `共 ${list.length} 位`;
    $('#list').replaceChildren(...list.slice(0, limit).map(p => el('button', { class: 'card', onclick: () => showPerson(p) },
      picture(latestPhoto(p)?.file, p.name, '尚無照片'), el('b', {}, p.name), el('span', {}, span(p)))));
    more.hidden = list.length <= limit;
  }
  q.oninput = y.onchange = dept.onchange = sort.onchange = () => render(true);
  more.onclick = () => { limit += 60; render(); };
  const id = new URLSearchParams(location.search).get('id');
  render();
  const p = D.people.find(x => x.id === id);
  if (p) showPerson(p);
}

function showBook(b) {
  const staff = D.people.flatMap(p => p.jobs.filter(j => j.y === b.y).map(j => ({ p, j })));
  const who = ({ p }) => el('a', { href: `teachers.html?id=${p.id}` }, p.name);
  const classes = staff.filter(s => s.j.cls).sort((a, b) => a.j.cls.localeCompare(b.j.cls));
  const table = (head, list, first) => el('table', {}, el('tr', {}, el('th', {}, head), el('th', {}, '姓名')),
    ...list.map(s => el('tr', {}, el('td', {}, first(s.j)), el('td', {}, who(s)))));
  open(
    el('h2', {}, `${b.y} 學年度（第 ${b.no} 屆，${b.ad} 年畢業）`),
    D.public ? null : el('p', {}, link(b.small, '翻閱縮檔 PDF'), link(b.full, '翻閱完整 PDF')),
    D.public ? null : el('p', {}, 'PDF 放在校內雲端硬碟，需有權限的帳號登入才能開啟。'),
    el('p', {}, `師長資料整理狀態：${b.done}`),
    classes.length ? el('h3', {}, '班級導師') : null,
    classes.length ? table('班級', classes, j => j.cls) : null,
    staff.length > classes.length ? el('h3', {}, '其他師長') : null,
    staff.length > classes.length ? table('職務', staff.filter(s => !s.j.cls), role) : null);
}

function booksPage() {
  const find = $('#grad'), only = $('#only');
  function render() {
    const k = +find.value;
    // 三位數以內視為民國畢業年，四位數視為西元
    const ad = !k ? 0 : k < 1000 ? k + 1911 : k;
    const list = D.books.filter(b => (!ad || b.ad === ad) && (!only.checked || b.done !== '未開始' && b.done !== '不適用'))
      .sort((a, b) => b.y - a.y);
    $('#count').textContent = `共 ${list.length} 冊`;
    $('#list').replaceChildren(...list.map(b => el('button', { class: 'card', disabled: b.status === '未發行', onclick: () => showBook(b) },
      picture(b.cover, `${b.y} 學年度封面`, b.status === '未發行' ? '未發行' : `${b.y} 學年度`),
      el('b', {}, `${b.y} 學年度`), el('span', {}, `第 ${b.no} 屆 · ${b.ad} 年畢`))));
  }
  find.oninput = only.onchange = render;
  render();
  const b = D.books.find(x => String(x.y) === new URLSearchParams(location.search).get('y'));
  if (b) showBook(b);
}

if (document.body.dataset.page === 'teachers') teachers();
if (document.body.dataset.page === 'books') booksPage();
