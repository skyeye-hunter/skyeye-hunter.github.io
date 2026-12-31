'use strict';
// V153. All simulations start with an empty shoe and see only settled rounds.
const SkyTwin=(()=>{
 const types=['連勝','交替','單邊強勢','群集轉離散','離散轉群集','三角','波浪','鏡像','週期','孿生長龍','和局分布','混沌'];
 const defaults={capital:10000,unit:100,cap:100,profit:7,loss:15,draw:15};
 function classify(seq){
   const s=seq.replaceAll('T',''),last=s.at(-1), runs=(s.match(/B+|P+/g)||[]).map(x=>x.length);
   const z=runs.at(-1)||0, rev=last==='B'?'P':'B', tags=[];
   const b=s.split('B').length-1, c=s.length-runs.length;
   const pct=(n,d)=>d?100*n/d:50;
   const scores=[pct(b,s.length),pct(s.length-b,s.length),pct(c,s.length-1),pct(runs.length-1,s.length-1)];
   const side=scores[0]>=50?0:1, trend=scores[2]>=50?2:3;
   const [a,h]=[side,trend].sort((i,j)=>scores[j]-scores[i]);
   const labels=['莊','閒','連','跳'], ready=s.length>=13;
   const grade=!ready?'待觀察':scores[a]<55?'混沌':scores[a]>=65&&scores[a]-scores[h]>=10?'金牌':scores[h]>=60?'銀牌':'銅牌';
   const pick=grade==='混沌'||!ready?'':['B','P',last,rev][a];
   const tail=(...ns)=>runs.length>=ns.length&&ns.every((v,i)=>runs.at(i-ns.length)===v);
   const add=(i,test)=>{if(test)tags.push(types[i])};
   add(0,z>=3);add(1,tail(1,1,1,1));
   add(2,ready&&scores[side]>=65);
   add(3,tail(1,1,1)&&runs.slice(-5,-3).length===2&&runs.slice(-5,-3).every(n=>n>=2));
   add(4,runs.length>=5&&runs.slice(-5,-2).every(n=>n===1)&&runs.slice(-2).every(n=>n>=2));
   const d=z-runs.at(-2);
   add(5,Math.abs(d)===1&&runs.at(-2)-runs.at(-3)===d);
   add(6,z>=3&&runs.at(-5)===z&&runs.slice(-4,-1).every(n=>n===1));
   add(7,runs.length>=5&&runs.at(-5)===z&&runs.at(-4)===runs.at(-2)&&runs.at(-2)!==z);
   add(8,[2,3,4].some(n=>runs.length>=2*n&&new Set(runs.slice(-n)).size>1&&runs.slice(-n).every((v,i)=>v===runs.at(i-2*n))));
   add(9,z>=7&&runs.slice(0,-1).some(x=>x>=7&&Math.abs(x-z)<=1));
   const ties=seq.slice(-12).split('T').length-1;
   add(10,ties>=2);add(11,grade==='混沌');
   return {grade,pick,tags,scores,kind:pick?labels[a]+'＋'+labels[h]:grade,ties};
 }
 function simulate(seq,r){
   const rows=new Map(),line=[r.capital];
   let peak=r.capital,dd=0,streak=0,worst=0,stop='',balance=peak;
   const count=(k,key)=>{if(!rows.has(k))rows.set(k,{W:0,L:0,T:0,N:0});const v=rows.get(k);v.N++;if(key)v[key]++};
   for(const [i,out] of Array.from(seq).entries()){
     const f=classify(seq.slice(0,i)),key=!f.pick?'':out==='T'?'T':out===f.pick?'W':'L';
     if(key)count('分形孿生',key);
     count(f.grade,key);
     if(f.pick)count(f.kind,key);
     for(const t of f.tags)if(t!==f.grade)count(t,key);
     const stake=Math.min(r.unit,r.cap);
     if(key&&!stop){
       if(stake>balance||stake>balance-r.capital*(1-r.loss/100)+1e-7||stake>balance-peak*(1-r.draw/100)+1e-7)stop='達風險上限';
       else{
         if(key!=='T'){
           balance=Math.round((balance+stake*(key==='L'?-1:f.pick==='B'?0.95:1))*100)/100;
           streak=key==='L'?streak+1:0;worst=Math.max(worst,streak);
         }
         peak=Math.max(balance,peak);dd=Math.max(dd,(peak-balance)/peak*100);
         if(balance>=r.capital*(1+r.profit/100)-1e-7)stop='停利';
         else if(balance<=r.capital*(1-r.loss/100)+1e-7||dd>=r.draw-1e-8)stop='停損／回撤';
       }
     }
     line.push(balance);
   }
   return {rows,line,dd,worst,stop,net:Math.round((balance-r.capital)*100)/100};
 }
 // Synthetic samples are deterministic, separately derived, and never archived.
 // Independent categorical draws: illustrative 46% B / 44.5% P / 9.5% T,
 // not a dealt eight-deck shoe, not verified history, and no pair/point data.
 const sampleVersion='V155-R2-IID-1',sampleCapacity=500,sampleRounds=70;
 function sampleCount(archiveCount){
   if(!Number.isSafeInteger(archiveCount)||archiveCount<0)throw Error('封存數量異常');
   return Math.max(0,sampleCapacity-archiveCount);
 }
 function sampleSequence(index){
   if(!Number.isInteger(index)||index<0||index>=sampleCapacity)throw Error('模擬靴索引無效');
   let seed=(0x71fa2027^Math.imul(index+1,0x9e3779b9))>>>0,seq='';
   for(let i=0;i<sampleRounds;i++){
     seed=(seed+0x6D2B79F5)>>>0;
     let x=seed;
     x=Math.imul(x^(x>>>15),x|1);
     x^=x+Math.imul(x^(x>>>7),x|61);
     const u=((x^(x>>>14))>>>0)/4294967296;
     seq+=u<.46?'B':u<.905?'P':'T';
   }
   return seq;
 }
 function analyze(seq,detailed=false){
   const rows=new Map(),records=[],streak={win:0,loss:0,maxWin:0,maxLoss:0,observe:0};
   const count=(k,key)=>{if(!rows.has(k))rows.set(k,{W:0,L:0,T:0,N:0});const v=rows.get(k);v.N++;if(key)v[key]++};
   for(const [i,out] of Array.from(seq).entries()){
     const f=classify(seq.slice(0,i)),key=!f.pick?'':out==='T'?'T':out===f.pick?'W':'L';
     if(key)count('分形孿生',key);else streak.observe++;
     count(f.grade,key);
     if(f.pick)count(f.kind,key);
     for(const tag of f.tags)if(tag!==f.grade)count(tag,key);
     if(key==='W'){streak.win++;streak.loss=0;streak.maxWin=Math.max(streak.maxWin,streak.win)}
     if(key==='L'){streak.loss++;streak.win=0;streak.maxLoss=Math.max(streak.maxLoss,streak.loss)}
     if(detailed)records.push({round:i+1,grade:f.grade,pick:f.pick,kind:f.kind,tags:f.tags,result:out,outcome:key||'O',win:streak.win,loss:streak.loss});
   }
   return {rows,streak,records};
 }
 function pack(s){
   return {id:s.ShoeID,time:Date.now(),seq:s.Sequence,data:Array.from(s.Sequence,(_,i)=>String.fromCharCode(33+(s.Pairs[i]??4)*22+(s.Points[i]??10)*2+Number(!!s.SixKnown[i]))).join('')};
 }
 function unpack(x){
   if(!/^[BPT]{1,400}$/.test(x.seq)||x.data.length!==x.seq.length||!/^[!-\x8e]+$/.test(x.data))throw Error('封存格式異常');
   const a=Array.from(x.data,c=>c.charCodeAt(0)-33),nullable=(n,max)=>n===max?null:n;
   return {Sequence:x.seq,Pairs:a.map(n=>nullable(Math.floor(n/22),4)),Points:a.map(n=>nullable(Math.floor(n%22/2),10)),SixKnown:a.map(n=>!!(n%2))};
 }
 function read(key){
   const list=JSON.parse(localStorage.getItem(key)??'[]');
   if(!Array.isArray(list))throw Error('歷史格式異常');
   return list;
 }
 function archive(key,s){
   if(!s.Sequence)return;
   const list=read(key).filter(x=>x.id!==s.ShoeID);
   list.push(pack(s));
   localStorage.setItem(key,JSON.stringify(list.slice(-500)));
 }
 return {types,defaults,simulate,analyze,classify,archive,read,unpack,sampleVersion,sampleCapacity,sampleRounds,sampleCount,sampleSequence};
})();
