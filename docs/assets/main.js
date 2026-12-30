'use strict';
// All articles and links are static. This file only adds browser interactions.
const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const key = 'tamayuz-10x-news:1';
let saved = new Set(), persistent = true, toastTimer;
function loadSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(ids)) saved = new Set(ids.filter(x=>typeof x==='string'));
  } catch { persistent = false; }
}
function message(text) {
  one('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>{one('#toast').textContent='';},3000);
}
function paintSaved() {
  one('#count').textContent = saved.size || '';
  for (const button of all('[data-save]')) {
    const on = saved.has(button.dataset.save);
    button.dataset.on = String(on);
    button.title = on ? 'إزالة من المحفوظات' : 'حفظ الخبر';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed',String(on));
  }
}
function normalize(s) {
  return s.toLowerCase().replace(/[\u064b-\u065fـ]/g,'').replace(/[أإآ]/g,'ا')
    .replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x));
}
const sections = {all:'كل الأخبار',health:'الصحة',quality:'الجودة والتميّز',innovation:'الابتكار',
  insights:'قراءات 10X',search:'البحث في الأخبار',saved:'المحفوظات'};
const archive = one('#archive');
let section = 'all';
const cards = all('#archive [data-id]').map(el=>{
  const title = el.querySelector('h3').textContent;
  const intro = el.querySelector('p').textContent;
  const question = el.querySelector('.question').textContent;
  return {el,title,intro,question,terms:normalize(el.textContent+' '+el.dataset.query)};
});
function filter() {
  if (!archive) return;
  const terms = normalize(one('#q').value).trim().split(/\s+/);
  let count = 0;
  for (const {el,terms:content} of cards) {
    const match = section==='saved' ? saved.has(el.dataset.id) :
      ['all','search','insights'].includes(section) || el.dataset.topic.split(' ').includes(section);
    el.hidden = !match || !terms.every(term=>content.includes(term));
    if (!el.hidden) count++;
  }
  const emptySaved = section==='saved' && !cards.some(c=>saved.has(c.el.dataset.id));
  one('#qty').textContent = count+' من '+cards.length;
  one('.empty').hidden = count>0;
  one('.empty h2').textContent = emptySaved?'لا توجد أخبار محفوظة':'لا توجد نتائج مطابقة';
  one('.empty p').textContent = emptySaved?'اضغط علامة الحفظ على أي خبر للرجوع إليه من هذا المتصفح.':'جرّب كلمة أخرى أو تصفّح كل الأخبار.';
}
function showSection() {
  if (!archive) return;
  const name = location.hash.slice(1);
  if (name==='main') return;
  section = Object.hasOwn(sections,name) ? name : 'all';
  one('#section-title').textContent = sections[section];
  document.title = sections[section]+' | تميّز 10X نيوز';
  for (const a of all('nav a,header .tools a')) {
    const active = a.hash === '#'+section;
    a.classList.toggle('active',active);
    if (active) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  const analysis = section==='insights';
  one('#archive .grid').classList.toggle('readgrid',analysis);
  for (const {el,title,intro,question} of cards) {
    el.querySelector('h3').textContent = analysis ? question : title;
    el.querySelector('p').textContent = analysis ? title : intro;
    for (const a of el.querySelectorAll('a')) a.hash = analysis ? 'lens' : '';
  }
  one('#q').value = '';
  if (section==='search') one('#q').focus({preventScroll:true});
  filter();
}
async function copySummary() {
  const text = [one('.article h1').textContent,one('.intro').textContent,
    'قراءة تميّز 10X — '+one('#lens h2').textContent,one('.article time').textContent,
    one('.source').href].join('\n\n');
  try { await navigator.clipboard.writeText(text); message('تم نسخ الملخّص ورابط المصدر'); }
  catch { window.prompt('حدّد النص وانسخه',text); }
}
document.addEventListener('click',e=>{
  const button = e.target.closest('[data-save]');
  if (button) {
    const id = button.dataset.save;
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {localStorage.setItem(key,JSON.stringify([...saved]));} catch {persistent=false;}
    paintSaved();
    filter();
    message(!saved.has(id)?'أُزيل الخبر من المحفوظات':persistent?'حُفظ الخبر في المحفوظات':'الحفظ مؤقت في هذه الصفحة');
  }
  if (e.target.closest('[data-copy]')) copySummary();
  if (e.target.closest('[data-print]')) window.print();
  if (archive && e.target.closest('a[href="archive.html#all"]') && location.hash==='#all') showSection();
});
if (archive) {
  one('#q').addEventListener('input',filter);
  window.addEventListener('hashchange',showSection);
}
function refresh() {loadSaved();paintSaved();filter();}
window.addEventListener('pageshow',refresh);
window.addEventListener('storage',e=>{if(e.key===key || !e.key) refresh();});
loadSaved();
paintSaved();
showSection();
