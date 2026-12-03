import {arcana,deal,stableRandom,validDate} from './extra-core.mjs?v=4.1.0';
const $=s=>document.querySelector(s);
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const journalKey='tarot-journal-v1';
const months=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const topics=['Что сегодня стоит заметить?','На что направить силы?','Как позаботиться о себе?','Какой разговор стоит обдумать?','Что поможет двигаться дальше?','От чего полезно отступить?','Что поддержит меня сегодня?'];
const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const meanings=c=>c.meanings[c.reversed?'reversed':'upright'];
const pic=c=>'<img class="'+(c.reversed?'reversed':'')+'" src="/assets/cards/'+e(c.id)+'.webp" width="220" height="360" alt="'+e(c.name)+'" loading="lazy">';
function list(){const raw=localStorage.getItem(journalKey);const a=raw?JSON.parse(raw):[];if(!Array.isArray(a))throw Error('Некорректный дневник');return a}
function write(a){localStorage.setItem(journalKey,JSON.stringify(a))}
function exportFile(name,text,type='text/plain'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function resultCard(c,label,topic='general',advice=true){const m=meanings(c);return '<article class="extra-result">'+pic(c)+'<div><small>'+e(label)+' · '+(c.reversed?'Перевёрнутая':'Прямая')+'</small><h3>'+e(c.name)+'</h3><p>'+e(m[topic])+'</p>'+(advice?'<p><strong>Вопрос к себе / шаг:</strong> '+e(topic==='love'?m.loveAdvice:topic==='work'?m.workAdvice:m.advice)+'</p>':'')+'<a href="/cards/'+e(c.id)+'/">Все значения карты →</a></div></article>'}
export function attachJournalSave(target,cards,title,summary){
 if(!target||!cards.length)return;
 const box=document.createElement('section');box.className='extra-actions';
 const note=document.createElement('textarea');note.placeholder='Личная заметка (необязательно)';note.setAttribute('aria-label','Личная заметка');note.maxLength=4000;
 const save=document.createElement('button');save.type='button';save.className='primary';save.textContent='Сохранить в дневник';
 const status=document.createElement('p');status.setAttribute('role','status');
 const link=document.createElement('a');link.href='/journal/';link.textContent='Открыть дневник →';
 const download=document.createElement('button');download.type='button';download.className='plain-button';download.textContent='Скачать текст';
 const snapshot={date:today(),title:String(title),summary:String(summary),cards:cards.map(c=>({id:c.id,name:c.name,reversed:!!c.reversed}))};
 let savedId=null;
 save.onclick=()=>{try{const a=list();if(savedId){const item=a.find(x=>x.id===savedId);if(item)item.note=note.value;else savedId=null}if(!savedId){savedId=id();a.unshift({...snapshot,id:savedId,note:note.value})}if(a.length>500)throw Error('Достигнут предел 500 записей. Скачайте архив и освободите место.');write(a);status.textContent='Сохранено в этом браузере.'}catch(err){status.textContent='Не удалось сохранить: '+err.message;savedId=null}};
 download.onclick=()=>exportFile('tarot-'+snapshot.date+'.txt',snapshot.title+'\n'+snapshot.date+'\n\n'+snapshot.summary+'\n\n'+snapshot.cards.map(c=>c.name+(c.reversed?' (перевёрнутая)':'')).join(', ')+'\n\nЗаметка: '+note.value);
 box.append(note,save,download,link,status);target.append(box)
}
export function initExtras(data){
 const mode=data.extraMode;if(!mode)return;
 const root=$('#extra-root'),cards=data.cards||[];if(!root)return;
 function results(title,drawn,labels,topic='general'){
  const output=$('#extra-output');output.innerHTML='<h2>'+e(title)+'</h2>'+drawn.map((c,i)=>resultCard(c,labels[i],topic)).join('');
  const summary=drawn.map((c,i)=>labels[i]+': '+c.name+' ('+(c.reversed?'перевёрнутая':'прямая')+'). '+meanings(c)[topic]+'\nСовет: '+(topic==='love'?meanings(c).loveAdvice:meanings(c).advice)).join('\n\n');
  attachJournalSave(output,drawn,title,summary);output.scrollIntoView({block:'nearest'});
 }
 if(mode==='daily'){
  const day=today(),question=topics[Math.floor(stableRandom(day+'question')()*topics.length)],drawn=deal(cards,3,stableRandom(day+'daily-three'));
  root.innerHTML='<h2>'+e(question)+'</h2><p>Выберите одну из трёх рубашек. Сегодняшний набор не меняется.</p><div class="extra-picks">'+drawn.map((_,i)=>'<button data-choice="'+i+'" aria-label="Открыть карту '+(i+1)+'"><img src="/assets/cards/back.svg" alt="" width="220" height="360"><span>Карта '+(i+1)+'</span></button>').join('')+'</div><div id="extra-output" aria-live="polite"></div>';
  const buttons=[...root.querySelectorAll('[data-choice]')];function reveal(i){buttons.forEach((b,j)=>{b.disabled=true;if(j===i)b.innerHTML=pic(drawn[i])+'<span>'+e(drawn[i].name)+'</span>'});results(question,[drawn[i]],['Ваш выбор']);try{localStorage.setItem('tarot-three-day',JSON.stringify({day,i}))}catch{}}
  buttons.forEach((b,i)=>b.onclick=()=>reveal(i));try{const v=JSON.parse(localStorage.getItem('tarot-three-day'));if(v?.day===day&&Number.isInteger(v.i)&&v.i>=0&&v.i<3)reveal(v.i)}catch{}
 }
 if(mode==='year'){
  root.innerHTML='<p>12 разных карт, по одной на каждый месяц. Это символические темы для размышления, а не календарь гарантированных событий.</p><button class="primary" id="year-start">Открыть 12 карт</button><div id="extra-output" aria-live="polite"></div>';
  $('#year-start').onclick=()=>results('Мой 2027 год',deal(cards,12,rand),months);
 }
 if(mode==='relationship'){
  const opts={ex:['Бывшие отношения',['Что важно признать о прошлом','Какая граница нужна сейчас','На что направить внимание дальше']],new:['Новое знакомство',['Готовность к знакомству','Что помогает открыться','Какой шаг сделать без спешки']],pair:['Будущее пары',['Что сейчас поддерживает связь','Что нуждается в обсуждении','Какой следующий шаг возможен']]};
  root.innerHTML='<label for="rel-topic">Выберите тему</label><select id="rel-topic">'+Object.entries(opts).map(([k,v])=>'<option value="'+k+'">'+v[0]+'</option>').join('')+'</select><button class="primary" id="rel-start">Открыть три карты</button><div id="extra-output" aria-live="polite"></div>';
  $('#rel-start').onclick=()=>{const v=opts[$('#rel-topic').value];results(v[0],deal(cards,3,rand),v[1],'love')};
 }
 if(mode==='arcana'){
  const now=new Date();
  root.innerHTML='<form id="arc-form" class="extra-form"><label>Дата рождения<input type="date" id="birth" min="1900-01-01" max="'+today()+'" required></label><label>Год прогноза<input type="number" id="arc-year" min="1900" max="9999" value="2027" required></label><label>Месяц<select id="arc-month">'+months.map((m,i)=>'<option value="'+(i+1)+'" '+(i===now.getMonth()?'selected':'')+'>'+m+'</option>').join('')+'</select></label><label>Дата рождения партнёра (необязательно)<input type="date" id="other" min="1900-01-01" max="'+today()+'"></label><button class="primary">Рассчитать арканы</button></form><p id="arc-error" role="status"></p><div id="extra-output"></div>';
  $('#arc-form').onsubmit=ev=>{ev.preventDefault();try{const v=$('#birth').value,o=$('#other').value;if(v>today()||o>today())throw Error('Дата рождения не может быть в будущем');const r=arcana(v,Number($('#arc-year').value),Number($('#arc-month').value),o);const entries=[['Аркан личности',r.personal],['Аркан года',r.annual],['Аркан месяца',r.monthly],['Аркан совместимости',r.compatibility]].filter(x=>x[1]!==null);$('#arc-error').textContent='';$('#extra-output').innerHTML=entries.map(([label,n])=>resultCard(cards[n===22?0:n],label+' · '+n)).join('')}catch(err){$('#arc-error').textContent=err.message}}
 }
 if(mode==='combine'){
  const options=cards.map(c=>'<option value="'+e(c.id)+'">'+e(c.name)+'</option>').join('');
  root.innerHTML='<form id="pair-form" class="extra-form"><label>Первая карта<select id="pair-a">'+options+'</select></label><label><input id="pair-ar" type="checkbox"> Перевёрнутая</label><label>Вторая карта<select id="pair-b">'+options+'</select></label><label><input id="pair-br" type="checkbox"> Перевёрнутая</label><label>Тема<select id="pair-topic"><option value="general">Общая</option><option value="love">Отношения</option><option value="work">Работа</option></select></label><button class="primary">Разобрать сочетание</button></form><p id="pair-error" role="status"></p><div id="extra-output"></div>';
  $('#pair-b').selectedIndex=1;for(const k of ['a','b']){const v=new URLSearchParams(location.search).get(k);if(cards.some(c=>c.id===v))$('#pair-'+k).value=v}
  $('#pair-form').onsubmit=ev=>{ev.preventDefault();const a=$('#pair-a').value,b=$('#pair-b').value;if(a===b){$('#pair-error').textContent='Выберите две разные карты.';return}$('#pair-error').textContent='';const drawn=[{...cards.find(c=>c.id===a),reversed:$('#pair-ar').checked},{...cards.find(c=>c.id===b),reversed:$('#pair-br').checked}],topic=$('#pair-topic').value;results('Две карты: смысл и взаимодействие',drawn,['Исходная тема','Что её дополняет или осложняет'],topic);const p=document.createElement('p');p.className='notice';p.textContent='Сопоставьте темы «'+drawn[0].theme+'» и «'+drawn[1].theme+'». Усиливает ли вторая карта первую, предлагает иной подход или показывает ограничение? Отметьте конкретный факт из вашей ситуации, который подтверждает или опровергает эту связь.';$('#extra-output').prepend(p)};
 }
 if(mode==='journal'){
  root.innerHTML='<p>Записи хранятся только в этом браузере. Не вводите конфиденциальные данные. Скачивайте архив, чтобы сохранить копию.</p><button id="journal-export" class="primary">Скачать архив JSON</button><label class="extra-import">Восстановить из JSON <input type="file" id="journal-import" accept=".json,application/json"></label><label>Поиск<input type="search" id="journal-search" placeholder="Название, дата или заметка"></label><p id="journal-status" role="status"></p><div id="journal-list"></div>';
  const status=$('#journal-status');
  function render(){let a;try{a=list()}catch(err){status.textContent=err.message;return}const q=$('#journal-search').value.toLowerCase();const holder=$('#journal-list');holder.innerHTML='';for(const item of a.filter(x=>(x.title+' '+x.date+' '+x.note).toLowerCase().includes(q))){const article=document.createElement('article');article.className='reading-section';article.innerHTML='<small>'+e(item.date)+'</small><h3>'+e(item.title)+'</h3><p>'+e(item.cards.map(c=>c.name+(c.reversed?' (перев.)':'')).join(', '))+'</p><details><summary>Толкование</summary><p class="extra-pre">'+e(item.summary)+'</p></details>';const t=document.createElement('textarea');t.value=item.note||'';t.maxLength=4000;t.setAttribute('aria-label','Заметка');const save=document.createElement('button');save.textContent='Сохранить заметку';save.onclick=()=>{try{const all=list();const target=all.find(x=>x.id===item.id);if(!target)throw Error('Запись не найдена');target.note=t.value;write(all);status.textContent='Заметка сохранена.'}catch(err){status.textContent=err.message}};const del=document.createElement('button');del.textContent='Удалить';del.onclick=()=>{if(confirm('Удалить эту запись?'))try{write(list().filter(x=>x.id!==item.id));render()}catch(err){status.textContent=err.message}};article.append(t,save,del);holder.append(article)}if(!holder.children.length)holder.textContent='Нет записей по запросу.'}
  $('#journal-search').oninput=render;$('#journal-export').onclick=()=>{try{exportFile('tarot-journal.json',JSON.stringify(list(),null,2),'application/json')}catch(err){status.textContent=err.message}};
  $('#journal-import').onchange=async ev=>{try{const f=ev.target.files[0];if(!f)return;if(f.size>10000000)throw Error('Файл слишком большой');const a=JSON.parse(await f.text());if(!Array.isArray(a)||a.length>500||!a.every(x=>x&&typeof x.id==='string'&&typeof x.date==='string'&&typeof x.title==='string'&&typeof x.summary==='string'&&typeof x.note==='string'&&Array.isArray(x.cards)&&x.cards.length<=78&&x.cards.every(c=>c&&typeof c.id==='string'&&typeof c.name==='string'&&typeof c.reversed==='boolean')))throw Error('Неверный формат архива');if(!confirm('Заменить текущий дневник импортированным архивом?'))return;write(a);render();status.textContent='Архив восстановлен.'}catch(err){status.textContent=err.message}finally{ev.target.value=''}};
  render();
 }
}
