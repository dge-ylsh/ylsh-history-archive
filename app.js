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
// 年度列上的身分：導師、行政職稱；都沒有就標專任
const ADMIN = /主任(?!輔導)|組長|校長|秘書/;
const isHomeroom = jobs => jobs.some(j => j.cls || (j.dept + j.title).replace('實習導師', '').includes('導師'));
function yearTag(jobs) {
  const tags = isHomeroom(jobs) ? ['導師'] : [];
  const titles = [...new Set(jobs.map(j => j.title).filter(t => t && !t.startsWith('（') && !t.includes('導師')))];
  const admin = titles.filter(t => ADMIN.test(t));
  tags.push(...admin);
  if (!tags.length) tags.push(titles.find(t => !/教師$|老師$/.test(t)) || (jobs.some(j => j.dept.includes('實習')) ? '實習' : '專任'));
  return tags.join('・');
}

function honorific(jobs) {
  if (jobs.some(j => j.title === '校長')) return '校長';
  if (jobs.some(j => j.cls || /導師|教師|老師/.test(j.dept + j.title))) return '老師';
  return jobs.some(j => j.title.includes('教官')) ? '教官' : '';
}

function showAlbum(p) {
  const ys = years(p);
  const who = [p.name, honorific(p.jobs)].filter(Boolean).join(' ');
  const entries = y => [...((p.classes || {})[y] || [])].sort((a, b) => (a.role === '任課') - (b.role === '任課') || a.cls.localeCompare(b.cls));
  const count = role => ys.flatMap(entries).filter(c => c.role === role).length;
  const portrait = y => p.photos.find(f => f.y === y && f.file);
  const yearsWith = test => ys.filter(y => test(p.jobs.filter(j => j.y === y))).length;
  const frame = (...kids) => el('div', { class: 'frame' }, ...kids);
  const stat = (n, label) => el('div', {}, el('b', {}, String(n)), el('span', {}, label));
  // 上方照片陸續載入會把版面往下推，載入期間持續對準所選年度；使用者自己捲動就停止
  const jump = y => {
    const target = document.getElementById(`y${y}`);
    const again = () => target.scrollIntoView();
    const stop = () => view.removeEventListener('load', again, true);
    view.addEventListener('load', again, true);
    setTimeout(stop, 4000);
    ['wheel', 'touchstart'].forEach(t => addEventListener(t, stop, { once: true, passive: true }));
    again();
  };

  const strip = el('div', { class: 'al-years' }, ...ys.map(y => el('button', { 'data-y': y, class: entries(y).length ? 'has' : '', onclick: () => jump(y) },
    el('b', {}, String(y)), el('small', {}, yearTag(p.jobs.filter(j => j.y === y))))));
  const slide = dir => strip.scrollBy({ left: dir * strip.clientWidth * .7, behavior: 'smooth' });
  const prev = el('button', { class: 'al-arrow', 'aria-label': '較早年度', onclick: () => slide(-1) }, '‹');
  const next = el('button', { class: 'al-arrow', 'aria-label': '較近年度', onclick: () => slide(1) }, '›');
  const arrows = () => {
    prev.disabled = strip.scrollLeft < 2;
    next.disabled = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 2;
  };
  strip.onscroll = arrows;
  const rail = el('nav', { class: 'al-rail', 'aria-label': '學年度' },
    D.share ? null : el('a', { class: 'al-back', href: '#' }, '← 回展廳'), prev, strip, next,
    el('button', { class: 'al-latest', onclick: () => jump(ys.at(-1)) }, '最近年度 »'));
  const share = el('button', { class: 'al-share', onclick: async () => {
    try { await navigator.clipboard.writeText(location.href); share.textContent = '已複製連結'; }
    catch { share.textContent = '請直接複製網址列'; }
  } }, '複製這本紀念冊的連結');

  const rows = ys.map(y => el('section', { class: 'al-year', id: `y${y}`, 'data-y': y },
    el('div', { class: 'al-side' },
      el('h2', {}, String(y), el('small', {}, '學年度')),
      frame(picture(portrait(y)?.file, `${p.name} ${y} 學年度`, '尚無照片')),
      el('div', { class: 'al-label' }, ...p.jobs.filter(j => j.y === y).map(j => el('div', {}, role(j))))),
    el('div', { class: 'al-main' },
      D.staff?.[y] ? el('figure', { class: 'al-staff' },
        frame(classPhoto(D.staff[y], `${y} 學年度全校教職員合照`)),
        el('figcaption', {}, `${y} 學年度全校教職員合照 · 點照片看原圖`))  : null,
      el('button', { class: 'al-roster', onclick: () => {
        const r = roster(y, p.id);
        open(el('h2', {}, `${y} 學年度教職員名錄`), el('p', { class: 'hint' }, `紀念冊列名共 ${r.total} 人`), ...r.nodes);
      } }, `查看 ${y} 學年度教職員名錄`, el('small', {}, `${roster(y).total} 人 ›`)),
      ...(entries(y).length ? entries(y).map(c => el('article', {},
        el('h3', {}, el('span', { class: c.role === '任課' ? 'tag sub' : 'tag' }, c.role), `${c.cls} 班`,
          c.subject ? el('small', {}, c.subject) : null),
        ...c.photos.map((src, i) => el('figure', {},
          frame(classPhoto(src, `${y} 學年度 ${c.cls} 班合照 ${i + 1}`)),
          el('figcaption', {}, `${y} 學年度 ${c.cls} 班 · ${c.role} ${p.name}`)))))
        : [el('p', { class: 'al-empty' }, '本年度沒有可對應的高三班合照')]))));

  const view = el('div', { id: 'album' }, rail,
    el('div', { class: 'al-cover' },
      el('div', { class: 'al-corners' }, frame(picture(latestPhoto(p)?.file, p.name, '尚無照片'))),
      el('p', { class: 'al-kicker' }, '春風化雨 · 感謝有您'),
      el('h1', {}, `${who}的紀念冊`),
      p.subject ? el('p', {}, badge(`${p.subject}科`.replace(/(社會|生活|護理|通識|）)科$/, '$1'), category(p))) : null,
      el('p', { class: 'al-thanks' }, `${ys[0]}–${ys.at(-1)} 學年度，謝謝您與宜中學子同行`),
      el('div', { class: 'al-stats' }, stat(ys.length, '入冊年度'),
        stat(yearsWith(isHomeroom), '擔任導師年度'), stat(yearsWith(jobs => jobs.some(j => ADMIN.test(j.title))), honorific(p.jobs) === '老師' ? '兼任行政年度' : '行政職年度'),
        stat(count('導師'), '高三導師班'), stat(count('任課'), '高三任課班')),
      share),
    ...rows,
    el('div', { class: 'al-blessing' },
      el('p', {}, '一屆又一屆的學子，都曾在您的陪伴下啟程。'),
      el('p', {}, `謝謝您，${who}。祝福您平安喜樂。`)),
    el('p', { class: 'al-foot' }, '資料整理自歷屆畢業紀念冊，持續校對中。合照含學生，僅供校內檢視，請勿轉傳。'));
  document.body.append(view);
  document.body.classList.add('in-album');
  document.title = `${who}的紀念冊｜宜中校史典藏`;
  window.scrollTo(0, 0);
  new ResizeObserver(arrows).observe(strip);

  // 捲動時淡入，並標示目前看到的年度
  const reveal = new IntersectionObserver(list => list.forEach(e => e.isIntersecting && e.target.classList.add('seen')), { threshold: .05 });
  const current = new IntersectionObserver(list => list.forEach(e => {
    if (!e.isIntersecting) return;
    strip.querySelectorAll('button').forEach(b => b.classList.toggle('now', b.dataset.y === e.target.dataset.y));
    const b = rail.querySelector('.now');
    strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 });
  }), { rootMargin: '-40% 0px -55% 0px' });
  rows.forEach(r => { reveal.observe(r); current.observe(r); });
}

let listScroll = 0;
// 網址 #t/人物編號 開啟個人紀念冊，上一頁即回列表
function route() {
  const id = location.hash.startsWith('#t/') && location.hash.slice(3);
  const p = D.people.find(x => x.id === id);
  const was = $('#album');
  if (p && !was) listScroll = scrollY;
  was?.remove();
  document.body.classList.remove('in-album');
  document.title = '歷年師長｜宜中校史典藏';
  $('dialog').close();
  if (p) showAlbum(p);
  else if (was) scrollTo({ top: listScroll, behavior: 'instant' });
}

const showPerson = p => { location.hash = `t/${p.id}`; };

// 處室分類：各年代名稱不同的併成八類；導師、專任、實習不算處室
const OFFICES = ['校長', '教務處', '學務處', '總務處', '輔導室', '圖書館', '人事室', '會計室'];
const OFFICE_OF = { 校長: '校長', 校長室: '校長', 秘書室: '校長', 學生事務處: '學務處', 訓導處: '學務處', 教官室: '學務處', 輔導教官: '學務處', 圖書室: '圖書館', 主計室: '會計室' };
const office = j => j.title === '校長' ? '校長' : OFFICE_OF[j.dept] || (OFFICES.includes(j.dept) ? j.dept : '');

// 科別分類：有科別用科別（多科取第一個），沒有的依身分歸類
const SUBJECTS = ['國文', '英文', '數學', '物理', '化學', '生物', '地球科學', '歷史', '地理', '公民與社會', '體育', '國防通識', '音樂', '美術', '藝術生活', '生活科技', '家政', '資訊', '輔導', '健康護理'];
const HUES = [8, 215, 260, 190, 160, 110, 85, 30, 45, 340, 130, 75, 290, 320, 305, 20, 350, 200, 170, 0];
function category(p) {
  if (p.subject) return p.subject.split('／')[0];
  const h = honorific(p.jobs);
  return h === '校長' ? '校長' : h === '教官' ? '國防通識' : h === '老師' ? '科別未詳' : '行政職員';
}
const catOrder = c => c === '校長' ? -1 : SUBJECTS.includes(c) ? SUBJECTS.indexOf(c) : c === '科別未詳' ? 90 : 91;
const tint = c => SUBJECTS.includes(c) ? `--h:${HUES[SUBJECTS.indexOf(c)]};--s:55%` : '--h:30;--s:14%';
const badge = (text, c) => el('span', { class: 'sub-tag', style: tint(c) }, text);

function teachers() {
  const q = $('#q'), y = $('#year'), dept = $('#dept'), sort = $('#sort');
  const fill = (s, list, label) => list.forEach(v => s.append(el('option', { value: v }, label(v))));
  fill(y, [...new Set(D.people.flatMap(years))].sort((a, b) => b - a), v => `${v} 學年度`);
  fill(dept, OFFICES, v => v);
  let cat = '';
  const first = p => years(p)[0];
  const compare = (a, b) => (sort.value === 'count' ? years(b).length - years(a).length : (sort.value === 'late' ? -1 : 1) * (first(a) - first(b))) ||
    years(b).length - years(a).length || a.name.localeCompare(b.name, 'zh-Hant');
  const card = p => el('button', { class: 'card', onclick: () => showPerson(p) },
    picture(latestPhoto(p)?.file, p.name, '尚無照片'), el('b', {}, p.name),
    p.subject ? badge(p.subject, category(p)) : null,
    el('span', { class: 'when' }, `${first(p)} 學年度起 · ${years(p).length} 冊`));

  function render() {
    const k = q.value.trim();
    const found = D.people.filter(p =>
      p.jobs.some(j => (!y.value || j.y === +y.value) && (!dept.value || office(j) === dept.value)) &&
      (!k || [p.name, p.orig, p.subject, ...p.jobs.map(role)].join(' ').includes(k)));
    const groups = new Map();
    found.forEach(p => { const c = category(p); if (!groups.has(c)) groups.set(c, []); groups.get(c).push(p); });
    if (cat && !groups.has(cat)) cat = '';
    const cats = [...groups.keys()].sort((a, b) => catOrder(a) - catOrder(b));
    const chip = (value, label, n) => el('button', { class: 'chip', style: tint(value), 'aria-pressed': String(cat === value),
      onclick: () => { cat = value; render(); } }, label, el('small', {}, String(n)));
    $('#cats').replaceChildren(chip('', '全部科別', found.length), ...cats.map(c => chip(c, c, groups.get(c).length)));
    $('#count').textContent = `共 ${cat ? groups.get(cat).length : found.length} 位`;
    $('#list').replaceChildren(...cats.filter(c => !cat || c === cat).map(c => el('section', { class: 'hall-group', style: tint(c) },
      el('h2', {}, c, el('small', {}, `${groups.get(c).length} 位`)),
      el('div', { class: 'grid' }, ...groups.get(c).sort(compare).map(card)))));
  }
  q.oninput = y.onchange = dept.onchange = sort.onchange = render;
  const id = new URLSearchParams(location.search).get('id');
  render();
  const p = D.people.find(x => x.id === id);
  if (p) showPerson(p);
  window.onhashchange = route;
  route();
}

// 某學年度的教職員名錄（只列姓名，不放連結）
function roster(y, me) {
  const staff = D.people.flatMap(p => p.jobs.filter(j => j.y === y).map(j => ({ p, j })));
  const groupOf = j => j.cls || j.dept.endsWith('年級導師') || j.dept === '導師' ? '導師'
    : j.dept.startsWith('實習') ? '實習師長' : j.dept.startsWith('專任') ? '專任老師' : office(j) || j.dept || '其他';
  const order = g => g === '導師' ? 100 : g === '專任老師' ? 101 : g === '實習師長' ? 102 : OFFICES.includes(g) ? OFFICES.indexOf(g) : 99;
  const groups = new Map();
  for (const s of staff) {
    const g = groupOf(s.j);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(s);
  }
  const note = (g, j) => g === '導師' ? (j.cls ? `${j.cls} 班` : '')
    : g === '專任老師' ? j.subject : [j.title !== g && j.title, j.subject].filter(Boolean).join('／');
  return {
    total: new Set(staff.map(s => s.p.id)).size,
    nodes: [...groups].sort((a, b) => order(a[0]) - order(b[0])).map(([g, list]) => el('section', { class: 'roster' },
      el('h3', {}, g, el('small', {}, `${new Set(list.map(s => s.p.id)).size} 人`)),
      el('ul', {}, ...list.sort((a, b) => a.j.cls.localeCompare(b.j.cls)).map(({ p, j }) =>
        el('li', { class: p.id === me ? 'me' : '' }, el('b', {}, p.name), el('span', {}, note(g, j))))))),
  };
}

function showBook(b) {
  const r = roster(b.y);
  open(
    el('h2', {}, `${b.y} 學年度（第 ${b.no} 屆，${b.ad} 年畢業）`),
    D.public ? null : el('p', {}, link(b.small, '翻閱縮檔 PDF'), link(b.full, '翻閱完整 PDF')),
    D.public ? null : el('p', {}, 'PDF 放在校內雲端硬碟，需有權限的帳號登入才能開啟。'),
    el('p', {}, `師長資料整理狀態：${b.done}`),
    ...r.nodes);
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
if (D.share) showAlbum(D.people.find(p => p.id === D.share));  // 專屬連結：直接開本人紀念冊
if (document.body.dataset.page === 'books') booksPage();
