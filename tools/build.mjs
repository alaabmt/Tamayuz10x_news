// Regenerate static pages with Node.js. The resulting site has no server runtime.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { icon } from './icons.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = name => fs.readFileSync(name, 'utf8');
const template = read('templates/page.html');
const items = JSON.parse(read('content/news.json'));
const edition = JSON.parse(read('content/edition.json'));
const resources = {
  fmea: 'مركز هندسة الوقاية (FMEA)', research: 'الأبحاث والمنشورات',
  articles: 'بوابة المعرفة التطبيقية', 'ai-center': 'مركز الذكاء الاصطناعي'
};
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const months = 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ');
function date(iso) {
  if (!/^\d{4}-\d\d-\d\d$/.test(iso) || new Date(iso).toISOString().slice(0,10) !== iso)
    throw Error('Invalid date: ' + iso);
  const [y,m,d] = iso.split('-').map(Number);
  return `${d} ${months[m-1]} ${y}`;
}
const byID = new Map();
date(edition.date);
for (const d of items) {
  for (const key of ['id','date','title','category','question','analysis','action','indicator','source','url','image','alt','resource']) {
    if (typeof d[key] !== 'string' || !d[key].trim()) throw Error('Missing '+key+' in '+d.id);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.id) || byID.has(d.id)) throw Error('Invalid or repeated ID: '+d.id);
  date(d.date);
  if (edition.date < d.date) throw Error('Story dated after issue: '+d.id);
  if (!Array.isArray(d.body) || !d.body.length || d.body.some(p=>typeof p !=='string'||!p.trim())) throw Error('Invalid body: '+d.id);
  if (!Array.isArray(d.topics) || !d.topics.length || d.topics.some(t=>!['quality','health','innovation'].includes(t)))
    throw Error('Invalid topic: '+d.id);
  if (!Object.hasOwn(resources,d.resource) || new URL(d.url).protocol !== 'https:') throw Error('Invalid source or resource: '+d.id);
  if (!/^[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g)$/.test(d.image) || !fs.existsSync('docs/assets/images/'+d.image))
    throw Error('Missing image for '+d.id);
  byID.set(d.id,d);
}
const featured = byID.get(edition.lead);
const insights = edition.insights.map(id=>byID.get(id));
if (!featured || insights.some(x=>!x) || new Set(insights).size!==insights.length) throw Error('Check edition references');
const sorted = [...items].sort((a,b)=>b.date.localeCompare(a.date));
const dot = '<i class="sep"></i>';
const when = d => `<time datetime="${d.date}">${date(d.date)}</time>`;
const meta = d => `<div class="stamp"><span class="cat">${esc(d.category)}</span>${dot}${when(d)}</div>`;
const save = d => `<button class="icon" data-save="${d.id}" aria-label="حفظ الخبر" aria-pressed="false">${icon('save')}</button>`;
const photo = (d,base='',lazy=true,cls='') =>
  `<img class="${cls}" src="${base}assets/images/${d.image}" alt="${esc(d.alt)}، صورة توضيحية" ${lazy?'loading="lazy"':'fetchpriority="high"'}>`;
const titleBar = (title,section) =>
  `<div class="blockhead between"><h2>${title}</h2><span class="rule"></span>
   ${section?`<a class="all" href="archive.html#${section}">عرض الكل</a>`:''}</div>`;
function card(d,base='',analysis=false,filter=false) {
  const path = base+'stories/'+d.id+'.html';
  const link = path + (analysis?'#lens':'');
  const terms = [d.source,d.question,d.analysis,d.action,d.indicator,...d.body].join(' ');
  return `<article class="card" data-id="${d.id}" data-topic="${d.topics.join(' ')}"
     ${filter?`data-query="${esc(terms)}"`:''}>
    <div class="cover"><a href="${link}" tabindex="-1" aria-hidden="true">${photo(d,base)}</a>${save(d)}</div>
    <a href="${link}" class="story-link">${meta(d)}
    <h3>${esc(analysis?d.question:d.title)}</h3><p>${esc(analysis?d.title:d.body[0])}</p>
    ${filter?`<span hidden class="question">${esc(d.question)}</span>`:''}</a></article>`;
}
function home(d) {
  const latest = sorted.filter(s=>s!==d).slice(0,4);
  return `<div class="hero">
  <article class="feature"><a href="stories/${d.id}.html">${photo(d,'',false)}
  <div><div class="cat">${esc(d.category)}</div><h1>${esc(d.title)}</h1>
  <div class="stamp">${icon('cal')}${when(d)}${dot}${icon('time')}دقيقة للقراءة</div>
  </div></a>${save(d)}</article>
  <section class="latest">${titleBar('آخر الأخبار','all')}
  ${latest.map(s=>`<a class="row" href="stories/${s.id}.html">${photo(s)}
    <div>${meta(s)}<h3>${esc(s.title)}</h3></div></a>`).join('\n')}</section></div>
  <section class="section">${titleBar('قراءات <bdi>10X</bdi>','insights')}
  <div class="grid readgrid">${insights.map(s=>card(s,'',true)).join('\n')}</div></section>
  <section class="newsroom"><div><h2>من الخبر إلى قرار</h2>
  <p>نعود إلى المصدر ونفصل الوقائع عن قراءة تميّز، ثم نقترح خطوة ومؤشراً للمتابعة.</p></div>
  <a class="btn" href="method.html">كيف نختار الأخبار؟</a></section>`;
}
const archive = `<section id="archive">
  <div class="blockhead between"><h1 id="section-title">كل الأخبار</h1><span class="rule"></span>
  <span id="qty" class="counter" role="status"></span></div>
  <div class="search">${icon('search')}<input id="q" type="search" placeholder="ابحث باسم جهة أو موضوع أو كلمة في الخبر" aria-label="ابحث في القسم" autocomplete="off"></div>
  <div class="empty" hidden><h2></h2><p></p><a class="btn" href="archive.html#all">تصفّح الأخبار</a></div>
  <div class="grid">${sorted.map(d=>card(d,'',false,true)).join('\n')}</div></section>`;
function story(d) {
  const rank = x=>x.topics.filter(t=>d.topics.includes(t)).length;
  const others = sorted.filter(x=>x!==d).sort((a,b)=>rank(b)-rank(a)).slice(0,3);
  return `<article class="article">
    <div class="crumb"><a href="../index.html">الرئيسية</a> / <a href="../archive.html#all">كل الأخبار</a></div>
    <div class="cat">${esc(d.category)}</div><h1>${esc(d.title)}</h1>
    <div class="between"><div class="stamp">تحرير تميّز <bdi>10X</bdi>${dot}${when(d)}</div>
    <div class="tools">${save(d)}</div></div>
    <figure>${photo(d,'../',false,'heroimg')}<figcaption>صورة توضيحية مولّدة بالذكاء الاصطناعي</figcaption></figure>
    ${d.body.map((p,i)=>`<p${i?'':' class="intro"'}>${esc(p)}</p>`).join('\n')}
    <a class="source" rel="noopener" target="_blank" href="${esc(d.url)}">${icon('source')}اقرأ المصدر في ${esc(d.source)}</a>
    <section id="lens" class="lens"><span class="cat">قراءة تميّز <bdi>10X</bdi></span>
    <h2>${esc(d.question)}</h2><p>${esc(d.analysis)}</p>
    <h3>خطوة لفريق العمل</h3><p>${esc(d.action)}</p>
    <h3>مؤشر مقترح للمتابعة</h3><p>${esc(d.indicator)}</p></section>
    <a class="taglink" rel="noopener" target="_blank" href="https://tamayuz10x.com/${d.resource}.html">${resources[d.resource]}</a>
    <div class="btns"><button class="ctrl" data-copy>${icon("copy")}نسخ الملخّص والمصدر</button>
      <button class="listlink" data-print>طباعة</button><a href="../archive.html#all" class="listlink">كل الأخبار</a></div>
    </article><section class="readmore">${titleBar('اقرأ أيضاً')}
    <div class="grid">${others.map(x=>card(x,'../')).join('\n')}</div></section>`;
}
const sources = [...new Set(sorted.map(d=>d.source))].map(src=>`<li><strong>${esc(src)}</strong><br>
  ${sorted.filter(d=>d.source===src).map(d=>`<a class="source" target="_blank" rel="noopener" href="${esc(d.url)}">${esc(d.title)}</a>`).join('<br>')}</li>`).join('\n');
const method = `<article class="guide"><div class="crumb"><a href="index.html">الرئيسية</a> / منهج التحرير</div>
  <h1>كيف نختار الأخبار؟</h1><p>نختار أخباراً تساعد قادة الصحة والجودة على فهم قرار غيّر طريقة تقديم خدمة. وبعد كل خبر نسأل ما الذي يمكن لفريق آخر أن يجرّبه ويقيسه.</p>
  <div class="lens"><h2>مصادر العدد التجريبي</h2>
  <p>اخترنا الأخبار يدوياً وربطنا كل خبر بالمادة التي استند إليها. جميع الصور توضيحية. تُحفظ اختياراتك في متصفحك على الجهاز الذي تستخدمه.</p></div>
  <h2>من أين يأتي الخبر؟</h2><p>نبدأ بالجهة المعلنة أو الوكالة التي نقلت تصريحها. نراجع التاريخ ووحدة كل رقم، وعند تكرار التغطية ندمجها في مادة واحدة.</p>
  <ul>${sources}</ul>
  <h2>أين ينتهي الخبر وتبدأ قراءتنا؟</h2><p>ترد الأرقام المعلنة فوق رابط المصدر. تبدأ قراءتنا في مساحة «قراءة تميّز 10X». الأسئلة والمقاييس الواردة فيها اقتراحاتنا للتجربة.</p>
  <h2>كيف يُراجع الخبر قبل النشر؟</h2><p>يراجع المحرر الأرقام ويُميّز الهدف من النتيجة المحققة. تُحال الادعاءات السريرية إلى مختص وتُراجع حقوق الصور. نسجّل التصحيحات الجوهرية مع التاريخ، ونوضح للقارئ أي رعاية تجارية.</p>
  <a class="btn" href="archive.html#all">تصفّح جميع الأخبار</a></article>`;
const signature = '<!-- Generated by tools/build.mjs -->';
function write(path, title, content, description='أخبار الصحة والجودة والابتكار وقراءات تميّز 10X') {
  const values = {title:esc(title)+' | تميّز 10X نيوز',description:esc(description),
    base:path.startsWith('stories/')?'../':'',date:date(edition.date),content};
  let html = template.replace(/ data-icon="(\w+)">/g,(_,name)=>'>'+icon(name))
    .replace(/\{\{(\w+)\}\}/g,(_,key)=>values[key]);
  if (path==='index.html') html=html.replace('<a href="index.html">الرئيسية','<a class="active" aria-current="page" href="index.html">الرئيسية');
  fs.writeFileSync('docs/'+path,html+signature+'\n');
}
fs.mkdirSync('docs/stories',{recursive:true});
write('index.html','الرئيسية',home(featured));
write('archive.html','أرشيف الأخبار',archive);
write('method.html','منهج التحرير',method);
for (const d of items) write('stories/'+d.id+'.html',d.title,story(d),d.body[0]);
// Retire only pages previously generated by this tool.
for (const file of fs.readdirSync('docs/stories')) {
  if (!file.endsWith('.html') || byID.has(file.slice(0,-5))) continue;
  const path='docs/stories/'+file;
  if (read(path).trimEnd().endsWith(signature)) fs.unlinkSync(path);
}
console.log('Generated '+items.length+' stories and 3 index pages.');
