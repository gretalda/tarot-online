import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {cards,spreads} from './build.mjs';import {shuffle,interpret,synthesize,localDay,randomInt,readSpread,restoreDaily,adviceFor} from './engine.mjs';
test('complete, unique and authored deck',()=>{assert.equal(cards.length,78);assert.equal(new Set(cards.map(c=>c.id)).size,78);assert.equal(cards.filter(c=>c.suit==='major').length,22);for(const suit of ['cups','wands','swords','pentacles'])assert.equal(cards.filter(c=>c.suit===suit).length,14);for(const c of cards)for(const key of ['name','upright','reverse','love','work','advice'])assert.ok(c[key]?.length>(key==='name'?1:20), c.id+': '+key);assert.equal(new Set(cards.map(c=>c.upright)).size,78)});
test('shuffle preserves all cards with no repetition across 200 full decks',()=>{let rev=0;const first=new Set();for(let i=0;i<200;i++){const d=shuffle(cards);assert.equal(d.length,78);assert.equal(new Set(d.map(c=>c.id)).size,78);first.add(d[0].id);rev+=d.filter(c=>c.reversed).length;}assert.ok(first.size>20);assert.ok(rev>6000&&rev<10000);assert.equal(cards[0].reversed,undefined)});
test('rejection sampling and bounds',()=>{let n=0;assert.equal(randomInt(3,{getRandomValues:a=>{a[0]=n++===0?4294967295:5;return a}}),2);assert.equal(n,2);assert.throws(()=>randomInt(0))});
test('every spread has matching unique positions and complete interpretation',()=>{assert.equal(spreads.length,13);for(const s of spreads){assert.equal(s.positions.length,s.contexts.length);assert.equal(new Set(s.positions).size,s.positions.length);const d=shuffle(cards).slice(0,s.positions.length);assert.ok(synthesize(d,s).length>20);d.forEach((c,i)=>assert.ok(interpret(c,s.contexts[i]).length>20))}});
test('upright, reversed and context change reading',()=>{const c=cards[0];assert.notEqual(interpret(c),interpret({...c,reversed:true}));assert.notEqual(interpret(c,'love'),interpret(c,'work'));assert.notEqual(synthesize([cards[0]],spreads[0]),synthesize([cards[1]],spreads[0]))});
test('calendar day uses local date',()=>assert.equal(localDay(new Date(2026,10,4,23,59)), '2026-11-04'));
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
test('all local links and assets resolve, sitemap parses and all unique titles',()=>{const pages=walk('dist').filter(p=>p.endsWith('.html'));assert.equal(pages.length,112+JSON.parse(fs.readFileSync('articles.json')).length-5);const titles=[];for(const file of pages){const html=fs.readFileSync(file,'utf8');titles.push(html.match(/<title>(.*?)<\/title>/)[1]);for(const m of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)){const p=m[1].split('#')[0].split('?')[0];assert.ok(fs.existsSync('dist'+p+(p.endsWith('/')?'index.html':'')),`${file}: ${p}`)}assert.ok(html.includes('lang="ru"'));}assert.equal(new Set(titles).size,pages.length);assert.ok(fs.readFileSync('dist/sitemap.xml','utf8').includes('<urlset'))});
test('no third party scripts or analytics without id',()=>{const html=fs.readFileSync('dist/index.html','utf8');assert.ok(!html.includes('src="https://'));assert.ok(html.includes('"metrikaId":null'));assert.ok(html.includes('noindex,follow'))});
import {fixtures,materialize} from './fixtures.mjs';
const forbidden=/расклад движется от темы|соедините символы|ваш доступный шаг|образ эмоциональной связи|\d+\s*%|точно (вернётся|напишет)|гарантированно|через \d+ дня/i;
for(const f of fixtures)test('editorial: '+f.name,()=>{
 const s=spreads.find(s=>s.id===f.spread),selected=materialize(f,cards),r=readSpread(selected,s,f.topic);const text=JSON.stringify(r);
 assert.ok(r.answer.length>20);assert.ok(r.attention.length>15);assert.ok(r.advice.length>15);assert.ok(!forbidden.test(text));
 if(f.verdict)assert.equal(r.verdict,f.verdict);
 if(f.contains)assert.ok(text.includes(f.contains),f.contains);
 if(selected.length>1){assert.equal(r.notes.length,selected.length);selected.forEach((c,i)=>assert.equal(r.notes[i].id,c.id));}
 // Every position and orientation must affect the content, without requiring a polarity flip.
 for(let i=0;i<selected.length;i++){
  const flipped=selected.map((c,j)=>j===i?{...c,reversed:!c.reversed}:c);
  assert.notEqual(JSON.stringify(readSpread(flipped,s,f.topic)),text,'orientation '+i);
  const alt=cards.find(c=>!selected.some(x=>x.id===c.id));const replaced=selected.map((c,j)=>j===i?{...alt,reversed:false}:c);
  assert.notEqual(JSON.stringify(readSpread(replaced,s,f.topic)),text,'position '+i);
 }
});
test('all 78 have distinct text in all six orientation fields and topic advice',()=>{for(const c of cards)for(const k of ['general','love','work','mood','challenge','advice']){assert.ok(c.meanings.upright[k].length>20,c.id+k);assert.ok(c.meanings.reversed[k].length>20,c.id+k);assert.notEqual(c.meanings.upright[k],c.meanings.reversed[k],c.id+k)}});
test('orientation affects every day section for all cards',()=>{const s=spreads[0];for(const c of cards){const a=readSpread([{...c,reversed:false}],s),b=readSpread([{...c,reversed:true}],s);for(const k of ['love','work','mood'])assert.notEqual(a.day[k],b.day[k]);}});
test('same cards in different roles change choice meaning',()=>{const a=fixtures.find(x=>x.name==='Выбор темпа против стабильности'),b=fixtures.find(x=>x.name==='Смена позиций меняет ограничения выбора'),s=spreads.find(s=>s.id==='choice');assert.notEqual(readSpread(materialize(a,cards),s,'work').details[0],readSpread(materialize(b,cards),s,'work').details[0])});
test('topic changes real content, including single-card advice',()=>{for(const f of fixtures.filter(f=>!['feelings','thinking','together','relationship','day'].includes(f.spread))){const s=spreads.find(s=>s.id===f.spread),d=materialize(f,cards);assert.notEqual(JSON.stringify(readSpread(d,s,'love')),JSON.stringify(readSpread(d,s,'work')))}});
test('daily restore accepts only current local date, known id and boolean orientation',()=>{const raw=JSON.stringify({day:'2026-11-05',id:'empress',reversed:true});assert.equal(restoreDaily(raw,cards,'2026-11-05').reversed,true);assert.equal(restoreDaily(raw,cards,'2026-11-06'),null);for(const x of ['garbage','null','{}',JSON.stringify({day:'2026-11-05',id:'unknown',reversed:true}),JSON.stringify({day:'2026-11-05',id:'empress',reversed:'false'})])assert.equal(restoreDaily(x,cards,'2026-11-05'),null)});
test('actual obstacle is retained when a different card gives the advice',()=>{
 const s=spreads.find(s=>s.id==='yes-no'),selected=materialize({cards:['sun','tower','queen-cups']},cards);
 for(const topic of ['general','love','work']){
  const r=readSpread(selected,s,topic),m=selected[1].meanings.upright;
  assert.equal(r.attention,topic==='love'?m.loveChallenge:m.challenge);
  assert.equal(r.notes[2].text,adviceFor(selected[2],topic));
 }
});
test('both orientations have genuinely distinct advice for love and work',()=>{
 const s=spreads.find(s=>s.id==='advice');
 for(const card of cards)for(const reversed of [false,true]){
  const c={...card,reversed},m=c.meanings[reversed?'reversed':'upright'];
  assert.ok(m.loveAdvice.length>20);assert.ok(m.workAdvice.length>20);
  assert.notEqual(m.loveAdvice,m.workAdvice,card.id);
  assert.equal(readSpread([c],s,'love').answer,m.loveAdvice);
  assert.equal(readSpread([c],s,'work').answer,m.workAdvice);
 }
});
test('choice preserves the separate costs of both paths',()=>{
 const s=spreads.find(s=>s.id==='choice'),selected=materialize({cards:['knight-wands','ten-wands','knight-pentacles','four-pentacles','justice']},cards),r=readSpread(selected,s,'work');
 assert.ok(r.details[0].includes(selected[1].meanings.upright.challenge));
 assert.ok(r.details[1].includes(selected[3].meanings.upright.challenge));
 assert.equal(r.advice,selected[4].meanings.upright.workAdvice);
});
test('every spread has a real responsive photo',()=>{
 for(const s of spreads){
  for(const suffix of ['','-480'])assert.ok(fs.statSync(`dist/assets/spreads/${s.id}${suffix}.webp`).size>2000,s.id+suffix);
  const html=fs.readFileSync(`dist/spreads/${s.id}/index.html`,'utf8');
  assert.ok(html.includes(`/assets/spreads/${s.id}.webp`),s.id);
  assert.ok(html.includes('srcset='),s.id);
 }
});
test('new headings, safe text serialization, unchanged routes and no old mechanical copy',()=>{const html=fs.readFileSync('dist/index.html','utf8');assert.ok(html.includes('Бесплатные расклады <em>Таро онлайн'));assert.ok(!html.includes('Ваш вопрос.<br>'));for(const s of spreads){const html=fs.readFileSync(`dist/spreads/${s.id}/index.html`,'utf8');assert.ok(html.includes('Задумайте вопрос'));assert.ok(html.includes('Другие расклады'));assert.ok(html.includes('Сделать новый расклад'));assert.ok(!forbidden.test(html.replace(/<script[\s\S]*?<\/script>/g,''))); assert.ok(html.includes('tabindex="-1"'));}assert.ok(fs.readFileSync('style.css','utf8').includes('prefers-reduced-motion'))});

import {arcana,deal,stableRandom,validDate} from './extra-core.mjs';
test('new tools routes and unique annual cards',()=>{for(const p of ['tools','tarot-2027','choose-three','arcana','relationships','combinations','journal'])assert.ok(fs.existsSync('dist/'+p+'/index.html'));assert.equal(new Set(deal(cards,12,stableRandom('test')).map(c=>c.id)).size,12);assert.deepEqual(deal(cards,3,stableRandom('today')),deal(cards,3,stableRandom('today')));assert.ok(validDate('2024-02-29'));assert.ok(!validDate('2025-02-29'));assert.equal(arcana('1987-07-29',2027,1).personal,21);for(const c of cards)assert.ok(fs.readFileSync('dist/cards/'+c.id+'/index.html','utf8').includes('Финансы: вопрос для размышления'));assert.ok(!fs.readFileSync('dist/sitemap.xml','utf8').includes('/journal/'))});
