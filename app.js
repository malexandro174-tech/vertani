'use strict';
const $ = id => document.getElementById(id);
const on = (id,fn) => $(id).onclick=fn;
const local=location.origin==='http://127.0.0.1:8765';
const standalone=location.protocol==='file:';
const names=['cafe','writer'];
const starters=["Как снять айс-латте на телефон\nТри кадра для кофейни, пока не растаял лёд.\n\nСначала выберите окно\nПоставьте стакан так, чтобы свет падал сбоку. Выключите жёлтую лампу над столом.\n\nПодсветите тёмный край\nПоставьте напротив окна белый лист. Придвигайте его, пока на стекле не появится тонкий блик.\n\nУберите лишнее\nПроверьте углы кадра. Край подноса, ценник или провод отвлекут от напитка.\n\nКадр 1. Начало\nСнимите первую струю эспрессо крупно. Оставьте в кадре край чашки, чтобы был понятен масштаб.\n\nКадр 2. Слои\nЗаранее наведите резкость на лёд. Попросите бариста медленно влить эспрессо в молоко.\n\nПоймайте завиток\nСнимите короткую серию. Выберите момент, когда кофе уже закрутился, но слои ещё видны.\n\nКадр 3. Подача\nОтойдите на шаг. Покажите столик у окна, на который посетителю захочется поставить свой стакан.\n\nПоменяйте порядок\nПервым покажите завиток. Следом дайте крупный план эспрессо, а затем общий вид столика.\n\nЗакончите вопросом\nКакой стакан выбрали бы вы — с ванилью или без сиропа? Дайте гостям повод ответить.\n", "Первый абзац до первого уведомления\nПопробуйте написать сцену за одну чашку кофе.\n\nПодготовьте стол с вечера\nОставьте блокнот открытым. На верхней строке запишите один вопрос о герое.\n\nВозьмите простой вопрос\nПочему он варит две чашки кофе, если с осени живёт один?\n\nОставьте телефон в стороне\nВключите режим тишины. Дайте сцене несколько минут, пока кофе ещё горячий.\n\nНачните со звука\n«В тишине кухни вторая чашка слишком громко стукнула о блюдце».\n\nДайте герою движение\nОн потянулся за сахаром, открыл банку и замер.\n\nДобавьте одну деталь\nНа крышке её почерком выведено одно слово. «Корица».\n\nПеречитайте вслух\nНа каком слове захотелось остановиться? Попробуйте закончить абзац именно там.\n\nОставьте зацепку на завтра\nЗапишите следующий вопрос на полях. Почему герой до сих пор не поменял крышку?\n\nТеперь ваша очередь\nВозьмите любой предмет на столе. Какую тайну он мог бы выдать о своём хозяине?\n"];
const sourceLink=i=>new URL('examples/'+names[i]+'.txt',standalone?'https://malexandro174-tech.github.io/vertani/':location.href).href;
const mark=(id,v)=>$(id).setAttribute('aria-pressed',String(v));
const num=i=>String(i).padStart(2,'0');
const clean=s=>s.replace(/\s+/g,' ').trim();
function msg(s,error=false){$('msg').textContent=s;$('msg').className=error?'error':''}
function card(h,b=''){return {h,b}}
function compose(raw){
 const s=raw.trim().replace(/\r/g,'').replace(/\n[ \t]+\n/g,'\n\n');
 if(!s)throw Error('Загрузите материал или вставьте текст.');
 if(s.length>12000)throw Error('Для сборки нужно не больше 12 000 знаков.');
 const blocks=s.split(/\n{2,}/);
 if(blocks.length===10){
   const cards=blocks.map(p=>{const [h,...rest]=p.split('\n'); return rest.length?card(clean(h),clean(rest.join(' '))):card('',clean(h))});
   if(cards.every(e=>e.h.length<=80&&e.b.length<=200))return cards;
 }
 const lines=s.split(/\n+/).map(clean).filter(Boolean);
 if(lines.length===10&&lines.every(l=>l.length<=200))return lines.map(l=>l.length<=76?card(l):card('',l));
 if(s.split(/\s+/).length<28)throw Error('Мало материала. Добавьте пару абзацев или разделите текст на десять строк.');
 if(clean(s).length>2000)throw Error('Выберите отрывок до 2 000 знаков или используйте локальный ИИ-рерайт.');
 const sentences=clean(s).split(/(?<=[.!?…])\s+(?=[А-ЯЁA-Z«0-9])/);
 const parts=sentences.length===10&&sentences.every(l=>l.length<=200)?sentences:segment(s);
 return parts.map(l=>l.length<70?card(l):card('',l));
}
let deck=compose(starters[0]),idx=0,theme=0,photos=[],undo=null,ai=false,version=0;
let label='Образец',busy=false;
const imgFrom=async url=>{const img=new Image();img.src=url;await img.decode();return img};
const atlases=[];
const thumbs=Array.from({length:10},(_,i)=>{
 const b=document.createElement('button'),c=document.createElement('canvas');
 c.width=152;c.height=190;b.setAttribute('aria-label','Карточка '+(i+1));b.append(c);b.onclick=()=>select(i);
 $('strip').append(b);return c;
});
const colors=['#ffbb78','#ffdc97','#d4f476'];
function draw(canvas,i){
 const ctx=canvas.getContext('2d',{alpha:false});
 ctx.save();ctx.scale(canvas.width/1080,canvas.height/1350);
 const {h,b}=deck[i], accent=colors[theme], isCover=i===0,custom=photos[i%photos.length];
 const sequence=theme===0?[0,2,2,3,1,0,0,2,1,3]:[0,2,0,1,2,3,2,3,1,0];
 const img=custom||atlases[theme], poster=!custom&&(theme===2||[2,5,8].includes(i));
 const paper=poster&&i%2===0;
 const dark='#192321',ink=paper?dark:'#fffefa',tonal=paper?'#8f3a16':accent;
 ctx.fillStyle=paper?'#f7efde':dark;ctx.fillRect(0,0,1080,1350);
 if(img){
  let w=img.naturalWidth,H=img.naturalHeight,x=0,y=0;
  if(!custom){w/=2;H/=2;x=(sequence[i]%2)*w+5;y=Math.floor(sequence[i]/2)*H+5;w-=10;H-=10}
  const cut=poster?500:1350,scale=Math.max(1080/w,cut/H)*(!custom&&[3,6,7].includes(i)?1.23:1);
  ctx.drawImage(img,x+(w-1080/scale)/2,y+(H-cut/scale)/2,1080/scale,cut/scale,0,0,1080,cut);
  const gradient=ctx.createLinearGradient(0,0,0,1350);
  for(const [p,c] of [[0,'#08110f99'],[.21,'#08110f00'],[.35,'#08110f32'],[.6,'#08110fb5'],[.85,'#080c0be8'],[1,'#080c0bf5']])gradient.addColorStop(p,c);
  if(poster)ctx.fillStyle='rgba(10,14,9,.36)';else ctx.fillStyle=gradient;
  ctx.fillRect(0,0,1080,cut);
 }else{
  ctx.save();ctx.translate(820,220);ctx.rotate(-.46);
  for(let k=0;k<11;k++){
    ctx.strokeStyle=paper?'#d45328':accent;ctx.lineWidth=7;
    ctx.beginPath();ctx.ellipse(0,0,120+10*k,300,k*.125+i*.16,0,Math.PI*2);ctx.stroke()
  }ctx.restore();
 }
 function line(t,x,y,s,weight,col=ink){ctx.font=weight+' '+s+'px Studio, Arial';ctx.fillStyle=col;ctx.fillText(t,x,y)}
 const top=img?'#fff':ink;
 const credit=$('credit').value.trim().slice(0,32);ctx.font='700 35px Studio, Arial';line(credit,68,99,Math.min(35,35*720/Math.max(1,ctx.measureText(credit).width)),700,top);
 ctx.textAlign='right';line(num(i+1)+'  /  10',1010,99,34,700,top);ctx.textAlign='left';
 let size=isCover?110:84,body=h?46:68,hl,bl,ht;
 const room=poster?612:752;
 do{
   ctx.font='700 '+size+'px Studio, Arial';hl=wrap(ctx,h,938);
   ctx.font=(h?'400':'700')+' '+body+'px Studio, Arial';bl=wrap(ctx,b,938);
   ht=hl.length*size*1.09+bl.length*body*1.24+(hl.length&&bl.length?31:0);
   if(ht<=room||body<26)break;
   size-=3;body-=1.55;
 }while(true);
 let yy=1194-ht;
 ctx.fillStyle=tonal;ctx.fillRect(70,yy-42,100,9);
 for(const l of hl){line(l,67,yy+size*.84,size,700);yy+=size*1.09}
 if(hl.length&&bl.length)yy+=31;
 for(const l of bl){line(l,70,yy+body*.91,body,h?400:700);yy+=body*1.24}
 for(let n=0;n<10;n++){ctx.fillStyle=n<=i?tonal:paper?'#23302638':'#ffffff50';ctx.fillRect(70+n*95,1264,82,6)}
 ctx.restore();
}
function render(full=true){
 draw($('card'),idx);
 thumbs.forEach((c,i)=>{if(full||i===idx)draw(c,i);c.parentElement.setAttribute('aria-pressed',String(i===idx))});
 $('num').textContent='Кадр '+num(idx+1)+' / 10';$('status').textContent=label;
 $('size').textContent=deck[idx].b.length+' / 200'; $('ord').textContent=num(idx+1)+' / 10';
 $('left').disabled=idx===0;$('right').disabled=idx===9;$('undo').disabled=!undo;
 for(let j=0;j<3;j++)mark('t'+j,theme===j&&!photos.length);
 $('remove').hidden=!photos.length;
 $('bginfo').textContent=photos.length?'Своих фонов — '+photos.length+'. Применяются по очереди.':'Можно загрузить одно фото на всю серию или до десяти по порядку.';
}
function select(i){idx=(i+10)%10;$('heading').value=deck[idx].h;$('body').value=deck[idx].b;render(false)}
function mobile(id){if(matchMedia('(max-width:780px)').matches)$(id).scrollIntoView({block:'start'})}
function editor(yes){$('source').hidden=yes;$('editpanel').hidden=!yes;document.querySelector('h1').textContent=yes?'Правка карточки':'Соберите карусель';select(idx)}
function restorePanel(){editor(false);mobile('work')}
function commit(d,type){
 undo={deck,idx,label};deck=d;label=type;idx=0;editor(true);render();mobile('stage');
}
function move(delta){
 let j=idx+delta;if(j<0||j>9)return;
 [deck[idx],deck[j]]=[deck[j],deck[idx]];select(j);render()
}
on('undo',()=>{if(!undo)return;({deck,idx,label}=undo);undo=null;select(idx);render()});
on('left',()=>move(-1));on('right',()=>move(1));
on('edit',()=>{editor(true);mobile('work');$('heading').focus()});
on('card',()=>$('edit').click());on('back',restorePanel);
on('next',()=>select(idx+1));on('prev',()=>select(idx-1));
let touch=0;
$('card').ontouchstart=e=>touch=e.touches[0].clientX;
$('card').ontouchend=e=>{let d=e.changedTouches[0].clientX-touch;if(Math.abs(d)>42)select(idx+(d<0?1:-1))};
document.addEventListener('keydown',e=>{if(!document.querySelector('dialog').open&&!e.target.matches('input,textarea')&&['ArrowLeft','ArrowRight'].includes(e.key))select(idx+(e.key==='ArrowLeft'?-1:1))});
for(const id of ['heading','body'])$(id).oninput=()=>{deck[idx]=card(clean($('heading').value),clean($('body').value));label='В редакторе';render(false)};
$('credit').oninput=()=>render();
for(let i=0;i<3;i++)on('t'+i,()=>{photos=[];theme=i;render()});
on('remove',()=>{photos=[];render()});
on('upload',()=>$('files').click());
$('files').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';if(!files.length)return;
 try{
 if(files.length>10||files.some(f=>!['image/png','image/webp','image/jpeg'].includes(f.type)||f.size>12e6))throw Error();
 const next=[];
 for(const f of files){const u=URL.createObjectURL(f);try{const img=await imgFrom(u);if(img.width*img.height>32e6)throw Error();const c=document.createElement('canvas'),s=Math.min(1,1800/Math.max(img.width,img.height));c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);next.push(await imgFrom(c.toDataURL('image/jpeg',.94)))}finally{URL.revokeObjectURL(u)}}
 photos=next;render()
 }catch{alert('Выберите до 10 изображений PNG, JPEG или WebP, до 12 МБ и 32 Мп каждое.')}
};
function tabs(link){version++;mark('linktab',link);mark('manual',!link);$('importer').hidden=!link}
on('linktab',()=>tabs(true));on('manual',()=>{tabs(false);$('text').focus();msg('Вставьте текст или 10 готовых блоков через пустую строку.')});
function count(){$('count').textContent=$('text').value.length.toLocaleString('ru')+' / 12 000'}
$('text').oninput=()=>{version++;count();msg('Сборка разделит текст без рерайта. Проверьте границы фраз.')};
$('url').oninput=()=>{version++;msg('Загрузите ссылку, чтобы обновить исходник.')};
function pick(i){tabs(true);$('url').value=sourceLink(i);$('text').value='';count();msg('Нажмите «Загрузить», чтобы получить текст по ссылке.')}
names.forEach((n,i)=>on(n,()=>pick(i)));
async function post(path,payload){
 const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(70000)});
 const val=await res.json();if(!res.ok)throw Error(val.error||'Сервер недоступен.');return val;
}
function nodes(a){
 if(typeof a==='string')return a;
 if(Array.isArray(a))return a.map(nodes).join('');
 if(!a||['figure','iframe','script','style','img','video'].includes(a.tag))return '';
 return nodes(a.children||[])+(['p','li','h3','h4','br','blockquote'].includes(a.tag)?'\n':'')
}
async function getSource(link){
 let u;try{u=new URL(link)}catch{throw Error('Вставьте полную ссылку или выберите пример.')}
 if(u.username||u.password||u.search||u.hash)throw Error('Нужна прямая ссылка без параметров и паролей.');
 const demo=names.findIndex((_,i)=>sourceLink(i)===u.href);
 if(standalone&&demo!==-1)return starters[demo];
 const tg=u.origin==='https://telegra.ph'&&/^\/[\p{L}\p{N}_-]{1,256}$/u.test(decodeURIComponent(u.pathname));
 if(tg&&local){const a=await post('import',{url:u.href});return [a.title,a.text].filter(Boolean).join('\n')}
 if(!tg&&demo===-1&&!(u.origin==='https://raw.githubusercontent.com'&&/\.(md|txt)$/i.test(u.pathname)))throw Error('Поддерживаются статьи telegra.ph и файлы TXT/MD с raw.githubusercontent.com. Для соцсетей вставьте текст вручную.');
 const url=tg?'https://api.telegra.ph/getPage/'+u.pathname.slice(1)+'?return_content=true':u.href;
 const r=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(14000),referrerPolicy:'no-referrer'});
 if(!r.ok||Number(r.headers.get('content-length'))>1048576)throw Error('Материал недоступен или слишком велик.');
 const reader=r.body.getReader(),decoder=new TextDecoder();let s='',total=0;
 while(true){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>1048576){await reader.cancel();throw Error('Размер файла больше 1 МБ.')}s+=decoder.decode(value,{stream:true})}
 s+=decoder.decode();
 if(!tg)return s.trim();
 const data=JSON.parse(s);if(!data.ok)throw Error('Страница Telegraph недоступна.');
 const body=nodes(data.result.content).trim();if(!body)throw Error('На странице нет доступного текста.');
 return [data.result.title,body].filter(Boolean).join('\n')
}
async function loadLink(){
 const id=++version;msg('Загружаем материал…');$('fetch').disabled=true;
 try{const s=await getSource($('url').value.trim());if(id!==version)return;
 if(!s||s.length>12000)throw Error('Нужен текст длиной до 12 000 знаков. Вставьте фрагмент вручную.');
 $('text').value=s;const n=names.findIndex((_,i)=>sourceLink(i)===$('url').value.trim());if(n!==-1&&!photos.length){theme=n;render()}count();msg('Загружено · '+s.split(/\n\s*\n/).length+' абз. Проверьте текст перед сборкой.')
 }catch(e){if(id===version)msg(e instanceof TypeError||e instanceof DOMException||e instanceof SyntaxError?'Не удалось прочитать ссылку. Откройте локально или вставьте текст.':e.message,true)}
 finally{$('fetch').disabled=false}
}
on('fetch',loadLink);$('url').onkeydown=e=>{if(e.key==='Enter'&&!$('fetch').disabled)loadLink()};
on('make',()=>{try{const d=compose($('text').value);commit(d,'По тексту');msg('Собрано 10 карточек.')}catch(e){msg(e.message,true)}});
const dialog=document.querySelector('dialog');
on('cancel',()=>dialog.close());
on('ai',()=>{
 $('dh').textContent=ai?'Переписать текст?':'Рерайт через DeepSeek';
 $('dt').textContent=ai?'При подтверждении исходный текст будет передан DeepSeek. Оплачивается один запрос по тарифу вашего аккаунта. Проверьте разрешение на передачу текста.':'ИИ-рерайт доступен при локальном запуске с ключом DEEPSEEK_API_KEY. В открытой версии «Собрать 10 карточек» разбивает исходный текст без обращения к модели.';
 $('go').hidden=!ai;$('install').hidden=ai;dialog.showModal()
});
on('go',async()=>{
 dialog.close();const raw=$('text').value;if(!raw.trim()){msg('Сначала добавьте текст.',true);return}
 const id=++version;$('ai').disabled=$('make').disabled=true;msg('DeepSeek редактирует десять карточек…');
 try{const d=await post('rewrite',{text:raw});if(id===version){commit(d.slides.map((s,i)=>i===0?card(s):card('',s)),'ИИ-рерайт');msg('Готово. Проверьте формулировки.')}}catch(e){msg(e.message,true)}
 finally{$('ai').disabled=$('make').disabled=false}
});
function save(blob,name){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),45000)
}
function toPng(canvas){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Ошибка PNG')),'image/png'))}
on('png',async()=>{if(!deck[idx].h&&!deck[idx].b)return alert('Заполните карточку.');const n=idx;save(await toPng($('card')),'VERTANI-'+num(n+1)+'.png')});
on('zip',async()=>{
 if(busy)return;
 const missing=deck.findIndex(c=>!c.h&&!c.b);if(missing!==-1){select(missing);return alert('Заполните карточку '+(missing+1)+'.')}
 busy=true;const z=$('zip'),items=[];z.disabled=true;document.querySelector('main').inert=true;
 try{const c=document.createElement('canvas');c.width=1080;c.height=1350;
 for(let i=0;i<10;i++){z.textContent=num(i+1)+' / 10';draw(c,i);const blob=await toPng(c);items.push(['VERTANI-'+num(i+1)+'.png',new Uint8Array(await blob.arrayBuffer())])}
 save(archive(items),'VERTANI-10.zip');z.textContent='Готово ✓';
 }catch{alert('Не удалось собрать ZIP. Скачайте карточки по одной.')}
 finally{document.querySelector('main').inert=false;busy=false;z.disabled=false;setTimeout(()=>z.textContent='Скачать ZIP ↓',2400)}
});
async function init(){
 const ok=await Promise.allSettled([...names.map(async(n,i)=>{atlases[i]=await imgFrom(n+'.webp')}),document.fonts.load('700 42px Studio'),document.fonts.load('400 42px Studio')]);
 if(standalone)$('help').textContent='Примеры встроены в файл. Для ссылок запустите веб-версию.';
 if(local)try{const r=await fetch('/api/status');ai=Boolean((await r.json()).ai);$('mode').textContent=ai?'DeepSeek подключён':'Локально'}catch{}
 if(ok.some(x=>x.status==='rejected'))msg('Часть ресурсов недоступна. Можно использовать свои фоны.',true);
 $('url').value=sourceLink(0);count();render();$('zip').disabled=$('png').disabled=false;
}
init();
