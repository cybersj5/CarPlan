const $=s=>document.querySelector(s), dialog=$('dialog'), key='carplan.v1'
const oil='Замена масла и фильтра', cats=['ТО','Топливо','Ремонт','Прочее']
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const today=()=>iso(new Date()), date=s=>new Date(s+'T12:00:00')
function shift(s,n){
 const d=date(s), day=d.getDate()
 d.setMonth(d.getMonth()+n,1)
 d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))
 return iso(d)
}
const fmt=(s,opt={day:'numeric',month:'long',year:'numeric'})=>date(s).toLocaleDateString('ru',opt)
const month=s=>fmt(s,{month:'long',year:'numeric'}).replace(' г.','')
const num=n=>n.toLocaleString('ru'), rub=n=>num(n/100)+' ₽', km=n=>num(n)+' км'
const escapeText=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+icons[k].map(([tag,a])=>'<'+tag+' '+Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
const badge=i=>'<i class="c'+i+'">'+icon(['Droplet','Fuel','Wrench','ReceiptText'][i])+'</i>'
const seed=()=>({model:'Kia Rio',year:2018,start:85000,rows:[
 {id:'gas',day:today(),odo:85000,cat:1,name:'Заправка',cost:350000},
 {id:'oil',day:shift(today(),-6),odo:76500,cat:0,name:oil,cost:550000,isOil:true}
]})
let db, page=0, cursor, timer
try{db=JSON.parse(localStorage.getItem(key))}catch{}
function save(next){
 try{localStorage.setItem(key,JSON.stringify(next))}
 catch{$('header').insertAdjacentHTML('afterend','<small>Хранилище недоступно. Изменения останутся до перезагрузки.</small>')}
 db=next
}
if(!db)save(seed())
function notify(s){
 clearTimeout(timer)
 $('#toast').textContent=s
 timer=setTimeout(()=>$('#toast').textContent='',2400)
}
const odo=()=>db.rows.reduce((n,r)=>Math.max(n,r.odo),db.start)
const sum=rows=>rows.reduce((n,r)=>n+r.cost,0)
const add='<button class="primary" data-act="add">'+icon('Plus')+'Добавить запись</button>'
const btn=(a,k,title)=>'<button data-act="'+a+'" aria-label="'+title+'">'+icon(k)+'</button>'
function list(rows,preview=false){
 return rows.length?'<section class="history">'+rows.map(r=>`<article>${badge(r.cat)}<div><b>${escapeText(r.name)}</b><small>${fmt(r.day)} · ${km(r.odo)}${page===2?' · '+cats[r.cat]:''}</small></div><b>${rub(r.cost)}</b>${preview?'':btn('delete:'+r.id,'Trash2','Удалить')}</article>`).join('')+'</section>':'<section class="empty">Записей пока нет</section>'
}
function calendar(due){
 const first=cursor.slice(0,8)+'01', offset=(date(first).getDay()+6)%7
 const count=date(shift(first,1)+'').getTime()-date(first).getTime()
 return `<section class="calendar"><div class="line">${btn('prev','ChevronLeft','Предыдущий месяц')}<b>${month(first)}</b>${btn('next','ChevronRight','Следующий месяц')}</div><div class="grid">${'Пн Вт Ср Чт Пт Сб Вс'.split(' ').map(d=>'<small>'+d+'</small>').join('')}${'<span></span>'.repeat(offset)}${Array.from({length:Math.round(count/86400000)},(_,i)=>{
 const s=first.slice(0,8)+String(i+1).padStart(2,'0')
 return '<span class="'+(s===due?'marked':s===today()?'today':'')+'">'+(i+1)+'</span>'
 }).join('')}</div></section>`
}
function render(){
 const rows=db.rows, jobs=rows.filter(r=>[0,2].includes(r.cat)), last=rows.find(r=>r.isOil)
 const due=last&&shift(last.day,12), target=last?.odo+10000,left=target-odo()
 const status=!last?'Добавьте первую замену масла':left<=0||today()>=due?'Пора на ТО':km(left)
 const current=rows.filter(r=>r.day.slice(0,7)===today().slice(0,7)), total=sum(current)
 $('#actions').innerHTML=page?'':'<button data-act="reset">'+icon('RotateCcw')+'Начать заново</button>'
 $('nav div').innerHTML=['Гараж','Книжка','Финансы','План ТО'].map((n,i)=>`<button data-act="${i}" ${i===page?'aria-current="page"':''}>${icon(['CarFront','BookOpen','Wallet','CalendarDays'][i])}${n}</button>`).join('')
 const line=(n,a,t)=>`<div class="line"><h2>${n}</h2><button data-act="${a}">${t}${icon('ChevronRight')}</button></div>`
 let html=''
 const amounts=cats.map((_,i)=>sum(current.filter(r=>r.cat===i)))
 const expenseSummary=amounts.map((n,i)=>n?cats[i]+' '+rub(n):'').filter(Boolean).join(', ')
 const remaining=last?Math.max(0,left):0
 const meter=last&&status!=='Пора на ТО'?`<div class="track" aria-hidden="true"><div style="width:${remaining/100}%"></div></div>`:''
 if(!page)html=`<section class="car"><div class="hero"><h1>${db.model}</h1><p>${db.year} год</p><b>${icon('Gauge')}${km(odo())}</b></div>
 <div class="metrics">
 <button data-act="2"><span>Расходы за месяц${icon('ChevronRight')}</span><strong>${rub(total)}</strong>
 <small>${expenseSummary||'Нет расходов'}</small></button>
 <button data-act="3"><span>До замены масла${icon('ChevronRight')}</span><strong class="${!last?'hint':''}">${status}</strong>
 ${last?'<small>До '+fmt(due)+'</small>'+meter:''}</button></div></section>
 ${add}${line('Последняя работа',1,'Все работы')}${list(jobs.slice(0,1),true)}`
 if(page===1)html='<h1>Сервисная книжка</h1>'+add+list(jobs)
 if(page===2)html=`<h1>Финансы</h1><section class="pad"><small>Расходы за месяц, ${month(today())}</small><strong>${rub(total)}</strong>${cats.map((c,i)=>{
 const n=amounts[i]
 return `<div class="bar c${i}"><div class="line">${c}<b>${rub(n)}</b></div><div><div style="width:${total?n/total*100:0}%"></div></div></div>`
 }).join('')}</section><h2>Все расходы</h2>${list(rows)}`
 if(page===3){
 cursor??=due||today()
 html='<h1>План ТО</h1>'+(last?`<section class="pad">${line('Замена масла','due',fmt(due))}<strong>${status===km(left)?'Осталось '+status:status}</strong>${meter}<div class="line distance"><small>Сейчас ${km(odo())}</small><small>ТО на ${km(target)}</small></div><p>Замените масло через 10 000 км или 12 месяцев после прошлой замены, в зависимости от того, что наступит раньше.</p></section>${calendar(due)}`:'<section class="pad">'+status+'</section>'+add)
 }
 $('main').innerHTML=html
}
function go(n){page=n;cursor=null;render();window.scrollTo(0,0)}
function modal(title,body,action,submit){
 dialog.innerHTML=`<form novalidate><div class="line"><h2 id="title">${title}</h2>${btn('cancel','X','Закрыть').replace('<button','<button type="button"')}</div>${body}<footer><button type="button" data-act="cancel">Отмена</button><button class="primary">${action}</button></footer></form>`
 dialog.setAttribute('aria-labelledby','title')
 $('form').onsubmit=e=>{e.preventDefault();if(dialog.open)submit(e.target.elements)}
 dialog.showModal()
}
function editor(){
 const field=(title,key,html)=>`<label>${title}${html}<small id="e${key}" role="alert"></small></label>`
 const min=db.rows[0]?.day||'0001-01-01'
 modal('Добавить запись',
 field('Дата','day',`<input name="day" type="date" min="${min}" max="${today()}" value="${today()}">`)+
 field('Пробег, км','odo',`<input name="odo" inputmode="numeric" value="${odo()}">`)+
 field('Категория','cat','<select name="cat">'+cats.map((c,i)=>'<option value="'+i+'">'+c+'</option>').join('')+'</select>')+
 field('Вид работы','kind','<select name="kind"><option>'+oil+'</option><option>Другая работа</option></select>')+
 field('Название','job','<input name="job" maxlength="100">')+
 field('Сумма, ₽','cost','<input name="cost" inputmode="decimal" placeholder="0,00">'),'Сохранить',f=>{
 const day=f.day.value,odoText=f.odo.value.trim(),money=f.cost.value.trim().replace(',','.')
 const cat=+f.cat.value,isOil=!cat&&!f.kind.selectedIndex,name=isOil?oil:f.job.value.trim()
 const cost=Math.round(Number(money)*100)
 let valid=true
 function check(k,ok,msg){
 $('#e'+k).textContent=ok?'':msg
 f[k].setAttribute('aria-invalid',!ok)
 if(!ok&&valid)f[k].focus()
 valid=valid&&ok
 }
 check('day',day.length===10&&day>=min&&day<=today(),min===today()?'Укажите сегодняшнюю дату':'Укажите дату от '+fmt(min)+' до сегодня')
 check('odo',/^\d+$/.test(odoText)&&Number.isSafeInteger(+odoText)&&+odoText>=odo(),'Введите целое число от '+num(odo()))
 check('job',!!name,'Укажите название')
 check('cost',/^\d+(\.\d{1,2})?$/.test(money)&&cost>0&&Number.isSafeInteger(cost),'Укажите сумму больше нуля, до двух знаков после запятой')
 if(!valid)return
 save({...db,rows:[{id:(crypto.randomUUID?.() || Date.now().toString(36)),day,odo:+odoText,cat,name,cost,isOil},...db.rows]})
 dialog.close();go(0);notify('Запись добавлена')
 })
 const f=$('form').elements
 f.cat.onchange=f.kind.onchange=()=>{
 f.kind.parentElement.hidden=!!+f.cat.value
 f.job.parentElement.hidden=!+f.cat.value&&!f.kind.selectedIndex
 }
 f.cat.onchange()
}
document.addEventListener('click',e=>{
 const a=e.target.closest('button')?.dataset.act
 if(!a)return
 if(/^\d$/.test(a))go(+a)
 if(a==='cancel')dialog.close()
 if(a==='add')editor()
 if(['prev','next','due'].includes(a)){
 cursor=a==='due'?null:shift(cursor,a==='prev'?-1:1);render()
 }
 if(a==='reset'||a.startsWith('delete:')){
 const row=db.rows.find(r=>r.id===a.slice(7))
 modal(row?'Удалить запись?':'Начать заново?',row?'<p>'+escapeText(row.name)+' · '+rub(row.cost)+'</p>':'<p>Все изменения в этом браузере будут удалены. Восстановится пример на сегодня.</p>',row?'Удалить':'Начать заново',()=>{
 save(row?{...db,rows:db.rows.filter(r=>r!==row)}:seed())
 dialog.close();render();notify(row?'Запись удалена':'Пример восстановлен')
 })
 }
})
render()

