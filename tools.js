function segment(input){
 const source=input.trim(), rows=source.split(/\n+/).map(x=>x.trim()).filter(Boolean);
 if(rows.length===10&&rows.every(t=>t.length<=200))return rows;
 const words=source.split(/\s+/).filter(Boolean);
 if(words.length<10)throw Error('Для десяти карточек нужно больше материала. Вставьте текст или десять отдельных строк.');
 if(words.join(' ').length>2009)throw Error('Для ручной разбивки сократите текст до 2 000 знаков или сделайте рерайт.');
 const lengths=[0];for(let w of words)lengths.push(lengths.at(-1)+w.length+1);
 const n=words.length,ideal=(lengths[n]-10)/10;
 let row=Array(n+1).fill(Infinity),back=[]; row[0]=0;
 for(let i=1;i<=10;i++){
  let dp=Array(n+1).fill(Infinity),prev=[];
  for(let j=i;j<=n-10+i;j++){
   for(let k=j-1;k>=i-1;k--){
    const len=lengths[j]-lengths[k]-1;
    if(len>200)break;
    if(!Number.isFinite(row[k]))continue;
    const stop=/[!?….][»"”)]?$/.test(words[j-1])?0:/[,—:;]$/.test(words[j-1])?.22:.85;
    const score=row[k]+Math.pow((len-ideal)/ideal,2)+stop;
    if(score<dp[j]){dp[j]=score;prev[j]=k}
   }
  }
  row=dp;back.push(prev);
 }
 if(!Number.isFinite(row[n]))throw Error('Текст не помещается. Сделайте десять строк до 200 знаков каждая.');
 let result=[],j=n;for(let i=9;i>=0;i--){let k=back[i][j];result.unshift(words.slice(k,j).join(' '));j=k}return result
}
function wrap(g,text,w){
 const lines=[];let cur='';
 for(const part of text.trim().split(/\s+/)){
  const next=cur?cur+' '+part:part;
  if(g.measureText(next).width<=w){cur=next;continue}
  if(cur)lines.push(cur);
  cur='';
  for(let ch of part){if(g.measureText(cur+ch).width>w){lines.push(cur);cur=''}cur+=ch}
 }
 if(cur)lines.push(cur);
 if(lines.length>1&&lines.at(-1).length<5){
  const arr=lines.at(-2).split(' '),last=arr.pop()+' '+lines.at(-1);
  if(arr.length&&g.measureText(last).width<=w){lines[lines.length-2]=arr.join(' ');lines[lines.length-1]=last}
 }
 return lines
}
const crcTable=Array.from({length:256},(_,n)=>{for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function archive(files){
 let chunks=[],catalog=[],offset=0,total=0;
 const now=new Date(),tm=(now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1),dt=((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
 function block(n,values){const b=new Uint8Array(n),v=new DataView(b.buffer);for(let [k,x,s]of values)s===4?v.setUint32(k,x,true):v.setUint16(k,x,true);return b}
 for(let [name,data] of files){
  let bytes=new TextEncoder().encode(name),crc=-1;
  for(let c of data)crc=(crc>>>8)^crcTable[(crc^c)&255];crc=(crc^-1)>>>0;
  const shared=[[4,20],[6,2048],[10,tm],[12,dt],[14,crc,4],[18,data.length,4],[22,data.length,4],[26,bytes.length]];
  chunks.push(block(30,[[0,0x04034b50,4],...shared]),bytes,data);
  catalog.push(block(46,[[0,0x02014b50,4],[4,20],...shared.map(([a,b,c])=>[a+2,b,c]),[42,offset,4]]),bytes);
  total+=46+bytes.length;offset+=30+bytes.length+data.length;
 }
 return new Blob([...chunks,...catalog,block(22,[[0,0x06054b50,4],[8,files.length],[10,files.length],[12,total,4],[16,offset,4]])],{type:'application/zip'});
}

