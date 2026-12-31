'use strict';
(async()=>{
if (!window.skyeyeLicenseReady) return;
await window.skyeyeLicenseReady;
let localUser='';try{localUser=localStorage.getItem('skyeye.p8.preview.license')||'local'}catch{}
const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(localUser)))).slice(0,16).join('-');
localUser='';
const archiveKey='skyeye.history.v153.'+scope;

const $=id=>document.getElementById(id),el=(tag,t,cls)=>{const x=document.createElement(tag);if(t!=null)x.textContent=t;if(cls)x.className=cls;return x},clone=x=>JSON.parse(JSON.stringify(x)),name=v=>({66:'莊',80:'閒',84:'和',82:'紅',85:'藍'}[v]||'觀望');let timer;
function note(s){$('notice').textContent=s;$('notice').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('notice').hidden=true,4500)}
try{const go=new Go();const response=await fetch('./engine.wasm');if(!response.ok)throw Error('核心下載失敗 '+response.status);const module=await WebAssembly.instantiate(await response.arrayBuffer(),go.importObject);go.run(module.instance).catch(e=>note(e.message));for(let i=0;!window.skyeyeCall&&i<100;i++)await new Promise(r=>setTimeout(r,20));if(!window.skyeyeCall)throw Error('核心啟動失敗')}catch(e){$('loading').textContent=e.message;return}
const dragonPairs=[['大路/BLB','大路/BLP'],...['大眼仔','小路','曱甴路'].map(n=>[n+'/'+n+'/DLR',n+'/'+n+'/DLU'])];
function jointKeys(keys){
  const set=new Set(keys);
  for(const pair of dragonPairs)if(pair.some(k=>set.has(k)))pair.forEach(k=>set.add(k));
  return [...set];
}
function foldDragons(cards){
  const byKey=new Map(cards.map(c=>[c.rule.Key,c]));
  for(const pair of dragonPairs){
    const [a,b]=pair.map(k=>byKey.get(k));if(!a||!b)continue;
    const stat={};for(const k of ['W','L','T'])stat[k]=a.stat[k]+b.stat[k];
    byKey.set(pair[0],{...a,rule:{...a.rule,Name:'長龍'},stat,dragon:pair,second:b.card});
    byKey.delete(pair[1]);
  }
  return [...byKey.values()];
}
const playSources=['大路','大眼仔','小路','曱甴路'];
const playNames={B:'莊',P:'閒',T:'和',S:'幸運6',A:'莊對',D:'閒對',X:'任一對子'};
function playKey(p){return 'Play/'+p.ID}
function initPlays(s){
  if(Array.isArray(s.Plays))return;
  s.Plays=[
    {ID:'pants',Name:'內褲圖形',Pattern:'BPPBB',Steps:'PP'},
    {ID:'steps',Name:'樓梯接單雙走圖',Pattern:'BPPBBBPB',Steps:'B'}
  ].map(p=>({...p,Source:'四路套用',Mirror:true,Kind:'chain'}));
  s.Keys=[...new Set([...(s.Keys||[]),...s.Plays.map(playKey)])];
}
// Replay legacy sequence cards through the same boundary checks without rewriting saved presets.
function legacyChains(s){
  return (s.Rules||[]).filter(r=>r.Kind==='sequence'&&/^[BPRUT?]+$/.test(r.Pattern)&&[66,80,82,85].includes(r.Next)).map(r=>{
    const key=(r.Source==='棋盤路'?'棋盤幾何':r.Source)+'/'+r.ID;
    return {...r,ID:'legacy:'+key,legacyKey:key,Kind:'chain',Pattern:r.Pattern.replaceAll('R','B').replaceAll('U','P'),Steps:[66,82].includes(r.Next)?'B':'P'};
  });
}
function nativeSettings(s,op){
  if(s?.Funds?.Kind==='snow29')s={...s,Funds:{...meta.settings.Funds,Direction:0}};
  if(!s?.Plays)return s;
  const {Plays,Keys,...rest}=s;
  const replayed=new Set(op==='home'?legacyChains(s).map(p=>p.legacyKey):[]);
  return {...rest,Keys:Keys.filter(k=>!k.startsWith('Play/')&&!replayed.has(k))};
}
function flipPlay(c){return ({B:'P',P:'B',A:'D',D:'A'})[c]||c}
function playHit(c,e){
  if(c==='?')return true;
  if(c==='S')return e.six;
  if('ADX'.includes(c))return Number.isInteger(e.pair)?!!(e.pair&({A:1,D:2,X:3})[c]):null;
  return e.side===c;
}
function playHistory(seq,settings,all=false,state=liveState()){
  const enabled=[...settings.Plays,...legacyChains(settings)].filter(p=>all||settings.Keys.includes(p.legacyKey||playKey(p)));
  const byRound=Array.from({length:seq.length+1},()=>[]),stats={};
  if(!enabled.length)return {byRound,stats};
  const roads=Array.from({length:5},()=>[]),columns=[];
  // Simulate a possible continuation to convert derived red/blue into banker/player.
  function ask(side,k){
    if(k===0||k===4)return side;
    const stay=columns.at(-1)?.side===side;
    if(stay){
      const prior=columns.at(-1-k);
      if(!prior)return '';
      return columns.at(-1).len===prior.len?'P':'B';
    }
    const prior=columns.at(-1-k);
    return prior?(columns.at(-1).len===prior.len?'B':'P'):'';
  }
  const streams=enabled.flatMap(p=>{
    stats[p.ID]={W:0,L:0,T:0};
    return (p.Source==='四路套用'?[0,1,2,3]:[p.Source==='棋盤路'?4:playSources.indexOf(p.Source)]).map(k=>({p,k,last:0,step:-1}));
  });
  function fits(p,events,mirror){
    if(p.Kind==='chain'){
      const start=events.length-p.Pattern.length;
      if(start<0)return false;
      // The tail matches only if the first run starts here. Never recheck an active follow-up.
      const first=mirror?flipPlay(p.Pattern[0]):p.Pattern[0];
      if(start>0&&first!=='?'&&playHit(first,events[start-1])===true)return false;
      return Array.from(p.Pattern).every((v,j)=>playHit(mirror?flipPlay(v):v,events[start+j])===true);
    }
    const anchor=p.Targets[0].at;
    return Array.from(p.Pattern).every((v,i)=>{
      if(v==='?')return true;
      const pos=events.length+i-anchor;
      if(pos<0||pos>=events.length||pos%6!==events.length%6+i%6-anchor%6)return false;
      return playHit(mirror?flipPlay(v):v,events[pos])===true;
    });
  }
  for(let i=0;i<=seq.length;i++){
    const e={side:seq[i],pair:state.Pairs[i],six:seq[i]!=='B'?false:state.Points[i]===6?true:state.SixKnown[i]?false:null};
    for(const stream of streams){
      const {p,k}=stream,events=roads[k],st=stats[p.ID];
      const fresh=events.length!==stream.last;stream.last=events.length;
      if(i<SkyEyeVotes.openingRounds||i<(state.BeforePlays||0))continue;
      if(stream.step<0&&fresh){
        const mirror=!fits(p,events,false);
        if(mirror&&(!p.Mirror||!fits(p,events,true)))continue;
        stream.mirror=mirror;stream.step=0;
      }
      if(stream.step<0)continue;
      const wanted=p.Steps[stream.step],v=stream.mirror?flipPlay(wanted):wanted;
      let target=v;
      if(k>0&&k<4&&'BP'.includes(v)){
        const options=['B','P'].filter(x=>ask(x,k)===v);
        if(options.length!==1){stream.step=-1;continue}
        target=options[0];
      }
      byRound[i].push({id:p.ID,title:p.Name,source:k===4?'棋盤路':playSources[k],target,turn:stream.step+1,total:p.Steps.length});
      if(i===seq.length)continue;
      if('BP'.includes(target)&&e.side==='T'){st.T++;continue}
      const hit=playHit(target,e);
      if(hit===null){stream.step=-1;continue}
      st[hit?'W':'L']++;
      if(hit||++stream.step>=p.Steps.length)stream.step=-1;
    }
    if(i===seq.length)break;
    roads[4].push(e);
    if(e.side==='T')continue;
    for(let k=1;k<4;k++){const side=ask(e.side,k);if(side)roads[k].push({...e,side,six:e.side==='B'?e.six:false})}
    roads[0].push(e);
    if(columns.at(-1)?.side===e.side)columns.at(-1).len++;
    else columns.push({side:e.side,len:1});
  }
  return {byRound,stats};
}
function playDecision(base,events,mode){
  const extra=events.filter(x=>'BP'.includes(x.target));
  if(!extra.length)return base.Side;
  const pick=xs=>{const v=xs.reduce((a,x)=>a+(x.target==='B'?1:-1),0);return v>0?66:v<0?80:0};
  const primary=({bead:'棋盤路',bigPriority:'大路',eye:'大眼仔',small:'小路',roach:'曱甴路'})[mode];
  if(primary){
    const first=extra.filter(x=>x.source===primary);
    if(first.length&&!base.Side)return pick(first);
    if(!first.length&&base.Side)return base.Side;
  }
  const votes=[...extra];
  if(base.Side)votes.push({target:String.fromCharCode(base.Side)});
  if(mode==='observe'&&((base.B&&base.P)||new Set(votes.map(x=>x.target)).size>1))return 0;
  return pick(votes);
}
function playCaption(p){
  const names=x=>Array.from(x,c=>playNames[c]||'·').join(' ');
  return p.Source+' ｜ '+(p.Kind==='chain'?names(p.Pattern):'多格圖形')+' → '+names(p.Steps)+' ｜ 中一次停'+(p.Mirror?' ｜ 含鏡像':'');
}
function playCatalog(){
  const {stats}=playHistory(state.Sequence,draft,true);
  for(const c of catalog.cards){
    const stat=stats['legacy:'+c.rule.Key];
    if(stat)c.stat=stat;
  }
  for(const p of draft.Plays){
    const card={Sequence:p.Kind==='chain'?p.Pattern.replace(/[^BP]/g,''):'',Caption:playCaption(p),Kind:0};
    catalog.cards.push({rule:{Key:playKey(p),Name:p.Name,Category:'我的自訂'},card,stat:stats[p.ID]});
  }
}

const call=(op,extra={})=>{if(extra.Settings)extra.Settings=nativeSettings(extra.Settings,op);let r=JSON.parse(window.skyeyeCall(JSON.stringify({Op:op,...extra})));if(r.error)throw Error(r.error);return r.data};const meta=call('init'), KEY='skyeye.native.v011', factoryCombo='分形孿生';
const lossMultiplierField={loss00:'sequence',dual27:'dualLoss'};
const factoryFundPercents={TargetPct:50,StopPct:100};
const multiplierPrecision=24;
const multiplierScale=10n**BigInt(multiplierPrecision);

const sideNames=['橫向雙點','直向連線・跟龍','斜向連線・跟龍','單跳','雙跳','鄰近格','長方形缺角','平行四邊形缺角','等腰三角形缺角','階梯','整列重複','鏡像排列'];
function migrateSides(rules){
  if(!Array.isArray(rules)||rules.length!==3||!rules.every(Array.isArray))return newSides();
  return rules.map(items=>[...new Set(items.map(n=>n==='對角雙點'||n==='斜線'?'斜向連線・跟龍':n==='長龍'||n==='直向連線'?'直向連線・跟龍':n).filter(n=>sideNames.includes(n)))]);
}
function dormantOptions(){return Object.fromEntries(SkyEyeVotes.strategies.map(([key])=>[key,false]))}
function conventionalOptions(){return Object.fromEntries(SkyEyeVotes.strategies.map(([key])=>[key,!['first','formation'].includes(key)]))}
function defaultSettings(){
  const s=clone(meta.settings);
  s.Mode='observe';
  s.Retry.Enabled=false;
  const capital=200000, min=50;
  const dualLoss=['1','2','4','8','16','35.5'];
  Object.assign(s.Funds,{
    Kind:'dual27',
    Direction:0,
    Capital:capital,
    Flat:automaticBaseQuote('dual27',capital,dualLoss,min).base,
    ManualFlat:s.Funds.Flat,
    ...factoryFundPercents,
    Target:fundThreshold(capital,factoryFundPercents.TargetPct),
    Stop:fundThreshold(capital,factoryFundPercents.StopPct),
    Min:min,
    Max:250000,
    planned:0, SnowRounds:4, SnowMultiple:2, DrawEnabled:0, DrawPct:15,
    DualWin:['1','1','2','4','2','4','8','4','8','16','8','16','32'],
    DualLoss:dualLoss
  });
  s.Funds.Chip.AutoLock=0;
  s.PatternOptions=dormantOptions();
  s.Keys=jointKeys(['小路/小路/DLU','曱甴路/曱甴路/D09','曱甴路/曱甴路/DLR']);
  s.SideRules=newSides();
  s.SideMode='profit';initPlays(s);
  return s;
}
let state={Twin:true,TwinOnly:true,Sequence:'',Settings:defaultSettings(),Theme:'dark',Combo:factoryCombo},draft,category='大路',catalog,edit=null;
function normalize(s){initPlays(s);s.Keys=jointKeys(s.Keys);
  s.SideRules=migrateSides(s.SideRules);
  if(!['profit','observe'].includes(s.SideMode))s.SideMode='profit';
  s.Rules=s.Rules||[];s.Custom=s.Custom||[];s.Funds.LossSequence=s.Funds.LossSequence||['1','1','1'];s.Funds.WinSequence=s.Funds.WinSequence||['1','1','1'];s.Funds.DualWin=s.Funds.DualWin||clone(meta.settings.Funds.DualWin);s.Funds.DualLoss=s.Funds.DualLoss||clone(meta.settings.Funds.DualLoss);if(!s.Funds.Chip||!s.Funds.Chip.LockCount)s.Funds.Chip=clone(meta.settings.Funds.Chip);return s}
function fundThreshold(capital,percent) {
  return Math.round(capital*percent/100);
}

function normalizeNewFund(f){
  if(!Number.isInteger(f.SnowRounds)||f.SnowRounds<1||f.SnowRounds>50)f.SnowRounds=4;
  if(![2,3,4].includes(f.SnowMultiple))f.SnowMultiple=2;
  f.DrawEnabled=f.DrawEnabled===1?1:0;
  if(!Number.isInteger(f.DrawPct)||f.DrawPct<1||f.DrawPct>100)f.DrawPct=15;
}
function snowConfig(f){return {capital:f.Capital,min:f.Min,max:f.Max,rounds:f.SnowRounds,multiple:f.SnowMultiple}}
function validateSnow(f){
  const plan=SkyEyeV155.plan(snowConfig(f));
  if(!plan.valid)throw Error('起注或末關超出投注金額限制，請調整操作金、關數或最低／最高投注金額。');
  if(f.Direction===84)throw Error('#29 僅支援莊、閒主注。');
  if(plan.base>f.Stop)throw Error('首注超過停損金額。');
  f.Flat=plan.base;
  return plan;
}
function restoreFundPercents(fund) {
  normalizeNewFund(fund);
  for(const [key,amountKey,max] of [['TargetPct','Target',Number.MAX_SAFE_INTEGER],['StopPct','Stop',100]]){
    const fallback=factoryFundPercents[key];
    let percent=fund[key];
    if(!Object.hasOwn(fund,key) && Number.isSafeInteger(fund.Capital) && fund.Capital>0){
      const amount=fund[amountKey];
      const recovered=Math.round(100*amount/fund.Capital);
      if(amount===fundThreshold(fund.Capital,fallback))percent=fallback;
      else if(fundThreshold(fund.Capital,recovered)===amount)percent=recovered;
    }
    fund[key]=Number.isSafeInteger(percent)&&percent>=1&&percent<=max?percent:fallback;
    fund[amountKey]=fundThreshold(fund.Capital,fund[key]);
  }
}

function validate(s){if(!s||!s.Funds||!Array.isArray(s.Keys))throw Error('設定格式錯誤');normalize(s);restoreFundPercents(s.Funds);if(s.Funds.Kind==='snow29')validateSnow(s.Funds);call('validate',{Settings:s});return s}
try {
  const raw=localStorage.getItem(KEY);
  if(raw){
    const saved=JSON.parse(raw);
    const validRoad=typeof saved.Sequence==='string' && /^[BPT]{0,400}$/.test(saved.Sequence);
    if(validRoad) {
      state={...state,Twin:false,TwinOnly:false,...saved,Settings:state.Settings};
      state.LegacyShoe=!!state.Sequence&&(saved.LegacyShoe===true||!saved.Settings?.SideRules);
    }
    else note('舊牌路無法讀取');
    if(validRoad && !(saved.SideVersion>=143) && state.Sequence && !state.LegacyShoe && Array.isArray(saved.Settings?.SideRules)){
      state.Pre143={until:state.Sequence.length,rules:clone(saved.Settings.SideRules)};
    }
    if(validRoad && state.Sequence && !saved.Settings?.Plays)state.BeforePlays=state.Sequence.length;
    if(validRoad && saved.SideVersion===143 && state.Sequence && !state.LegacyShoe && Array.isArray(saved.Settings?.SideRules)){
      state.Pre144={until:state.Sequence.length,rules:clone(saved.Settings.SideRules)};
    }
    if(validRoad && saved.Sequence && !(saved.SideVersion>=152)){
      state.Pre152={until:saved.Sequence.length,mode:saved.Settings?.SideMode||'steps'};
    }
    try {state.Settings=validate(saved.Settings);}
    catch(error) {note('舊設定無法讀取：'+error.message);}
    delete state.Archives;
  }
} catch(error) {note('本機資料無法讀取：'+error.message);}
state.SideVersion=152;
if(state.ShoeOwner&&state.ShoeOwner!==scope){
 state.Sequence='';state.Pairs=[];state.SixKnown=[];state.Points=[];
 for(const k of ['ShoeID','Pre152','Pre144','Pre143','BeforePlays','LegacyShoe','TwinRisk','Twin','TwinOnly','PriorOptions'])delete state[k];
 state.Twin=state.TwinOnly=true;
}
state.ShoeOwner=scope;
state.ShoeID ||= crypto.randomUUID();
state.TwinRisk={...SkyTwin.defaults,...state.TwinRisk};
// V154 held the old strategy selection in the active options even during simulation.
const migrateTwin=!!state.TwinOnly;
if(state.TwinOnly){
  if(Object.values(state.Settings.PatternOptions||{}).some(Boolean))state.PriorOptions=clone(state.Settings.PatternOptions);
  state.Settings.PatternOptions=dormantOptions();
  state.Twin=true;
  state.Combo=factoryCombo;
}
state.TwinOnly=false;
normalize(state.Settings);
try{if(!localStorage.getItem(KEY)){const prev=JSON.parse(localStorage.getItem('skyeye.web.v010')||'null');if(prev&&typeof prev.seq==='string'&&/^[BPT]{0,400}$/.test(prev.seq)){state.Twin=state.TwinOnly=false;state.Settings.PatternOptions=conventionalOptions();state.Sequence=prev.seq;state.Theme=prev.theme==='light'?'light':'dark';note('已保留當前舊網頁牌局。')}}}catch(e){note('舊網頁資料未移轉')}
state.Points = Array.from({length: state.Sequence.length}, (_, i) => {
  const point = Array.isArray(state.Points) ? state.Points[i] : null;
  return Number.isInteger(point) && point >= 0 && point <= 9 ? point : null;
});
state.Pairs = Array.from({length:state.Sequence.length}, (_,i) => {
  const value = state.Pairs?.[i];
  return Number.isInteger(value) && value >= 0 && value <= 3 ? value : null;
});
state.SixKnown=Array.from(state.Sequence,(s,i)=>s!=='B'||state.Points[i]!=null||state.SixKnown?.[i]===true);
let pendingPairs = 0;
function pairText(mask) { return ['','莊對','閒對','莊對＋閒對'][mask] || ''; }
function renderPairInput() {
  document.querySelectorAll('[data-pair]').forEach(button =>
    button.setAttribute('aria-pressed', String(Boolean(pendingPairs & Number(button.dataset.pair)))));
}
document.querySelectorAll('[data-pair]').forEach(button => {
  button.onclick = () => { pendingPairs ^= Number(button.dataset.pair); renderPairInput(); };
});
function patternOptions(settings) {
  const options={graphics:true, majority:false, first:false, formation:false, triPower:false, operator:false, treasures:false, ...settings.PatternOptions};
  options.twin=!!state.Twin&&!['graphics','majority','first','formation','triPower','operator'].some(k=>options[k]);
  return options;
}
function pairRank(pairs) {
  const count = bit => pairs.filter(value => value !== null && (value & bit)).length;
  const banker = count(1), player = count(2);
  return banker === player ? '莊對 = 閒對' : banker > player ? '莊對 > 閒對' : '閒對 > 莊對';
}
const treasureStart = 2;

function treasureCompletion(at) {
  const marks=[];
  for(let x=-4;x<=0;x++) {
    for(let y=-5;y<=5;y++) {
      if(at(x,y)===true)marks.push([x,y]);
    }
  }
  const has=(x,y)=>at(x,y)===true;
  const lengthSquared=([x,y])=>x*x+y*y;
  const equalSides=(a,b,c)=>lengthSquared(a)===lengthSquared(b)
    || lengthSquared(a)===lengthSquared(c) || lengthSquared(b)===lengthSquared(c);
  let triangle=false, rectangle=false, parallelogram=false, stairs=false;
  for(const [i,a] of marks.entries()) {
    const [x,y]=a;
    for(const b of marks.slice(i+1)) {
      const [u,v]=b, cross=x*v-y*u;
      if(cross===0)continue;
      triangle ||= equalSides(a,b,[u-x,v-y]);
      if(!has(x+u,y+v))continue;
      if(x*u+y*v===0)rectangle=true;
      else parallelogram=true;
    }
  }
  for(const dy of [-1,1]){
    stairs ||= [[-1,0],[-1,dy],[-2,dy],[-2,2*dy]].every(([x,y])=>has(x,y));
  }
  return [
    [rectangle,'長方形缺角'],[parallelogram,'平行四邊形缺角'],
    [triangle,'等腰三角形缺角'],[stairs,'階梯']
  ].filter(([matched])=>matched).map(([,label])=>label);
}

function treasurePatterns(marks,priorRules=false,oldDiagonal=priorRules) {
  const follow=!priorRules && marks.length>=2 && marks.at(-1)===true && marks.at(-2)===true;
  if(marks.length<4)return follow?['直向連線・跟龍']:[];
  const rowCount=6, next=marks.length;
  const column=Math.floor(next/rowCount), row=next%rowCount;
  function at(c,r) {
    if(c<0||r<0||r>=rowCount) return undefined;
    return marks[c*rowCount+r];
  }
  const matches=[];
  function line(name,dc,dr,pattern,allowLonger=false) {
    const behind=distance=>at(column+dc*distance,row+dr*distance);
    if(pattern.every((mark,i)=>behind(i+1)===mark) && (allowLonger || behind(pattern.length+1)!==pattern.at(-1)))
      matches.push(name);
  }
  line('橫向雙點',-1,0,[true,true]);
  if(follow)matches.push('直向連線・跟龍');
  if(priorRules)line('直向連線',0,-1,[true,true,true]);
  for(const [name,dr] of [['右上',1],['右下',-1]]) {
    if(oldDiagonal){
      line(name+'對角雙點',-1,dr,[true,true]);
      line(name+'斜線',-1,dr,[true,true,true],true);
    }else line(name+'斜向連線・跟龍',-1,dr,[true,true],true);
  }
  for(const [name,dc,dr] of [['橫向',-1,0],['直向',0,-1],['右上斜',-1,1],['右下斜',-1,-1]]) {
    line(name+'單跳',dc,dr,[false,true,false,true]);
    line(name+'雙跳',dc,dr,[false,false,true,true]);
  }
  if(priorRules && next>=4 && marks.slice(next-4).every(mark=>mark===true) && marks[next-5]!==true)
    matches.push('長龍');
  if(at(column-1,row)===true && at(column,row-1)===true && at(column-1,row-1)===false)
    matches.push('鄰近格');
  const previous=Array.from({length:rowCount},(_,r)=>at(column-1,r));
  const before=Array.from({length:rowCount},(_,r)=>at(column-2,r));
  function repeated(label, template) {
    if(template.every(mark=>typeof mark==='boolean') && template.filter(Boolean).length>=2 &&
       before.every((mark,r)=>mark===template[r]) && row===template.indexOf(true)) matches.push(label);
  }
  repeated('整列重複',previous);
  repeated('鏡像排列',[...previous].reverse());
  return [...new Set([...matches,...treasureCompletion((x,y)=>at(column+x,row+y))])];
}

const sideLabels=['和局','對子','幸運6'];

function newSides(){return [[...sideNames],['直向連線・跟龍','斜向連線・跟龍','長方形缺角'],[...sideNames]]}
function sideGroup(n){
  if(n.endsWith('斜向連線・跟龍'))return '斜向連線・跟龍';
  if(n.endsWith('對角雙點'))return '對角雙點';
  for(const key of ['單跳','雙跳','斜線'])if(n.endsWith(key))return key;
  return n;
}
function liveState(){return state}
function sideMarks(seq,pairs,points,state=liveState()){
  return [Array.from(seq,x=>x==='T'),Array.from(seq,(_,i)=>Number.isInteger(pairs[i])?pairs[i]>0:undefined),
    Array.from(seq,(x,i)=>x!=='B'?false:points[i]==null&&!state.SixKnown[i]?undefined:points[i]===6)];
}
function readSignals(marks,i,selected,previous=false,oldDiagonal=previous){
  const patterns=marks.map((a,k)=>i<treasureStart?[]:treasurePatterns(a.slice(0,i),previous,oldDiagonal).filter(n=>!selected||selected[k].includes(sideGroup(n))));
  return {tie:!!patterns[0].length,pair:!!patterns[1].length,lucky:!!patterns[2].length,patterns};
}
function sideStats(state=liveState()){
  const marks=sideMarks(state.Sequence,state.Pairs,state.Points,state);
  const stats=sideLabels.map(()=>Object.fromEntries(sideNames.map(n=>[n,[0,0]])));
  for(let i=treasureStart;i<state.Sequence.length;i++){
    readSignals(marks,i).patterns.forEach((list,k)=>{
      if(marks[k][i]===undefined)return;
      for(const n of new Set(list.map(sideGroup)))stats[k][n][marks[k][i]?0:1]++;
    });
  }
  return stats;
}
// Rows run from top to bottom. A plus is the next cell, not a settled result.
const sideExamples={
  '橫向雙點':['同一橫排連續兩格出現。','oo+'],
  '直向連線・跟龍':['連續兩局出現，從下一局起持續提示。跨欄延續，未出現即停止。','o/o/+','o/o/o/o/+'],
  '斜向連線・跟龍':['沿右上或右下連續兩格後，提示同方向下一格，直到中斷或到達邊界。','o../.o./..+','...+/..o./.o../o...'],
  '單跳':['沿同一方向，出現一格、空一格，重複兩次。','o.o.+'],
  '雙跳':['沿同一方向，連續出現兩格後空兩格。','oo..+'],
  '鄰近格':['上方與左方出現，左上方未出現。','.o/o+'],
  '長方形缺角':['已有三個角，下一格可補成長方形。','o.o/o.+'],
  '平行四邊形缺角':['已有三個角，下一格可補成斜向平行四邊形。','o.o./.o.+'],
  '等腰三角形缺角':['兩個已知點與下一格可構成等腰三角形。','.o./.../o.+'],
  '階梯':['四個點排成階梯，下一格接續一階。','o../oo./.o+','.o+/oo./o..'],
  '整列重複':['前兩欄完全相同，至少出現兩次，檢查首個出現位置。','.../oo+/.../oo./.../...'],
  '鏡像排列':['前兩欄上下鏡像，至少出現兩次，檢查對應首格。','o.+/.o./.../.../o../.o.']
};
function sideDiagram(code,k){
  const rows=code.split('/'),unit=21,w=rows[0].length*unit,h=rows.length*unit;
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 '+w+' '+h);
  svg.setAttribute('width',w);svg.setAttribute('height',h);svg.setAttribute('aria-hidden','true');
  const add=(tag,attrs)=>{
    const shape=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))shape.setAttribute(key,value);
    svg.append(shape);return shape;
  };
  rows.forEach((row,y)=>Array.from(row).forEach((ch,x)=>{
    const cx=(x+.5)*unit,cy=(y+.5)*unit;
    add('rect',{x:x*unit+.5,y:y*unit+.5,width:20,height:20,stroke:'var(--line)',fill:'var(--inner)'});
    if(ch==='.')return;
    const next=ch==='+',color=['#268661','#467ac5','#c9404d'][k];
    add('circle',{cx,cy,r:8,fill:next?'none':color,stroke:next?'var(--gold)':color,'stroke-dasharray':next?'3 2':'none','stroke-width':next?1.7:1});
    add('text',{x:cx,y:cy+3.7,'text-anchor':'middle','font-size':k===2?13:11,'font-weight':700,fill:next?'var(--gold)':'white'}).textContent=next?'?':['和','對','6'][k];
  }));
  return svg;
}
let sideTab=0;
function miniHelp(title,body){
  const detail=el('details',null,'mini-help');
  detail.append(el('summary',title),el('div',body));
  return detail;
}
function drawSideGrid(){
  const stats=sideStats(),grid=$('sideGrid'),tabs=$('sideTabs');
  grid.replaceChildren();tabs.replaceChildren();
  const groups=[],buttons=[];
  function refresh(){
    $('sideTotal').textContent='已勾選 '+draft.SideRules.reduce((sum,a)=>sum+a.length,0)+'/'+(sideNames.length*3)+' 項';
    groups.forEach((group,k)=>{
      group.hidden=sideTab!==k;
      buttons[k].classList.toggle('active',sideTab===k);
      buttons[k].setAttribute('aria-pressed',String(sideTab===k));
      $('sideCount'+k).textContent=draft.SideRules[k].length+'/'+sideNames.length;
      for(const box of group.querySelectorAll('input')){
        box.checked=$('patternTreasures').checked&&draft.SideRules[k].includes(box.value);
        box.closest('.rule').classList.toggle('selected',box.checked);
      }
    });
    const missing=sideLabels.filter((_,k)=>!draft.SideRules[k].length);
    $('sideWarning').hidden=!missing.length||!$('patternTreasures').checked;
    $('sideWarning').textContent=missing.join('、')+' 未選圖形。請各選至少一項，或恢復三寶預設。';
  }
  function chooseSide(all,checked){
    draft.SideRules=draft.SideRules.map((a,k)=>(all||sideTab===k)?(checked?[...sideNames]:[]):a);
    refresh();saveDraft('strategy');
  }
  sideLabels.forEach((title,k)=>{
    const btn=el('button',title+' '),count=el('span');
    count.id='sideCount'+k;btn.type='button';btn.id='sideTab'+k;btn.append(count);
    btn.onclick=()=>{sideTab=k;refresh()};
    buttons.push(btn);tabs.append(btn);
    const group=el('div',null,'cards');group.setAttribute('aria-label',title+'圖形');
    groups.push(group);grid.append(group);
    for(const n of sideNames){
      const card=el('article',null,'rule'),choice=el('label',null,'sideChoice'),top=el('span',null,'ruletop'),box=el('input');
      const [w,l]=stats[k][n],[caption,...samples]=sideExamples[n];
      box.type='checkbox';box.dataset.k=k;box.value=n;box.setAttribute('aria-label',title+' '+n);
      box.onchange=()=>{
        draft.SideRules[k]=Array.from(group.querySelectorAll('input:checked'),x=>x.value);
        refresh();saveDraft('strategy');
      };
      const metric='中 '+w+'｜掛 '+l+'｜'+(w+l?(100*w/(w+l)).toFixed(1)+'%':'—');
      top.append(box,el('strong',n),el('small',metric));
      const pictures=el('span',null,'sidePictures');
      pictures.append(...samples.map(code=>sideDiagram(code,k)));
      choice.append(top,pictures);card.append(choice,miniHelp('圖形說明',caption));group.append(card);
    }
  });
  $('sideAll').onclick=()=>chooseSide(true,true);
  $('sideNone').onclick=()=>chooseSide(true,false);
  $('sideCatAll').onclick=()=>chooseSide(false,true);
  $('sideCatNone').onclick=()=>chooseSide(false,false);
  $('patternTreasures').onchange=()=>{updatePatternView();refresh()};
  const describeMode=()=>{
    $('replayAlert').hidden=!state.Sequence.length||draft.SideMode===state.Settings.SideMode;
    $('modeHelp').open=false;
    $('sideHint').textContent=({
      profit:'所有籌碼法共用，主注關數、倍數或個別策略暫停不影響副注比例。當前輸贏扣除鎖利與本局主注後，和局取 5%（最低 100）、莊閒對各 2.5%（各最低 50）、幸運6 取 3%（最低 50，固定 1:12）。每項向下取整至 50，不足門檻只提示。單選同樣不使用本金，零獲利無副注。不追注，主注仍依籌碼設定。',
      observe:'僅統計與提示，不計入配注或輸贏。'
    })[draft.SideMode];
  };
  $('sideMode').value=draft.SideMode;describeMode();
  $('sideMode').onchange=()=>{draft.SideMode=$('sideMode').value;describeMode();saveDraft('strategy')};
  $('sideReset').onclick=()=>{draft.SideRules=newSides();draft.SideMode=$('sideMode').value='profit';describeMode();refresh();saveDraft('strategy')};
  $('sideLegacy').hidden=!state.LegacyShoe;
  refresh();
}
function sideSelectionValid(){
  if(!$('patternTreasures').checked)return true;
  const k=draft.SideRules.findIndex(a=>!a.length);
  if(k<0)return true;
  $('sideSettings').open=true;
  $('sideTab'+k).click();
  $('sideWarning').scrollIntoView({block:'center'});
  return false;
}
function emptySide(){return {tie:0,bankerPair:0,playerPair:0,lucky:0}}
function sideTotal(a){return a.tie+a.bankerPair+a.playerPair+(a.lucky||0)}
// Preserve the former calculations solely to replay already recorded rounds.
function previousProfitQuote(signal,quote,config){
  const f=quote.State,options=patternOptions(state.Settings);
  const solo=!SkyEyeVotes.strategies.some(([k])=>k!=='treasures'&&options[k]);
  const main=Number(String(quote.Stake).replaceAll(',',''));
  const unlocked=f.PNL-(f.Locked||0),profit=Math.max(0,unlocked);
  if(!options.treasures||f.Paused||(!solo&&!profit)||!Number.isFinite(main))return emptySide();
  // Monetary state is cents, while stake limits and returned quotes are whole units.
  const room=Math.min(config.Capital*100+unlocked,config.Stop*100+f.PNL)-main*100;
  if(!(room>0)||(config.Target>0&&f.PNL>=config.Target*100))return emptySide();
  const floor50=n=>Math.floor(n/50)*50;
  function amount(basisPoints,minimum){
    const low=Math.ceil(Math.max(config.Min||0,minimum)/50)*50;
    const high=floor50(config.Max||Number.MAX_SAFE_INTEGER);
    if(high<low)return 0;
    return Math.min(high,Math.max(low,Math.floor(profit*basisPoints/50000000)*50));
  }
  const a=emptySide();
  if(signal.tie)a.tie=amount(500,100);
  if(signal.pair)a.bankerPair=a.playerPair=amount(250,50);
  if(signal.lucky&&allowLuckySix(quote)){
    // 3% of cents, rounded down to a multiple of 50 units.
    a.lucky=amount(300,50);
  }
  const cost=sideTotal(a)*100;
  return cost>room||(!solo&&cost>profit)?emptySide():a;
}
// Account values in cents. The same balance is used for the display and replay.
function remainingProfit(quote){
  const main=Number(String(quote.Stake).replaceAll(',',''));
  const {PNL,Locked=0}=quote.State;
  if(![PNL,Locked,main].every(Number.isFinite)||main<0||Locked<0)return 0;
  return Math.max(0,PNL-Locked-Math.round(main*100));
}
// No main strategy, progression or previous side results enter this calculation.
function proportionalSides(signal,profit){
  const a=emptySide();
  if(!Number.isSafeInteger(profit)||profit<=0)return a;
  function stake(bps,min){
    const n=Math.floor(profit*bps/50000000)*50;
    return n>=min?n:0;
  }
  if(signal.tie)a.tie=stake(500,100);
  if(signal.pair)a.bankerPair=a.playerPair=stake(250,50);
  if(signal.lucky)a.lucky=stake(300,50);
  return sideTotal(a)*100<=profit?a:emptySide();
}
function sideQuote(signal,quote,{Target,Stop,Min,Max}){
  if(state.Settings.SideMode!=='profit'||!patternOptions(state.Settings).treasures)return emptySide();
  const {PNL}=quote.State;
  if((Target>0&&PNL>=Target*100)||(Stop>0&&PNL<=-Stop*100))return emptySide();
  const eligible={...signal,lucky:signal.lucky&&allowLuckySix(quote)};
  const a=proportionalSides(eligible,remainingProfit(quote));
  // Apply table limits only after allocating the independent amounts. Never round up.
  const ceiling=Math.floor((Max??Number.MAX_SAFE_INTEGER)/50)*50;
  for(const k of Object.keys(a)){
    const amount=Math.min(a[k],ceiling);
    a[k]=amount>=Math.max(Min||0,k==='tie'?100:50)?amount:0;
  }
  return a;
}
function stepQuote(signal,quote,config,next){
  const amounts=emptySide(),f=quote.State;
  if(f.Paused)return amounts;
  const main=Number(String(quote.Stake).replaceAll(',',''));
  const min=Math.max(50,config.Min||0),cap=Math.floor(Math.min(config.Max||1000,1000)/50)*50;
  const room=Math.max(0,Math.floor(Math.min(config.Capital*100+f.PNL-f.Locked,config.Stop*100+f.PNL)/100)-main);
  if(signal.tie&&[66,80].includes(quote.ActualSide)&&main>0){
    const value=Math.min(cap,next.tie);
    if(value>=min&&value<=main&&value<=room)amounts.tie=value;
  }
  const pair=Math.min(cap,next.pair);
  if(signal.pair&&amounts.tie>=100&&pair>=min&&2*pair+amounts.tie<=room)
    amounts.bankerPair=amounts.playerPair=pair;
  return amounts;
}
function advanceSteps(next,amounts,result,mask){
  if(amounts.tie)next.tie=result===84?50:amounts.tie+50;
  if(amounts.bankerPair&&Number.isInteger(mask))next.pair=mask?50:amounts.bankerPair+50;
}

function treasureQuote(signal, quote, config) {
  const amounts={tie:0,bankerPair:0,playerPair:0};
  const fund=quote.State;
  if(fund.Paused) return amounts;
  const pending=Number(quote.Stake.replaceAll(',',''));
  const profit=Math.max(0,fund.PNL-fund.Locked);
  let room=Math.max(0,Math.floor(Math.min(
    profit, config.Capital*100+fund.PNL-fund.Locked,config.Stop*100+fund.PNL
  )/100-pending));
  const [min,max]=fund.PNL>config.Capital*80?[150,3000]:[50,1000];
  const roundStake=limit=>Math.floor(Math.min(limit,max)/100)*100;
  const exactProfit=fund.PNL===100000;
  if(signal.tie && (quote.ActualSide===66 || quote.ActualSide===80) && pending>0) {
    const stake=roundStake(Math.min(exactProfit?50:profit/1000,room,pending));
    if(stake>=min) {amounts.tie=stake;room-=stake;}
  }
  if(signal.pair) {
    const stake=roundStake(Math.min(exactProfit?20:profit/2500,room/2));
    if(stake>=min) amounts.bankerPair=amounts.playerPair=stake;
  }
  return amounts;
}

function settleTreasureRound(amounts,result,pairMask,six) {
  const outcomes=[
    ['和注',amounts.tie,result===84,8],
    ['莊對',amounts.bankerPair,Number.isInteger(pairMask)?Boolean(pairMask&1):null,11],
    ['閒對',amounts.playerPair,Number.isInteger(pairMask)?Boolean(pairMask&2):null,11],
    ['幸運6',amounts.lucky,result!==66?false:six??null,12]
  ];
  return outcomes.filter(([,amount])=>amount>0).map(([label,amount,hit,payout])=>({
    label,amount,delta:hit===null?null:amount*100*(hit?payout:-1)
  }));
}

function settleTreasureBets(sequence,pairs,config,quote,fundStateAt) {
  const settlements=new Map(),next={tie:50,pair:50};
  const marks=sideMarks(sequence,pairs,state.Points);
  let mainPNL=0, sidePNL=0, turnover=0, peak=0, drawdown=0;
  for(const [index,row] of (quote.Rows||[]).entries()){
    if(index>=treasureStart){
      const prefix=sequence.slice(0,index);
      const prior=index<state.Pre143?.until;
      const priorDiagonal=index<state.Pre144?.until;
      const signal=readSignals(marks,index,state.LegacyShoe?null:prior?state.Pre143.rules:priorDiagonal?state.Pre144.rules:state.Settings.SideRules,
        !!state.LegacyShoe||prior,!!state.LegacyShoe||prior||priorDiagonal);
      if(signal.pair || signal.tie || (signal.lucky)){
        const opening={Stake:String(row.Stake),ActualSide:row.Side,
          State:{...fundStateAt(prefix),PNL:mainPNL+sidePNL}};
        const old=index<state.Pre152?.until;
        let stakes;
        if(!old)stakes=sideQuote(signal,opening,config);
        else if(state.LegacyShoe)stakes=treasureQuote(signal,opening,config);
        else if(state.Pre152.mode==='steps'){
          stakes=stepQuote(signal,opening,config,next);
          advanceSteps(next,stakes,row.Result,pairs[index]);
        }else stakes=state.Pre152.mode==='profit'?previousProfitQuote(signal,opening,config):emptySide();
        const bets=settleTreasureRound(stakes,row.Result,pairs[index],marks[2][index]);
        if(bets.length){
          settlements.set(row.N,bets);
          for(const bet of bets){
            sidePNL+=bet.delta??0;
            turnover+=bet.amount*100;
          }
        }
      }
    }
    mainPNL+=row.Delta;
    const pnl=mainPNL+sidePNL;
    peak=Math.max(peak,pnl);
    drawdown=Math.max(drawdown,peak-pnl);
  }
  return {settlements,next,delta:sidePNL,turnover,drawdown};
}

function renderRoundAmount(quote, amounts, fixedDirection) {
  const main = Number(quote.Stake.replaceAll(',', ''));
  const total = main + sideTotal(amounts);
  const parts = [];
  if (main) parts.push((fixedDirection ? '固定 ' : '') + name(quote.ActualSide) + ' ' + formatUnits.format(main));
  for (const [label, amount] of [['和', amounts.tie], ['莊對', amounts.bankerPair], ['閒對', amounts.playerPair], ['幸運6', amounts.lucky]]) {
    if (amount) parts.push(label + ' ' + formatUnits.format(amount));
  }
  $('stake').textContent = formatUnits.format(total);
  $('actualDirection').textContent = total
    ? parts.join('｜')
    : quote.State.Paused || (quote.ActualSide?'未達配注條件':'');
}

function allowLuckySix(quote){return quote.ActualSide!==80}
function currentSideAmounts(sequence,pairs,quote,settings){
  if(!patternOptions(settings).treasures)return emptySide();
  const signal=readSignals(sideMarks(sequence,pairs,state.Points),sequence.length,state.LegacyShoe?null:settings.SideRules,!!state.LegacyShoe);
  if(state.LegacyShoe||!allowLuckySix(quote))signal.lucky=false;
  return sideQuote(signal,quote,settings.Funds);
}
function renderTreasureSignal(sequence,pairs,quote,settings,next,overrideAmounts) {
  const ball=$('treasureDirection'), details=$('treasureQuote');
  const active=patternOptions(settings).treasures;
  const signal=readSignals(sideMarks(sequence,pairs,state.Points),sequence.length,state.LegacyShoe?null:settings.SideRules,!!state.LegacyShoe);
  if(state.LegacyShoe||!allowLuckySix(quote)){signal.patterns[2]=[];signal.lucky=false}
  const {tie,pair,lucky,patterns}=signal;
  const amounts=overrideAmounts??(!active?emptySide():sideQuote(signal,quote,settings.Funds));
  const title=[tie&&pair?'三寶':tie?'和':pair?'對子':'',lucky?'幸運6':''].filter(Boolean).join('＋');
  ball.hidden=!active||!title;
  ball.textContent=title;
  ball.classList.toggle('treasure-ball-compact',title.length>1);
  ball.classList.toggle('multiSix',title.length>3);
  const extras=[];
  if(active)patterns.forEach((list,k)=>{
    const only=![amounts.tie,amounts.bankerPair,amounts.lucky][k];
    for(const pattern of list)extras.push({full:sideLabels[k]+'・'+pattern,only});
  });
  const notes=[];
  if(active&&settings.SideMode==='profit'){
    const remaining=remainingProfit(quote);
    notes.push('扣除主注後剩餘獲利 '+formatUnits.format(Math.floor(remaining/100)));
    if(title&&!sideTotal(amounts))notes.push('僅提示，未配注');
  }
  if(active&&state.LegacyShoe)notes.push('本靴沿用舊圖形，新靴切換');
  details.hidden=!notes.length;
  details.textContent=notes.join('｜');
  return {amounts,extras};
}

function save(){try{delete state.Archives;localStorage.setItem(KEY,JSON.stringify(state));const legacy=localStorage.getItem('skyeye.web.v010');if(legacy){try{const p=JSON.parse(legacy);if(p&&typeof p==='object'&&(Object.prototype.hasOwnProperty.call(p,'archives')||p.seq)){delete p.archives;p.seq='';localStorage.setItem('skyeye.web.v010',JSON.stringify(p))}}catch(e){/* preserve unreadable legacy data */}}$('storageStatus').textContent='｜本機保存';return true}catch(e){$('storageStatus').textContent='｜保存失敗';note('本機保存失敗');return false}}
const roadnames=['棋盤路','大路','大眼仔','小路','曱甴路'];for(let [i,n] of roadnames.entries()){let p=el('article',null,'road'),r=el('div',null,'roadscroll');r.id='road'+i;p.append(el('h2',n),r);$('roads').append(p)}
function svgRoad(cells,kind,cols,rows=6,mini=false){const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg'),step=20;cols=Math.max(cols||1,...(cells||[]).map(c=>c.C+1));rows=Math.max(rows||1,...(cells||[]).map(c=>c.R+1));svg.setAttribute('viewBox',`0 0 ${cols*step} ${rows*step}`);svg.setAttribute('width',cols*step);svg.setAttribute('height',rows*step);const n=(tag,a)=>{let x=document.createElementNS(NS,tag);for(let [k,v] of Object.entries(a))x.setAttribute(k,v);svg.append(x);return x};for(let i=0;i<=cols;i++)n('line',{x1:i*step,x2:i*step,y1:0,y2:rows*step,stroke:'var(--line)','stroke-width':.75});for(let j=0;j<=rows;j++)n('line',{x1:0,x2:cols*step,y1:j*step,y2:j*step,stroke:'var(--line)','stroke-width':.75});for(let c of cells||[]){if(![66,80,84,82,85].includes(c.V))continue;let x=c.C*step+10,y=c.R*step+10,cl=[66,82].includes(c.V)?'#d64c58':c.V===84?'#37a97b':'#4b8bd8',opacity=c.Future?.5:1;if(kind===4)n('line',{x1:x-7,y1:y+7,x2:x+7,y2:y-7,stroke:cl,'stroke-width':2,opacity});else n('circle',{cx:x,cy:y,r:7.5,stroke:cl,fill:kind===0||kind===3?cl:'none','stroke-width':1.7,opacity,'stroke-dasharray':c.Future?'3 2':'none'});if(kind===0&&!mini){
  const pair=state.Pairs[c.C*6+c.R];
  if(pair&1)n('circle',{cx:x-6,cy:y-6,r:2,fill:'#e7757c',stroke:'#fff','stroke-width':.5});
  if(pair&2)n('circle',{cx:x+6,cy:y+6,r:2,fill:'#81b4ff',stroke:'#fff','stroke-width':.5});
  n('text',{x,y:y+3.4,'text-anchor':'middle','font-size':9,'font-weight':700,fill:'#fff',opacity}).textContent=c.V===66&&state.Points[c.C*6+c.R]===6?'6':name(c.V);
}if(c.Ties){n('line',{x1:x-7,y1:y+7,x2:x+7,y2:y-7,stroke:'#37a97b','stroke-width':2});if(c.Ties>1)n('text',{x:x+4,y:y-3,'font-size':8,fill:'var(--text)'}).textContent=c.Ties}}return svg}
function setRows(id,lines){let box=$(id);box.replaceChildren(...(lines.length?lines:['—']).map(t=>el('div',t,'row')))}
function signalDetails(votes,decision,notices){
  const rows=[];
  for(const vote of votes){
    if(vote.key!=='graphics'){rows.push(vote);continue}
    const detail=new Map();
    function add(road,pattern,suffix=''){
      const label='圖形判斷-'+road+'-'+pattern+suffix;
      detail.set(label,{Side:vote.Side,Source:label});
    }
    for(const s of decision.Signals||[]){
      if(s.Side!==vote.Side)continue;
      const dragon=dragonPairs.some(pair=>pair.includes(s.Source+'/'+s.ID));
      add(s.Source==='棋盤幾何'?'棋盤路':s.Source,dragon?'長龍':s.Name);
    }
    for(const n of notices)if(n.target===String.fromCharCode(vote.Side))
      add(n.source,n.title,'（'+n.turn+'/'+n.total+'）');
    if(detail.size)rows.push(...detail.values());else rows.push(vote);
  }
  return rows;
}
function compactSignal(label){
  return label.replace(/^圖形判斷-/,'圖-').replace('大眼仔-','大眼-').replace('曱甴路-','曱甴-')
    .replace('棋盤路-','棋盤-').replace('內褲圖形','內褲').replace('樓梯接單雙走圖','樓梯單雙')
    .replace(/（(\d+)\/\d+）$/,'$1').replace(/^三株路・(.+)法$/,'三株-$1')
    .replace(/^天眼\s*操盤手$/,'操盤手').replace('平行四邊形缺角','平行缺角')
    .replace('等腰三角形缺角','等腰缺角').replace('長方形缺角','矩形缺角')
    .replace('直向連線・跟龍','直向跟龍').replace('斜向連線・跟龍','斜向跟龍')
    .replace(/^和局・/,'和-').replace(/^對子・/,'對-').replace(/^幸運6・/,'幸6-');
}
function setSignalRows(signals,extras){
  const box=$('signals'), titles=['閒','莊','和・對・幸6'];
  const cols=[80,66].map(side=>signals.filter(v=>v.Side===side)
    .map(v=>({full:v.Name?v.Source+'・'+v.Name:v.Source})));
  cols.push(extras);
  const head=el('div',null,'signal-row signal-head');
  for(const title of titles)head.append(el('strong',title,'signal-cell'));
  const rows=[head];
  for(let i=0;i<Math.max(3,...cols.map(c=>c.length));i++){
    const row=el('div',null,'signal-row');
    cols.forEach((col,k)=>{
      const item=col[i], cell=el('div',null,'signal-cell');
      if(item){
        const full=item.full+(item.only?'（僅訊號）':'');
        const short=compactSignal(item.full)+(item.only?'⁕':'');
        const button=el('button',short,'signal-label');
        button.type='button';button.title=full;
        button.setAttribute('aria-label',titles[k]+' '+full);
        button.setAttribute('aria-expanded','false');
        button.onclick=()=>{
          const open=button.getAttribute('aria-expanded')==='false';
          button.textContent=open?full:short;
          button.setAttribute('aria-expanded',String(open));
        };
        cell.append(button);
      }
      row.append(cell);
    });
    rows.push(row);
  }
  if(extras.some(e=>e.only))rows.push(el('div','⁕ 僅訊號，未配注','signal-key'));
  box.replaceChildren(...rows);box.scrollTop=0;
}
let warnedRoundLimit=0;
function checkRoundLimit(f,planned){const limit=Number(planned)||0;if(limit<=0||f.W+f.L<limit){warnedRoundLimit=0;return}if(warnedRoundLimit!==limit){warnedRoundLimit=limit;alert('警示：局數已達上限（'+limit+' 局）')}}
function renderStatus(rounds, decision, reason){
  const tone = decision.Side === 66 ? 'banker' : decision.Side === 80 ? 'player' : 'neutral';
  $('status').replaceChildren(
    `${rounds}局｜`,
    el('span', name(decision.Side), 'status-' + tone),
    '｜',
    el('span', `莊${decision.B}票`, 'status-banker'),
    '：',
    el('span', `閒${decision.P}票`, 'status-player'),
    reason?'｜'+reason:''
  );
}

let fundCoreLoading;
function loadFundCore() {
  if (!fundCoreLoading) fundCoreLoading = (async () => {
    const runtime = new Go();
    const response = await fetch('./fund-engine.wasm.gz?v=20261209-v105');
    if (!response.ok) throw Error('籌碼核心下載失敗');
    const wasm = response.body.pipeThrough(new DecompressionStream('gzip'));
    const {instance} = await WebAssembly.instantiate(await new Response(wasm).arrayBuffer(), runtime.importObject);
    runtime.run(instance).catch(console.error);
    if (!window.skyeyeFundCall) throw Error('籌碼核心啟動失敗');
  })().catch(error => {fundCoreLoading=null; throw error;});
  return fundCoreLoading;
}

const formatUnits = new Intl.NumberFormat('zh-TW', {maximumFractionDigits:0});
const deltaText = cents => (cents > 0 ? '+' : '') + formatUnits.format(Math.sign(cents)*Math.round(Math.abs(cents)/100));

function settledRows(rows,sideSettlements) {
  const history=[], ledger=[],twinRecords=state.Twin?SkyTwin.analyze(state.Sequence,true).records:[];
  for (const row of rows || []) {
    const round=String(row.N).padStart(3,'0');
    const pair=pairText(state.Pairs[row.N-1]);
    const side=row.Stake ? name(row.Side) : '觀望';
    const outcome=row.Result===66&&state.Points[row.N-1]===6?'莊（幸運6）':name(row.Result);
    const details=row.Stake ? `${row.Label} ${deltaText(row.Delta)}` : row.Label;
    const bets=sideSettlements?.get(row.N)||[];
    const breakdown=bets.map(bet=>`${bet.label} ${formatUnits.format(bet.amount)} ${bet.delta===null?'未結算':deltaText(bet.delta)}`);
    if(bets.length){
      const net=row.Delta+bets.reduce((sum,bet)=>sum+(bet.delta??0),0);
      breakdown.push((bets.some(bet=>bet.delta===null)?'已結算淨 ':'淨 ')+deltaText(net));
    }
    const sideDetails=breakdown.length?'｜'+breakdown.join('｜'):'';
    const sideResults=bets.map(b=>b.label+(b.delta===null?'未結算':b.delta>0?'中':'掛'));
    const twin=twinRecords[row.N-1];
    const twinText=twin?'｜分形訊號 '+twinRecordText(twin):'';
    history.push(`${round}局 ${side} → ${outcome}｜${row.Label}${pair?'｜'+pair:''}${sideResults.length?'｜'+sideResults.join('、'):''}${twinText}`);
    ledger.push(`${round} ${side}→${outcome}｜${details}${sideDetails}${pair?'｜'+pair:''}`);
  }
  return {history:history.reverse(),ledger:ledger.reverse()};
}

let quoteGeneration=0;
let voteCache={settings:null, graphics:new Map(),fundStates:new Map()};

async function graphForecasts(sequence,settings,generation,plays){
  const cache=voteCache.graphics, directions=[];
  for (let i=0;i<=sequence.length;i++){
    const prefix=sequence.slice(0,i);
    if(!cache.has(prefix)){
      if(cache.size>=500)cache.delete(cache.keys().next().value);
      cache.set(prefix,call('home',{Sequence:prefix,Settings:settings}).decision);
    }
    directions.push(playDecision(cache.get(prefix),plays.byRound[i],settings.Mode));
    if(i>0 && i%12===0){
      await new Promise(resolve=>setTimeout(resolve,0));
      if(generation!==quoteGeneration || $('home').hidden)return null;
    }
  }
  return i=>directions[i];
}

function readFundQuote(sequence,settings) {
  // Fixed directions bypass pattern votes, so start their fund replay after the opening rounds.
  const opening=settings.Funds.Direction?sequence.slice(0,SkyEyeVotes.openingRounds):'';
  const Sequence=sequence.slice(opening.length);
  const result=JSON.parse(window.skyeyeFundCall(JSON.stringify({Sequence,Settings:settings})));
  if(result.error)throw Error(result.error);
  if(!settings.Funds.Direction)return result;

  const observationRows=Array.from(opening,(outcome,index)=>({
    N:index+1,Side:0,Result:outcome.charCodeAt(0),Stake:0,Delta:0,PNL:0,Label:'起局觀望'
  }));
  result.Rows=[...observationRows,...(result.Rows||[]).map(row=>({...row,N:row.N+opening.length}))];
  result.State.Skip+=opening.length;
  if(sequence.length<SkyEyeVotes.openingRounds){
    result.Stake='0';
    result.ActualSide=0;
  }
  return result;
}

function replaySnowball(seq,rounds,settings,options){
  const f=settings.Funds,marks=options.treasures?sideMarks(seq,state.Pairs,state.Points):null;
  const directions=rounds.map((x,i)=>i<SkyEyeVotes.openingRounds?0:f.Direction||x.Side);
  return SkyEyeReplay.snow({sequence:seq,directions,config:snowConfig(f),drawPct:f.DrawEnabled?f.DrawPct:0,target:f.Target,stop:f.Stop,
    sideAt:(i,opening)=>{
      if(!marks)return {amounts:emptySide(),bets:[]};
      const prior=i<state.Pre143?.until,diagonal=i<state.Pre144?.until;
      const signal=readSignals(marks,i,state.LegacyShoe?null:prior?state.Pre143.rules:diagonal?state.Pre144.rules:settings.SideRules,!!state.LegacyShoe||prior,!!state.LegacyShoe||prior||diagonal);
      if(state.LegacyShoe||!allowLuckySix(opening))signal.lucky=false;
      const amounts=sideQuote(signal,opening,f);
      return {amounts,bets:i<seq.length?settleTreasureRound(amounts,seq.charCodeAt(i),state.Pairs[i],marks[2][i]):[]};
    }});
}
function guardNativeReplay(seq,replay,sideReplay,settings){
  const config=settings.Funds,raw=replay.fund;
  const opening={...raw,State:{...raw.State,PNL:raw.State.PNL+(sideReplay?.delta??0)}};
  const currentSide=currentSideAmounts(seq,state.Pairs,opening,settings);
  const draw=SkyEyeReplay.scan({capital:config.Capital,pct:config.DrawPct,rows:raw.Rows||[],settlements:sideReplay?.settlements,currentMain:raw.Stake,currentSide});
  if(!draw.reason)return {fund:raw,side:sideReplay,currentSide,draw};
  const cut=draw.cut;
  const prefix=cut===seq.length?raw:readFundQuote(seq.slice(0,cut),replay.settingsAt(cut));
  const rows=(raw.Rows||[]).slice(0,cut);
  for(let i=cut;i<seq.length;i++)rows.push({N:i+1,Side:0,Result:seq.charCodeAt(i),Stake:0,Delta:0,PNL:prefix.State.PNL,Label:draw.reason});
  let side=null;
  if(sideReplay){
    const settlements=new Map([...sideReplay.settlements].filter(([n])=>n<=cut));
    const bets=[...settlements.values()].flat();
    side={...sideReplay,settlements,delta:bets.reduce((s,b)=>s+(b.delta??0),0),turnover:bets.reduce((s,b)=>s+b.amount*100,0),drawdown:draw.maxGap};
  }
  const fund={...prefix,ActualSide:raw.ActualSide,Stake:'0',Rows:rows,State:{...prefix.State,Skip:prefix.State.Skip+seq.length-cut,Paused:draw.reason}};
  return {fund,side,currentSide:emptySide(),draw};
}

function renderTwin(){
  const active=!!state.Twin, f=SkyTwin.classify(state.Sequence), options=patternOptions(state.Settings);
  $('twInline').hidden=!active;
  $('twLive').hidden=!active;
  if(!active)return;
  const label=f.pick==='B'?'莊':f.pick==='P'?'閒':'觀望';
  const reason=f.grade==='待觀察'?'非和局 '+state.Sequence.replaceAll('T','').length+'/13':f.grade==='混沌'?'混沌，強弱未明':f.kind+' ・ '+f.grade;
  $('twCaption').textContent='分形孿生｜'+label+' ・ '+reason;
  $('twInline').textContent='分形孿生 → '+label+' ｜ '+reason+(options.twin?' ｜ 一般籌碼法':' ｜ 僅分析');
  $('twScore').textContent=f.scores.map((x,i)=>'莊閒連跳'[i]+x.toFixed(1)+'%').join('　');
  $('twTags').textContent=(f.tags.join('、')||'尚無圖形')+' ｜ 近12局和 '+f.ties;
}
const waitFrame=()=>new Promise(done=>setTimeout(done,0));
let job=0, historyConfig='';
const historyCache=new Map();
async function evaluateShoe(shoe,settings,token){
  const seq=shoe.Sequence,rows=new Map(),put=(id,label,v)=>rows.set(id,{label,...v});
  const cards=call('catalog',{Settings:settings,Sequence:seq}).cards;
  const all=playHistory(seq,settings,true,shoe);
  for(const c of cards)c.stat=all.stats['legacy:'+c.rule.Key]||c.stat;
  for(const c of foldDragons(cards))put('g/'+c.rule.Key,c.rule.Category+' · '+c.rule.Name,c.stat);
  for(const p of settings.Plays){
    put('p/'+p.ID,'自訂 · '+p.Name,all.stats[p.ID]);
    if(p.Source==='四路套用')for(const source of playSources.slice(0,4)){
      const stats=playHistory(seq,{...settings,Plays:[{...p,Source:source}]},true,shoe).stats;
      put('p/'+p.ID+'/'+source,source+' · '+p.Name,stats[p.ID]);
    }
  }
  const plays=playHistory(seq,settings,false,shoe),directions=[];
  let mark=performance.now();
  for(let i=SkyEyeVotes.openingRounds;i<seq.length;i++){
    const base=call('home',{Settings:settings,Sequence:seq.slice(0,i)}).decision;
    directions[i]=playDecision(base,plays.byRound[i],settings.Mode);
    if(performance.now()-mark>30){await waitFrame();if(job!==token)return;mark=performance.now()}
  }
  const options=Object.fromEntries(SkyEyeVotes.strategies.map(([k])=>[k,true]));
  const trace=SkyEyeVotes.trace(seq,options,i=>directions[i]||0);
  for(const [k,,label] of SkyEyeVotes.strategies)if(k!=='treasures')put('s/'+k,label,{W:0,L:0,T:0});
  for(let i=0;i<seq.length;i++)for(const v of trace[i].votes){
    const row=rows.get('s/'+v.key);row[seq[i]==='T'?'T':seq.charCodeAt(i)===v.Side?'W':'L']++;
  }
  const marks=sideMarks(seq,shoe.Pairs,shoe.Points,shoe);
  const totals=sideLabels.map(()=>({W:0,L:0,T:0}));
  for(let i=treasureStart;i<seq.length;i++){
    readSignals(marks,i,settings.SideRules).patterns.forEach((a,k)=>{
      if(a.length&&marks[k][i]!==undefined)totals[k][marks[k][i]?'W':'L']++;
    });
  }
  sideStats(shoe).forEach((group,k)=>{
    put('s/side'+k,sideLabels[k]+' · 已選聯集',totals[k]);
    for(const [n,[W,L]] of Object.entries(group))put('b/'+k+n,sideLabels[k]+' · '+n,{W,L,T:0});
  });
  const sim=SkyTwin.analyze(seq);
  put('s/twin','分形孿生',sim.rows.get('分形孿生')||{W:0,L:0,T:0,N:0});
  for(const n of ['分形孿生','金牌','銀牌','銅牌','待觀察',...SkyTwin.types,...['莊','閒'].flatMap(x=>['連','跳'].flatMap(y=>[x+'＋'+y,y+'＋'+x]))])
    put('t/'+n,n,sim.rows.get(n)||{W:0,L:0,T:0,N:0});
  return {rows,sim};
}
function statText(v){
  const {W=0,L=0,T=0,N}=v||{};
  return (N==null?'':N+'次 · ')+[W,L,T].join('/')+' · '+(W+L?(100*W/(W+L)).toFixed(1)+'%':'—');
}
function results(now,sum){
  const root=$('twRows');root.replaceChildren();
  for(const [prefix,title] of [['s','策略'],['t','分形孿生'],['g','各路圖形'],['p','我的自訂'],['b','三寶＋幸運6']]){
    const box=el('details');box.open=prefix==='s';box.append(el('summary',title));
    for(const [id,v] of now)if(id.startsWith(prefix+'/')){
      const line=el('div',null,'twRow');line.append(el('strong',v.label),el('span','本靴　'+statText(v)),el('span','歷史　'+statText(sum.get(id))));
      box.append(line);
    }root.append(box);
  }
}
async function replayHistory(){
  const token=++job,msg=$('twStatus');
  $('twRows').replaceChildren();msg.textContent='正在重算本靴…';
  try{
    const list=SkyTwin.read(archiveKey).filter(x=>x.id!==state.ShoeID),settings=clone(state.Settings);
    const config=JSON.stringify(settings);
    if(config!==historyConfig){historyCache.clear();historyConfig=config}
    const active=new Set(list.map(x=>x.seq+'|'+x.data));
    for(const k of historyCache.keys())if(!active.has(k))historyCache.delete(k);
    const now=await evaluateShoe(state,settings,token),sum=new Map();
    if(token!==job)return;
    let idx=0,maxWin=0,maxLoss=0;
    for(const packed of list){
      if(token!==job)return;
      const key=packed.seq+'|'+packed.data;
      const data=historyCache.get(key)||await evaluateShoe(SkyTwin.unpack(packed),settings,token);
      if(token===job)historyCache.set(key,data);
      if(token!==job)return;
      maxWin=Math.max(maxWin,data.sim.streak.maxWin);maxLoss=Math.max(maxLoss,data.sim.streak.maxLoss);
      for(const [id,v] of data.rows){
        if(!sum.has(id))sum.set(id,{W:0,L:0,T:0,...(v.N==null?{}:{N:0})});
        const total=sum.get(id);for(const k in total)total[k]+=v[k]||0;
      }
      msg.textContent='已重算 '+(++idx)+' / '+list.length+' 靴';
      if(idx%8===0)await waitFrame();
    }
    if(token!==job)return;
    results(now.rows,sum);
    msg.textContent='本靴 '+state.Sequence.length+' 局 ｜ 已封存 '+list.length+' / 500 靴（不含模擬）。分形本靴最長連中／連掛 '+now.sim.streak.maxWin+'/'+now.sim.streak.maxLoss+'；封存歷史 '+maxWin+'/'+maxLoss+'。';
  }catch(e){if(token===job)msg.textContent='回測未完成，'+e.message}
}
$('twHistory').ontoggle=()=>{if($('twHistory').open)replayHistory();else job++};
$('twRun').onclick=()=>{historyCache.clear();replayHistory()};

// Separate source panels; generated samples are never written to archiveKey or state.Sequence.
const twinOutcome={W:'中',L:'掛',T:'和退',O:'觀望'};
const twinSide={B:'莊',P:'閒',T:'和'};
function twinRecordText(row){
  const pick=twinSide[row.pick]||'觀望',result=twinSide[row.result];
  return row.grade+'・'+(row.tags.join('、')||row.kind)+'｜'+pick+' → '+result+'｜'+twinOutcome[row.outcome];
}
function archivedTwinShoes(){return SkyTwin.read(archiveKey).filter(x=>x.id!==state.ShoeID).slice(-500)}
function refreshTwinDetail(){
  const root=$('twDetailRows'),status=$('twDetailStatus'),picker=$('twShoe');
  try{
    const list=archivedTwinShoes(),n=SkyTwin.sampleCount(list.length);
    const options=[['current','本靴（目前輸入）'],...list.slice().reverse().map((x,i)=>['saved:'+x.id,'已封存 '+(list.length-i)+' 靴・'+x.seq.length+' 局']),...Array.from({length:n},(_,i)=>['sample:'+i,'模擬靴 '+String(i+1).padStart(3,'0')+'（非實際開獎）'])];
    const previous=picker.value;
    select(picker,options,options.some(([id])=>id===previous)?previous:'current');
    const value=picker.value;
    let seq=state.Sequence,source='本靴（目前輸入）';
    if(value.startsWith('saved:')){
      const saved=list.find(x=>'saved:'+x.id===value);
      seq=SkyTwin.unpack(saved).Sequence;source='已封存牌靴（輸入／匯入）';
    }else if(value.startsWith('sample:')){
      const i=Number(value.slice(7));seq=SkyTwin.sampleSequence(i);source='隨機模擬靴 '+(i+1)+'（非實際開獎）';
    }
    const analysis=SkyTwin.analyze(seq,true),s=analysis.streak;
    status.textContent=source+'｜'+seq.length+' 局｜中／掛／和 '+statText(analysis.rows.get('分形孿生'))+'｜最長連中 '+s.maxWin+'｜最長連掛 '+s.maxLoss+'｜觀望 '+s.observe+'（和退／觀望不中斷連續計數）';
    root.replaceChildren(...analysis.records.slice().reverse().map(row=>{
      const line=el('div',null,'twRow');
      line.append(el('strong',String(row.round).padStart(3,'0')+' 局｜'+row.grade+'｜'+twinOutcome[row.outcome]),el('span',twinRecordText(row)),el('span','連中 '+row.win+'｜連掛 '+row.loss));
      return line;
    }));
    if(!seq)root.append(el('div','本靴尚無開獎紀錄。'));
  }catch(e){root.replaceChildren();status.textContent='逐局紀錄無法讀取：'+e.message}
}
let sampleJob=0,sampleCache=null;
async function renderTwinSamples(){
  const token=++sampleJob,status=$('twSampleStatus'),root=$('twSampleRows');
  try{
    const list=archivedTwinShoes(),n=SkyTwin.sampleCount(list.length);
    const model=SkyTwin.sampleVersion+'｜每靴 '+SkyTwin.sampleRounds+' 局｜獨立隨機莊 46%、閒 44.5%、和 9.5%（非實際牌靴模型）';
    root.replaceChildren();
    if(!n){status.textContent='已封存 '+list.length+' 靴，無需補模擬樣本。';return}
    let data=sampleCache?.n===n?sampleCache:null;
    if(!data){
      const rows=new Map();let maxWin=0,maxLoss=0,observed=0;
      for(let i=0;i<n;i++){
        if(token!==sampleJob||!$('twSamples').open)return;
        const sample=SkyTwin.analyze(SkyTwin.sampleSequence(i));
        maxWin=Math.max(maxWin,sample.streak.maxWin);maxLoss=Math.max(maxLoss,sample.streak.maxLoss);observed+=sample.streak.observe;
        for(const [name,v] of sample.rows){
          if(!rows.has(name))rows.set(name,{W:0,L:0,T:0,N:0});
          const sum=rows.get(name);for(const key in sum)sum[key]+=v[key]||0;
        }
        if((i+1)%10===0){status.textContent='隨機模擬樣本（非實際開獎） '+(i+1)+' / '+n+' 靴';await waitFrame()}
      }
      if(token!==sampleJob||!$('twSamples').open)return;
      data=sampleCache={n,rows,maxWin,maxLoss,observed};
    }
    status.textContent='已封存 '+list.length+' 靴｜模擬補足 '+n+' 靴／'+n*SkyTwin.sampleRounds+' 局（分開統計）｜'+model+'｜模擬最長單靴連中 '+data.maxWin+'／連掛 '+data.maxLoss+'｜觀望 '+data.observed;
    for(const name of ['分形孿生','金牌','銀牌','銅牌','待觀察',...SkyTwin.types,...['莊','閒'].flatMap(x=>['連','跳'].flatMap(y=>[x+'＋'+y,y+'＋'+x]))]){
      const line=el('div',null,'twRow');
      line.append(el('strong',name),el('span','模擬（非實際）　'+statText(data.rows.get(name))));
      root.append(line);
    }
  }catch(e){if(token===sampleJob){root.replaceChildren();status.textContent='模擬統計未完成：'+e.message}}
}
function refreshTwinHistoryPanels(){
  try{
    const n=archivedTwinShoes().length;
    $('twSampleCaption').textContent='隨機模擬補樣 · '+SkyTwin.sampleCount(n)+' 靴（非實際開獎）';
  }catch(e){$('twSampleCaption').textContent='隨機模擬補樣 · 封存資料待檢查'}
  if($('twDetail').open)refreshTwinDetail();
  if($('twSamples').open)renderTwinSamples();
}
$('twDetail').ontoggle=()=>{if($('twDetail').open)refreshTwinDetail()};
$('twShoe').onchange=refreshTwinDetail;
$('twSamples').ontoggle=()=>{if($('twSamples').open)renderTwinSamples();else sampleJob++};

function drawRoads(r){
    for(let i=0;i<5;i++){
      const board=$('road'+i), height=innerWidth<380?54:innerWidth<850?66:120;
      const cols=Math.max(8,Math.floor(board.clientWidth/(height/6)));
      const cells=r.roads[i]||[], svg=svgRoad(cells,i,cols);
      svg.style.width=(Math.max(cols,...cells.map(c=>c.C+1))*height/6)+'px';
      board.replaceChildren(svg);
      board.scrollLeft=board.scrollWidth;
    }
}
async function home(resizing=false){
  if(!resizing){job++;$('twHistory').open=false;renderTwin();refreshTwinHistoryPanels()}
  const generation=++quoteGeneration;
  const settings=state.Settings, seq=state.Sequence, options=patternOptions(settings);
  const wait=$('stake');
  wait.textContent='—';
  $('actualDirection').textContent='';
  $('treasureDirection').hidden=$('treasureQuote').hidden=true;
  $('treasureContext').textContent='';$('playNotes').hidden=true;
  try {
    $('wallet').previousElementSibling.textContent='可用餘額';
    $('pnl').previousElementSibling.textContent='當前輸贏';
    const isSnow=settings.Funds.Kind==='snow29';
    if(!isSnow)await loadFundCore();
    if(generation!==quoteGeneration || $('home').hidden) return;
    const r=call('home',{Sequence:seq,Settings:settings});
    if(voteCache.settings!==settings)voteCache={settings,graphics:new Map(),fundStates:new Map()};
    const plays=options.graphics?playHistory(seq,settings):null;
    const graphicVote=options.graphics?await graphForecasts(seq,settings,generation,plays):()=>0;
    if(!graphicVote || generation!==quoteGeneration || $('home').hidden)return;
    let quote,rounds,sideReplay,currentSide,drawInfo;
    const fundStates=voteCache.fundStates;
    if(isSnow){
      rounds=SkyEyeVotes.trace(seq,options,graphicVote);
      const result=replaySnowball(seq,rounds,settings,options);
      ({fund:quote,side:sideReplay,currentSide,draw:drawInfo}=result);
    }else{
      const replay=SkyEyeVotes.quote(seq,options,graphicVote,settings,Settings=>readFundQuote(seq,Settings));
      ({fund:quote,rounds}=replay);
      fundStates.set(seq,quote.State);
      sideReplay=options.treasures?settleTreasureBets(seq,state.Pairs,settings.Funds,quote,prefix=>{
        if(!fundStates.has(prefix))fundStates.set(prefix,readFundQuote(prefix,replay.settingsAt(prefix.length)).State);
        return fundStates.get(prefix);
      }):null;
      if(settings.Funds.DrawEnabled){
        const result=guardNativeReplay(seq,replay,sideReplay,settings);
        ({fund:quote,side:sideReplay,currentSide,draw:drawInfo}=result);
      }
      if(fundStates.size>500)for(const prefix of fundStates.keys())if(!seq.startsWith(prefix))fundStates.delete(prefix);
    }
    const current=rounds.at(-1),f=quote.State;
    const pnl=f.PNL+(sideReplay?.delta??0);
    const displayQuote={...quote,State:{...f,PNL:pnl}};
    const reason=seq.length<SkyEyeVotes.openingRounds?'起局觀望':current.B && current.B===current.P?'平票觀望':'';
    renderStatus(seq.length,current,reason);
    $('direction').textContent=name(quote.ActualSide);
    $('direction').className='direction '+({66:'B',80:'P',84:'T'}[quote.ActualSide]||'wait');
    const {amounts,extras}=renderTreasureSignal(seq,state.Pairs,displayQuote,settings,sideReplay?.next,currentSide);
    renderRoundAmount(quote,amounts,settings.Funds.Direction);
    const pairRecent=state.Pairs.slice(-16);
    $('treasureContext').textContent=pairRecent.some(value=>value>0)?pairRank(pairRecent):'';
    drawRoads(r);
    const notices=(plays?.byRound.at(-1)||[]).filter(n=>n.target!=='S'||allowLuckySix(quote));
    const graphic=current.votes.find(v=>v.key==='graphics');
    const rows=signalDetails(current.votes,r.decision,notices);
    for(const n of notices){
      if(graphic&&n.target===String.fromCharCode(graphic.Side))continue;
      const full='圖形判斷-'+n.source+'-'+n.title+'（'+n.turn+'/'+n.total+'）';
      if(['P','B'].includes(n.target))rows.push({Side:n.target.charCodeAt(0),Source:full+'（提示）'});
      else extras.push({full:playNames[n.target]+'・'+full.slice(5),only:true});
    }
    $('playNotes').hidden=true;
    setSignalRows(rows,extras);
    const {history,ledger}=settledRows(quote.Rows,sideReplay?.settlements);
    $('stats').textContent=`中${f.W}｜掛${f.L}｜和${f.T}｜觀望${f.Skip}`+(f.W+f.L?`｜命中 ${(100*f.W/(f.W+f.L)).toFixed(1)}%`:'');
    setRows('history',history);
    setRows('ledger',ledger);
    $('wallet').textContent=sideReplay?.delta ? formatUnits.format(Math.round(settings.Funds.Capital+(pnl-f.Locked)/100)) : quote.Wallet;
    $('pnl').textContent=sideReplay?.delta ? deltaText(pnl) : quote.Profit;
    $('pnl').className=pnl>0?'pos':pnl<0?'neg':'';
    $('fundname').textContent=isSnow?'#29 操作金滾雪球（勝進）':meta.menu.find(m=>m.Kind===settings.Funds.Kind)?.Name||'';
    $('fundstats').textContent=`中${f.W} 掛${f.L} 和退${f.T} 略過${f.Skip}\n${quote.Position}｜${f.Paused||'進行中'}｜投注量 ${sideReplay?.turnover?formatUnits.format((f.Turnover+sideReplay.turnover)/100):quote.Turnover}｜鎖利 ${quote.Locked}｜回撤 ${drawInfo?formatUnits.format(drawInfo.maxGap/100)+'（'+drawInfo.maxPct.toFixed(2)+'%）':sideReplay?.turnover?formatUnits.format(sideReplay.drawdown/100):quote.Drawdown}`;
    checkRoundLimit(f,settings.Funds.planned);
  } catch(error) {
    if(generation!==quoteGeneration) return;
    $('actualDirection').textContent='配注計算失敗';
    $('direction').textContent='—';
    $('direction').className='direction wait';
    for (const id of ['wallet','pnl','stats','fundstats']) $(id).textContent='—';
    setRows('history',[]);setRows('ledger',[]);note(error.message);
  }
}
function select(id,opts,value){let x=typeof id==='string'?$(id):id;x.replaceChildren(...opts.map(([v,t])=>{let o=el('option',t);o.value=v;return o}));x.value=String(value??opts[0][0]);return x}
function updatePatternView() {
  $('graphicSettings').hidden=!$('patternGraphics').checked;
  $('sideSettings').hidden=!$('patternTreasures').checked;
  for(const id of ['graphicSettings','sideSettings']){
    if($(id).hidden)$(id).open=false;
  }
}
function showPatternOptions(settings) {
  const options=patternOptions(settings);
  for (const [key,id] of SkyEyeVotes.strategies) $(id).checked=options[key];
  updatePatternView();
}
$('patternGraphics').addEventListener('change',()=>{updatePatternView();renderStrategy()});
let settingsDraftBaseline='';

function draftKey(id) {
  return KEY+'.draft.'+id;
}

function fieldValues(container) {
  return Object.fromEntries([...container.querySelectorAll('input[id],select[id]')]
    .filter(input=>!input.readOnly && input.type!=='checkbox')
    .map(input=>[input.id,input.value]));
}

function restoreFieldValues(container,values) {
  for(const input of container.querySelectorAll('input[id],select[id]')){
    if(!input.readOnly && typeof values?.[input.id]==='string')input.value=values[input.id];
  }
}

function draftSnapshot(id) {
  if(id==='fund')return {funds:draft.Funds,fields:fieldValues($('fund'))};
  readPolicy();
  const {Keys,Rules,Plays,Custom,Mode,Retry,PatternOptions,SideRules,SideMode,_combo}=draft;
  const editor=edit && !$('customEditor').hidden;
  if(editor&&!edit.Play)readEditor();
  return {twin:$('twEnable').checked,settings:{Keys,Rules,Plays,Custom,Mode,Retry,PatternOptions,SideRules,SideMode,_combo},
    ...(editor?{edit,fields:fieldValues($('customEditor'))}:{})};
}

function discardDraft(id) {
  try {localStorage.removeItem(draftKey(id));}
  catch(error) {note('無法清除本機草稿');}
}

function saveDraft(id) {
  if($(id).hidden)return;
  try {
    const copy=JSON.stringify(draftSnapshot(id));
    if(copy===settingsDraftBaseline)localStorage.removeItem(draftKey(id));
    else if(localStorage.getItem(draftKey(id))!==copy)localStorage.setItem(draftKey(id),copy);
  } catch(error) {note('本機草稿保存失敗');}
}

function page(id) {
  job++;$('twHistory').open=false;
  if(id!=='home'){$('twSamples').open=false;$('twDetail').open=false;sampleJob++}
  if(id==='strategy')$('twEnable').checked=!!state.Twin;
  document.querySelectorAll('details.mini-help[open]').forEach(x=>x.open=false);
  document.querySelectorAll('.page').forEach(x=>x.hidden=x.id!==id);
  if(id==='home'){home();scrollTo(0,0);return;}
  draft=clone(state.Settings);
  normalize(draft);

  const render=()=>{
    if(id==='fund'){fundForm();return;}
    $('strategyHelp').open=false;
    $('graphicSettings').open=false;
    normalize(draft);
    showPatternOptions(draft);
    sideTab=0;drawSideGrid();
    $('sideSettings').open=false;
    category='大路';
    edit=null;
    $('customEditor').hidden=true;
    select('mode',meta.modes.map((x,i)=>[x,meta.modeLabels[i]]),draft.Mode);
    $('retry').value=draft.Retry.Enabled?'1':'0';
    $('threshold').value=draft.Retry.Threshold;
    $('maxRetry').value=draft.Retry.Max;
    retryUI();
    refreshCatalog();
  };
  render();
  settingsDraftBaseline=JSON.stringify(draftSnapshot(id));
  try {
    const saved=JSON.parse(localStorage.getItem(draftKey(id))||'null');
    if(saved){
      if(id==='fund'){
        draft.Funds=saved.funds;
        restoreFundPercents(draft.Funds);
        fundForm();
        restoreFieldValues($('fund'),saved.fields);fundMode();
        for(const key of Object.keys(factoryFundPercents)){
          const input=$('f'+key);
          if(!validCommonInteger(input))input.value=draft.Funds[key];
        }
        showFundValidation();
      }else{
        Object.assign(draft,saved.settings);if(saved.twin!=null)$('twEnable').checked=saved.twin;
        render();
        if(saved.edit){
          edit=saved.edit;
          if(edit.Play)renderPlay();else renderEditor();
          $('customEditor').hidden=false;
          restoreFieldValues($('customEditor'),saved.fields);
        }
      }
      note('已恢復本機草稿，按套用後生效');
    }
  } catch(error) {
    draft=clone(state.Settings);
    render();
    note('本機草稿無法讀取');
  }
  scrollTo(0,0);
}

function applySettings(id,combo=state.Combo) {
  const previous=state.Settings, previousCombo=state.Combo, oldTwin=state.Twin, oldOnly=state.TwinOnly;
  if(id==='strategy')state.Twin=$('twEnable').checked;
  state.TwinOnly=false;
  if(state.Twin&&!Object.values(draft.PatternOptions||{}).some(Boolean))combo=factoryCombo;
  else if(combo===factoryCombo)combo='已儲存組合';
  state.Settings=draft;
  state.Combo=combo;
  if(!save()){
    state.Twin=oldTwin;state.TwinOnly=oldOnly;state.Settings=previous;state.Combo=previousCombo;
    return;
  }
  discardDraft(id);
  page('home');
}

for(const id of ['strategy','fund']){
  for(const event of ['input','change','click']){
    $(id).addEventListener(event,()=>saveDraft(id));
  }
}
function retryUI(){$('retryFields').hidden=$('retry').value!=='1'}function readPolicy(){draft.PatternOptions=Object.fromEntries(SkyEyeVotes.strategies.map(([key,id])=>[key,$(id).checked]));draft.Mode=$('mode').value;draft.Retry={Enabled:$('retry').value==='1',Threshold:Number($('threshold').value),Max:Number($('maxRetry').value)}}
function refreshCatalog(){catalog=call('catalog',{Settings:draft,Sequence:state.Sequence});playCatalog();catalog.cards=foldDragons(catalog.cards);renderStrategy()}
function cardVisual(c){let cells=c.Cells||[],cols=c.Cols||1,rows=c.Rows||1;if(!cells.length){let seq=c.Sequence||'';if(c.Kind===6){cells=[...seq].map((v,i)=>({C:Math.floor(i/3),R:i%3,V:v.charCodeAt(0)}));cols=Math.ceil(seq.length/3);rows=3}else{let col=0,row=0,prev='',arr=[...seq,...(c.Next?[String.fromCharCode(c.Next)]:[])];cells=arr.map((v,i)=>{if(i&&v===prev)row++;else if(i){col++;row=0}prev=v;return{C:col,R:row,V:v.charCodeAt(0),Future:i===arr.length-1&&!!c.Next}});cols=col+1;rows=Math.max(1,...cells.map(v=>v.R+1))}}return svgRoad(cells,c.Kind===4?4:c.Kind===3?3:c.Kind===5?0:1,cols,rows,true)}
function strategyGroups(cards) {
  const byKey = new Map(cards.map(item => [item.rule.Key,item]));
  const seen = new Set();
  const groups=[];
  for (const item of cards) {
    const {Key:key,Name:title,Category:source}=item.rule;
    if (seen.has(key)) continue;
    let other, name=title;
    if (key==='大路/BLB') {other='大路/BLP';name='長龍';}
    if (key.endsWith('/DLR') && ['大眼仔','小路','曱甴路'].includes(source)) {
      other=key.slice(0,-1)+'U';name='同色長龍';
    }
    if (key.startsWith('三路組合/G/')) {
      other=key.slice(0,-3)+key.slice(-3).replace(/[RU]/g,v=>v==='R'?'U':'R');
      name=title+'／'+(byKey.get(other)?.rule.Name||'');
    }
    seen.add(key);
    const sibling = byKey.get(other);
    if (sibling) seen.add(other);
    groups.push({name,items:sibling?[item,sibling]:[item]});
  }
  return groups;
}
function mirroredCard(card) {
  const mirror={B:'P',P:'B',R:'U',U:'R'};
  const code = value => mirror[String.fromCharCode(value)]?.charCodeAt(0) || value;
  return {...card,Sequence:(card.Sequence||'').replace(/[BPRU]/g,v=>mirror[v]),Next:code(card.Next),Cells:card.Cells?.map(cell=>({...cell,V:code(cell.V)}))};
}
function renderStrategy(){draft.Keys=jointKeys(draft.Keys);let a=catalog.cards,keys=new Set(draft.Keys);$('selection').textContent=`已勾選 ${a.filter(x=>keys.has(x.rule.Key)).length}/${a.length} 項`;$('categories').replaceChildren(...meta.categories.map(n=>{let list=a.filter(x=>x.rule.Category===n),b=el('button',n+' '+list.filter(x=>keys.has(x.rule.Key)).length+'/'+list.length,n===category?'active':'');b.onclick=()=>{category=n;renderStrategy()};return b}));const groups=strategyGroups(a.filter(x=>x.rule.Category===category));
$('cards').replaceChildren(...groups.map(group=>{
const variants=group.items.map(({rule:r,card:c,stat:s,dragon,second})=>{let box=el('article',null,'rule'+(keys.has(r.Key)?' selected':'')),top=el('div',null,'ruletop'),check=el('input');check.type='checkbox';check.checked=$('patternGraphics').checked&&keys.has(r.Key);check.setAttribute('aria-label',r.Name);check.onchange=()=>{draft.Keys=check.checked?[...new Set([...draft.Keys,r.Key])]:draft.Keys.filter(k=>!(dragon||[r.Key]).includes(k));renderStrategy()};top.append(check,el('strong',r.Name),el('small',`中 ${s.W}｜掛 ${s.L}｜和 ${s.T}`));const pictures=el('div',null,'strategy-pictures');
const play=draft.Plays.find(x=>playKey(x)===r.Key);
if(play){
 if(play.Kind==='chain'&&/^[BP]+$/.test(play.Pattern)){
   pictures.append(cardVisual(c));if(play.Mirror)pictures.append(cardVisual(mirroredCard(c)));
 }
 const bar=el('div',null,'toolbar');
 for(const [label,act] of [['編輯',()=>openPlay(play)],['複製',()=>openPlay(play,true)],['刪除',()=>{
  if(!confirm('刪除這套自訂策略？'))return;
  draft.Plays=draft.Plays.filter(x=>x!==play);draft.Keys=draft.Keys.filter(k=>k!==r.Key);
  draft.Custom.forEach(p=>p.Keys=p.Keys.filter(k=>k!==r.Key));refreshCatalog()
 }]]){
 const b=el('button',label);b.onclick=act;bar.append(b)
 }
 box.append(top,pictures,miniHelp('策略說明',c.Caption),bar);return box
}
pictures.append(cardVisual(c));
if(second)pictures.append(cardVisual(second));
if(!second && group.items.length===1 && category!=='我的自訂' && /[BPRU]/.test(c.Sequence||'') && r.Name!=='和局聚集') pictures.append(cardVisual(mirroredCard(c)));
box.append(top,pictures,miniHelp('圖形說明',c.Caption||r.Detail));if(category==='我的自訂'){let bar=el('div',null,'toolbar'),item=draft.Rules.find(x=>(x.Source==='棋盤路'?'棋盤幾何':x.Source)+'/'+x.ID===r.Key);for(let [t,fn] of [['編輯',()=>openCustom(item)],['複製',()=>openCustom({...item,ID:'X'+Date.now(),Name:item.Name+' 副本'},true)],['刪除',()=>{if(confirm('刪除此自訂策略？')){draft.Rules=draft.Rules.filter(x=>x.ID!==item.ID);draft.Keys=draft.Keys.filter(x=>x!==r.Key);draft.Custom.forEach(p=>p.Keys=(p.Keys||[]).filter(x=>x!==r.Key));refreshCatalog()}}]]){let b=el('button',t);b.onclick=fn;bar.append(b)}box.append(bar)}return box});
if(variants.length===1)return variants[0];
const box=el('article',null,'rule strategy-group'),variantsRow=el('div',null,'strategy-variants');
variantsRow.append(...variants);
box.append(el('strong',group.name),variantsRow);
return box}));let old=$('preset').value;let opts=[...catalog.presets.map((p,i)=>['b'+i,p.Name]),['random','我幫你搭配'],...draft.Custom.map((p,i)=>['s'+i,p.Name])];select('preset',opts,opts.some(x=>x[0]===old)?old:opts[0][0])}
function choose(all,on){let list=catalog.cards.filter(x=>all||x.rule.Category===category).flatMap(x=>x.dragon||[x.rule.Key]);draft.Keys=on?[...new Set([...draft.Keys,...list])]:draft.Keys.filter(x=>!list.includes(x));renderStrategy()}
$('all').onclick=()=>choose(true,true);$('none').onclick=()=>choose(true,false);$('categoryAll').onclick=()=>choose(false,true);$('categoryNone').onclick=()=>choose(false,false);$('comboMenu').onclick=()=>$('combos').hidden=!$('combos').hidden;$('retry').onchange=retryUI;$('loadPreset').onclick=()=>{let v=$('preset').value;readPolicy();if(v==='random'){draft.Keys=call('random',{Settings:draft});draft._combo='我幫你搭配'}else{let p=(v[0]==='b'?catalog.presets:draft.Custom)[Number(v.slice(1))];if(!p)return;draft.Keys=p.Keys||[];draft._combo=p.Name;if(p.PatternOptions){showPatternOptions(p)}if(p.SideRules){draft.SideRules=clone(p.SideRules);draft.SideMode=p.SideMode;normalize(draft);drawSideGrid()}if(p.Mode){draft.Mode=p.Mode;$('mode').value=p.Mode}if(p.Retry&&p.Retry.Threshold){draft.Retry=p.Retry;$('retry').value=p.Retry.Enabled?'1':'0';$('threshold').value=p.Retry.Threshold;$('maxRetry').value=p.Retry.Max;retryUI()}}renderStrategy()};$('savePreset').onclick=()=>{if(!sideSelectionValid())return;readPolicy();let n=prompt('組合名稱');if(!n?.trim())return;n=n.trim().slice(0,40);draft.Custom=draft.Custom.filter(p=>p.Name!==n);draft.Custom.push({Name:n,Keys:[...draft.Keys],Mode:draft.Mode,Retry:clone(draft.Retry),PatternOptions:clone(draft.PatternOptions),SideRules:clone(draft.SideRules),SideMode:draft.SideMode});draft._combo=n;renderStrategy()};$('deletePreset').onclick=()=>{let v=$('preset').value;if(v[0]!=='s')return note('請選擇自訂組合');draft.Custom.splice(Number(v.slice(1)),1);renderStrategy()};$('applyStrategy').onclick=()=>{try{if(!sideSelectionValid())return;readPolicy();validate(draft);const combo=draft._combo||'已儲存組合';delete draft._combo;applySettings('strategy',combo)}catch(e){note(e.message)}};
function field(container,label,id,val,type='number'){let l=el('label',label),x=el('input');x.id=id;x.type=type;x.value=val??'';if(type==='number')x.step='any';l.append(x);container.append(l);return x}
function selectLabel(container,label,id,opts,val){let l=el('label',label),x=el('select');x.id=id;select(x,opts,val);l.append(x);container.append(l);return x}
function openPlay(p,copyMode=false){
  edit=clone(p||{Name:'我的牌路',Source:'四路套用',Pattern:'BPP',Steps:'B',Mirror:true,Kind:'chain',Cols:8});
  if(!p||copyMode){edit.ID='U'+Date.now();if(p)edit.Name+=' 副本'}
  edit.Play=true;
  renderPlay();$('customEditor').hidden=false;$('customEditor').scrollIntoView({block:'start'});
}
function renderPlay(){
  const p=edit,root=$('customEditor');
  root.replaceChildren(el('h2','自訂牌路設計器'));
  const g=el('div',null,'formgrid');root.append(g);
  const title=field(g,'策略名稱','pxTitle',p.Name,'text');title.oninput=()=>p.Name=title.value;
  const kind=selectLabel(g,'設計方式','pxKind',[['chain','排列自訂'],['anchors','局部圖形・多目標']],p.Kind);
  const src=selectLabel(g,'路圖來源','pxSource',['四路套用',...playSources,'棋盤路'].map(s=>[s,s]),p.Source);
  src.onchange=()=>{p.Source=src.value;renderPlay()};
  kind.onchange=()=>{
    if(p.Kind==='anchors'&&p.Targets.length&&!confirm('切換排列會移除格位，保留目標順序。')){kind.value=p.Kind;return}
    if(kind.value==='anchors'){
      p.Cols=p.Cols||8;p.Targets=[];p.Pattern=p.Pattern.slice(0,p.Cols*6).padEnd(p.Cols*6,'?');
    }else p.Pattern=p.Pattern.replaceAll('?','')||'BPP';
    p.Kind=kind.value;renderPlay()
  };
  const mirror=el('label','鏡像設定 '),check=el('input');check.type='checkbox';check.checked=p.Mirror;check.onchange=()=>p.Mirror=check.checked;mirror.append(check);g.append(mirror);
  const derived=playSources.slice(1).includes(p.Source),labels={...playNames};
  if(derived){labels.B='紅';labels.P='藍'}
  const opts=Object.entries(labels);
  const guide=miniHelp('自訂策略說明','四路套用包含大路、大眼仔、小路及曱甴路。莊對應紅，閒對應藍。各路獨立中一次即停。和局條件請選棋盤路。');root.append(guide);
  function refreshSteps(){
    const view=$('pxSteps');
    view.replaceChildren();
    Array.from(p.Steps).forEach((code,i)=>{
      const b=el('button',(i+1)+' '+labels[code]+' ×');
      b.onclick=()=>{
        if(p.Kind==='anchors'){p.Targets.splice(i,1);p.Steps=p.Targets.map(t=>t.code).join('');renderPlay()}
        else{p.Steps=p.Steps.slice(0,i)+p.Steps.slice(i+1);refreshSteps()}
      };view.append(b);
    })
  }
  const steps=el('div',null,'toolbar');steps.id='pxSteps';
  if(p.Kind==='chain'){
    const pattern=field(g,'成立排列','pxPattern',p.Pattern,'text');
    pattern.oninput=()=>p.Pattern=pattern.value;
    guide.append(el('p','首段須從第一顆開始，不能截取長段末尾。可輸入莊閒或 B、P。和 T、幸運6 S、莊對 A、閒對 D、任一對子 X。'));
    const tools=el('div',null,'toolbar');
    for(const [v,n] of opts){const b=el('button','＋'+n);b.onclick=()=>{if(p.Steps.length>=72)return note('最多 72 格');p.Steps+=v;refreshSteps()};tools.append(b)}
    root.append(tools);
  }else{
    const col=field(g,'棋盤欄數（1～12）','pxCols',p.Cols),tools=el('div',null,'toolbar');
    const tool=el('select');tool.id='pxTool';
    select(tool,[...opts.map(([v,n])=>[v,'條件・'+n]),...opts.map(([v,n])=>['@'+v,'目標・'+n]),['?','清除格子']],p.Tool||'B');
    tool.onchange=()=>p.Tool=tool.value;
    const resize=el('button','調整欄數'),clear=el('button','清空棋盤');
    resize.onclick=()=>{
      const n=Number(col.value);if(!Number.isInteger(n)||n<1||n>12)return note('欄數須 1～12');
      if(p.Targets.some(t=>t.at>=n*6)||/[^?]/.test(p.Pattern.slice(n*6)))return note('請先清除超過新欄數的格子');
      p.Cols=n;p.Pattern=p.Pattern.padEnd(n*6,'?').slice(0,n*6);renderPlay()
    };
    clear.onclick=()=>{p.Pattern='?'.repeat(p.Cols*6);p.Targets=[];p.Steps='';renderPlay()};
    tools.append(tool,resize,clear);root.append(tools);guide.append(el('p','每欄由上往下六格。先畫條件，再依提示順序點目標。第 1 格定位牌型，後續每次未中前進一格。'));
    const board=el('div',null,'board');
    function paint(){
      [...board.children].forEach((b,i)=>{
        const j=p.Targets.findIndex(t=>t.at===i),v=j<0?p.Pattern[i]:p.Targets[j].code;
        b.textContent=(j<0?'':String(j+1)+'·')+(v==='?'?'·':labels[v]);
        b.className=(v==='S'?'B':v==='?'?'':v)+(j<0?'':' target');
        b.title='第'+(Math.floor(i/6)+1)+'欄第'+(i%6+1)+'格';
      });
    }
    board.style.gridAutoColumns='66px';
    for(let i=0;i<p.Cols*6;i++){
      const b=el('button');b.onclick=()=>{
        const v=tool.value,j=p.Targets.findIndex(t=>t.at===i),target=v.startsWith('@');
        if(target){
          if(j>=0)p.Targets[j].code=v[1];else p.Targets.push({at:i,code:v[1]});
        }else if(j>=0)p.Targets.splice(j,1);
        p.Pattern=p.Pattern.slice(0,i)+(target?'?':v)+p.Pattern.slice(i+1);
        p.Steps=p.Targets.map(t=>t.code).join('');paint();refreshSteps()
      };board.append(b)
    }
    paint();root.append(board);
  }
  root.append(el('strong','目標順序（點 × 移除）'),steps);guide.append(el('p','莊閒遇和不扣次數。和、對子及幸運6為獨立提示，不另計配注。'));
  refreshSteps();
  const bar=el('div',null,'toolbar'),saveBtn=el('button','儲存策略','primary'),cancel=el('button','取消');
  cancel.onclick=()=>{edit=null;root.hidden=true};
  saveBtn.onclick=()=>{
    const r=clone(p);delete r.Play;delete r.Tool;
    r.Name=r.Name.trim();
    r.Pattern=r.Pattern.toUpperCase().replace(/幸運[六6]/g,'S').replace(/莊對/g,'A').replace(/閒對/g,'D').replace(/對子/g,'X').replace(/[莊庄紅红R]/g,'B').replace(/[閒闲藍蓝U]/g,'P').replace(/和/g,'T').replace(/6/g,'S').replace(/[\s,，、]/g,'');
    if(!r.Name||!r.Steps||!/[BPTASDX]/.test(r.Pattern)||!/^[BPTASDX?]+$/.test(r.Pattern))return note('請填名稱、有效條件及至少一個目標');
    if(r.Pattern.includes('T')&&r.Source!=='棋盤路')return note('和局條件請選棋盤路');
    if(r.Kind==='anchors'&&(!r.Targets.length||/[^?]/.test(r.Pattern.slice(r.Targets[0].at))))return note('所有條件須位於第 1 個目標之前');
    const old=draft.Plays.findIndex(x=>x.ID===r.ID);
    if(old<0)draft.Plays.push(r);else draft.Plays[old]=r;
    draft.Keys=[...new Set([...draft.Keys,playKey(r)])];category='我的自訂';cancel.onclick();refreshCatalog()
  };
  bar.append(cancel,saveBtn);
  if(!draft.Plays.some(x=>x.ID===p.ID)){
    const old=el('button','原版單格／整盤模板');old.onclick=()=>openCustom();bar.append(old)
  }
  root.append(bar)
}

function openCustom(item,copyMode=false){edit=clone(item||{ID:'X'+Date.now(),Name:'我的牌路',Source:'大路',Kind:'sequence',Pattern:'BPP',Next:66,Mirror:true,Cols:8,Target:-1,Start:0,Min:3});edit._old=copyMode?'':item?.ID||'';renderEditor();$('customEditor').hidden=false;$('customEditor').scrollIntoView({block:'start'})}
function readEditor(){edit.Name=$('edName').value;edit.Kind=$('edKind').value;edit.Source=$('edSource').value;edit.Next=Number($('edNext').value);edit.Mirror=$('edMirror').checked;if($('edPattern'))edit.Pattern=$('edPattern').value.toUpperCase().replace(/[莊庄]/g,'B').replace(/[閒闲]/g,'P').replace(/和/g,'T').replace(/[紅红]/g,'R').replace(/[藍蓝]/g,'U').replace(/[\s,，、]/g,'');if($('edStart'))edit.Start=Number($('edStart').value);if($('edMin'))edit.Min=Number($('edMin').value)}
function renderEditor(){let p=$('customEditor');p.replaceChildren(el('h2','自訂牌路設計器'));let g=el('div',null,'formgrid');p.append(g);field(g,'策略名稱','edName',edit.Name,'text');let kind=selectLabel(g,'設計方式','edKind',[['sequence','排列自訂'],['geometry','局部圖形（棋盤）'],['board','整盤模板（棋盤）']],edit.Kind);let source=selectLabel(g,'路圖來源','edSource',roadnames.map(x=>[x,x]),edit.Source);source.disabled=edit.Kind!=='sequence';let derived=['大眼仔','小路','曱甴路'].includes(edit.Source),next=selectLabel(g,'下一格方向','edNext',derived?[[82,'紅'],[85,'藍']]:[[66,'莊'],[80,'閒']],edit.Next);if(!next.value)next.selectedIndex=0;let m=el('label','鏡像設定'),ck=el('input');ck.type='checkbox';ck.id='edMirror';ck.checked=edit.Mirror;m.append(ck);g.append(m);kind.onchange=()=>{readEditor();if(edit.Kind!=='sequence'){edit.Source='棋盤路';edit.Next=66;if(edit.Pattern.length!==edit.Cols*6||!/^[BPT?]+$/.test(edit.Pattern)){edit.Pattern='?'.repeat(edit.Cols*6);edit.Target=-1}}else{edit.Pattern='BPP';edit.Next=66}renderEditor()};source.onchange=()=>{readEditor();edit.Next=['大眼仔','小路','曱甴路'].includes(edit.Source)?82:66;renderEditor()};if(edit.Kind==='sequence')field(g,'成立排列','edPattern',edit.Pattern,'text');else{let col=field(g,'棋盤欄數（1～12）','edCols',edit.Cols);if(edit.Kind==='board'){field(g,'固定起始局（0＝動態）','edStart',edit.Start);field(g,'最少比對格數','edMin',edit.Min)}let tools=el('div',null,'toolbar'),tool=el('select');select(tool,[['B','莊'],['P','閒'],['T','和'],['?','清除'],['target','設定目標格']],'B');let resize=el('button','調整欄數'),clear=el('button','清空棋盤');resize.onclick=()=>{readEditor();let n=Number(col.value);if(!Number.isInteger(n)||n<1||n>12)return note('欄數須1～12');edit.Cols=n;edit.Pattern=edit.Pattern.padEnd(n*6,'?').slice(0,n*6);if(edit.Target>=n*6)edit.Target=-1;renderEditor()};clear.onclick=()=>{readEditor();edit.Pattern='?'.repeat(edit.Cols*6);edit.Target=-1;renderEditor()};tools.append(tool,resize,clear);p.append(tools);let board=el('div',null,'board');for(let i=0;i<edit.Cols*6;i++){let v=edit.Pattern[i]||'?',b=el('button',i===edit.Target?'目標':v==='?'?'·':name(v.charCodeAt(0)),(v==='?'?'':v)+(i===edit.Target?' target':''));b.onclick=()=>{let a=[...edit.Pattern];if(tool.value==='target'){if(edit.Kind!=='geometry')return note('整盤不需設定目標格');edit.Target=i;a[i]='?'}else{a[i]=tool.value;if(i===edit.Target&&tool.value!=='?')edit.Target=-1}edit.Pattern=a.join('');[...board.children].forEach((x,j)=>{let v=edit.Pattern[j];x.textContent=j===edit.Target?'目標':v==='?'?'·':name(v.charCodeAt(0));x.className=(v==='?'?'':v)+(j===edit.Target?' target':'')})};board.append(b)}p.append(board,el('small','左上開始，每欄由上至下；空白＝不限制。'))}let bar=el('div',null,'toolbar'),apply=el('button','儲存策略','primary'),cancel=el('button','取消');cancel.onclick=()=>{$('customEditor').hidden=true;edit=null};apply.onclick=()=>{try{readEditor();let r=clone(edit);delete r._old;if(r.Kind==='board'){r.Next=0;r.Target=-1}call('validateRule',{Rule:r,Settings:draft});let old=draft.Rules.find(x=>x.ID===edit._old);if(old){let k=(old.Source==='棋盤路'?'棋盤幾何':old.Source)+'/'+old.ID;draft.Keys=draft.Keys.filter(x=>x!==k);let nk=(r.Source==='棋盤路'?'棋盤幾何':r.Source)+'/'+r.ID;draft.Custom.forEach(p=>p.Keys=(p.Keys||[]).map(x=>x===k?nk:x));draft.Rules=draft.Rules.filter(x=>x.ID!==old.ID)}draft.Rules.push(r);draft.Keys=[...new Set([...draft.Keys,(r.Source==='棋盤路'?'棋盤幾何':r.Source)+'/'+r.ID])];category='我的自訂';$('customEditor').hidden=true;edit=null;refreshCatalog()}catch(e){note(e.message)}};if(edit.Kind==='geometry'&&Number.isInteger(edit.Target)&&edit.Target>=0){
 const upgrade=el('button','複製為多目標');
 upgrade.onclick=()=>{readEditor();const at=edit.Target,code=edit.Next===80?'P':'B';
  openPlay({Name:edit.Name,Kind:'anchors',Cols:edit.Cols,Source:'棋盤路',Pattern:edit.Pattern,Mirror:edit.Mirror,Steps:code,Targets:[{at,code}]},true)
 };bar.append(upgrade)
}
bar.append(cancel,apply);p.append(bar)}$('addCustom').onclick=()=>openPlay();
const chipFields={peak01:[['LockPct','鎖利比例 %'],['LockCount','連續鎖利次數']],cool07:[['CoolLoss','連掛冷卻次數'],['CoolResume','觀察連中恢復'],['RiskScale','風險調節係數']],budget09:[['RoundBudget','單輪預算'],['RoundHands','每輪局數']],consensus10:[['RiskScale','風險調節係數'],['ArmPct','高點啟動 %'],['DrawPct','回撤上限 %'],['ProtectPct','正獲利鎖定 %']],attack20:[['Attack','攻擊倍率（逗號分隔）'],['Retreat','退守倍率（逗號分隔）']],tri28:[['TriLevels','Tri-Power 關數（6或9）']]};let prevKind;
function commonFields(){return [['Capital','操作金'],['Flat','基本注額'],['TargetPct','停利 (%)'],['StopPct','停損 (%)'],['Min','最低限紅'],['Max','最高限紅'],['planned','局數上限（0不限）']]}
const readNum=id=>{
  const x=$(id);
  if(!x||x.value.trim()===''||!Number.isFinite(Number(x.value)))throw Error('請輸入有效數字');
  return Number(x.value);
};
const seqList=value=>value.split(/[,/]/).map(part=>part.trim());
const automaticBaseKind=kind=>kind==='snow29'||kind==='win99'||Object.hasOwn(lossMultiplierField,kind);
const manualBaseHidden=kind=>['layer66','equal26','budget09'].includes(kind);

function scaledMultiplier(value){
  if(!/^(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/.test(value)||value.length>multiplierPrecision)return null;
  const [whole,decimal='']=value.split('.');
  const scaled=BigInt(whole+decimal.padEnd(multiplierPrecision,'0'));
  return scaled>0n&&scaled<=100000n*multiplierScale?scaled:null;
}

function automaticBaseQuote(kind,capital,multipliers=[],min){
  if(!Number.isSafeInteger(capital)||capital<=0||capital>1000000000)return null;
  if(kind==='win99'){
    const base=Math.floor(capital/20);
    return {base,first:base};
  }
  if(!Object.hasOwn(lossMultiplierField,kind)||!multipliers.length||multipliers.length>50)return null;
  const scaled=multipliers.map(scaledMultiplier);
  if(scaled.includes(null))return null;
  const total=scaled.reduce((sum,value)=>sum+value,0n);
  const unit=kind==='dual27' && min>=1 && min<10 ? 1n : 10n;
  const base=BigInt(capital)*multiplierScale/(3n*total*unit)*unit;
  return {base:Number(base),first:kind==='loss00'?Number(base*scaled[0]/multiplierScale):Number(base)};
}

function updateAutomaticBase(kind){
  if(!automaticBaseKind(kind))return null;
  const capital=Number($('fCapital').value);
  if(kind==='snow29'){
    const preview=$('snowPreview');
    try{
      const config={capital,min:Number($('fMin').value),max:Number($('fMax').value),rounds:Number($('snowRounds').value),multiple:Number($('snowMultiple').value)};
      const limits=SkyEyeV155.limits({...config,rounds:1});
      if(preview)preview.textContent='實際可設定關數：'+(limits.valid.join('、')||'無')+'｜最高 '+limits.max+' 關';
      const plan=SkyEyeV155.plan(config);
      $('fFlat').value=plan.base;
      if(preview)preview.textContent+='｜起注 '+formatUnits.format(plan.base)+'｜末關 '+formatUnits.format(plan.last)+'｜總倍率 '+plan.totalMultiplier+'｜總金額 '+formatUnits.format(plan.total);
      return {...plan,first:plan.base};
    }catch(e){$('fFlat').value='';if(preview&&!preview.textContent.includes('實際可設定'))preview.textContent='請輸入有效的操作金、關數與金額上下限。';return null;}
  }
  const lossId=lossMultiplierField[kind];
  const multipliers=lossId?seqList($(lossId)?.value||''):[];
  const quote=automaticBaseQuote(kind,capital,multipliers,Number($('fMin').value));
  $('fFlat').value=quote?.base??'';
  return quote;
}

function fundMode(){
  for(const elem of [$('fundDirection').closest('label'),$('commonFields'),$('special'),$('fundHelp').closest('details')])elem.hidden=false;
}
function fundForm(){
  const f=draft.Funds;
  normalizeNewFund(f);
  prevKind=f.Kind;
  select('kind',[...meta.menu.map(m=>[m.Kind,m.Name]),['snow29','#29 操作金滾雪球（勝進）']],f.Kind);fundMode();
  $('fundDirection').querySelector('option[value="84"]').disabled=f.Kind==='snow29';
  if(f.Kind==='snow29'&&f.Direction===84)f.Direction=0;
  $('fundDirection').value=f.Direction;
  const g=$('commonFields'), automatic=automaticBaseKind(f.Kind);
  g.replaceChildren();
  for(const [key,label] of commonFields()){
    let value=f[key];
    if(key==='planned')value=f.planned||0;
    if(key==='Flat'&&!automatic)value=f.ManualFlat??f.Flat;
    const title=f.Kind==='snow29'&&key==='Min'?'最低投注金額':f.Kind==='snow29'&&key==='Max'?'最高投注金額':key==='Flat'&&automatic?'基本注額（自動）':label;
    const input=field(g,title,'f'+key,value);
    input.step='1';
    input.inputMode='numeric';
    input.min=key==='planned'?'0':'1';
    if(key==='StopPct')input.max='100';
    if(key==='Flat'){
      input.readOnly=automatic;
      input.parentElement.hidden=manualBaseHidden(f.Kind);
    }
    if(key==='TargetPct'&&f.Kind==='equal26')input.parentElement.hidden=true;
  }
  selectLabel(g,'共用回撤風控','fDrawEnabled',[[0,'關閉'],[1,'啟用']],f.DrawEnabled);
  const drawInput=field(g,'最大允許回撤 (%)','fDrawPct',f.DrawPct);
  drawInput.min=1;drawInput.max=100;drawInput.step=1;drawInput.inputMode='numeric';
  specialForm();
  if(automatic){
    const hint=f.Kind==='snow29'?'起注按本輪可用操作金除以總倍率，向下取整數。':f.Kind==='win99'?'基本注額＝操作金 ÷ 20，向下取整數。'
      :f.Kind==='dual27'?'基本注額＝操作金 ÷ 負追倍率總和 ÷ 3。最低限紅 1～9 時向下取到個位，10 以上向下取到十位。'
      :'基本注額＝操作金 ÷ 負追倍率總和 ÷ 3，向下取到十位。';
    $('fundHelp').textContent=hint+'\n'+$('fundHelp').textContent;
  }
  showFundValidation();
}

function validCommonInteger(input) {
  return /^[0-9]+$/.test(input.value) && Number.isSafeInteger(Number(input.value)) && input.validity.valid;
}

function readCommonInteger(key) {
  const input=$('f'+key);
  if(!validCommonInteger(input))throw Error('籌碼基本設定請填入有效整數。');
  return Number(input.value);
}

function readCommon(){
  const f=draft.Funds;
  const cap=readCommonInteger('Capital');
  const targetPct=f.Kind==='equal26'?f.TargetPct:readCommonInteger('TargetPct');
  const stopPct=readCommonInteger('StopPct');
  const min=readCommonInteger('Min'), max=readCommonInteger('Max');
  const planned=readCommonInteger('planned');
  if(automaticBaseKind(f.Kind)){
    f.ManualFlat??=f.Flat;
    const quote=updateAutomaticBase(f.Kind);
    if(quote)f.Flat=quote.base;
  }else if(!manualBaseHidden(f.Kind)){
    f.Flat=readCommonInteger('Flat');
    f.ManualFlat=f.Flat;
  }
  Object.assign(f,{
    Capital:cap, TargetPct:targetPct, StopPct:stopPct,
    Target:fundThreshold(cap,targetPct), Stop:fundThreshold(cap,stopPct),
    Min:min, Max:max, planned, Direction:Number($('fundDirection').value), DrawEnabled:Number($('fDrawEnabled').value), DrawPct:readCommonInteger('DrawPct')
  });
}
function readSpecial(kind){let f=draft.Funds;if(kind==='snow29'){f.SnowRounds=readNum('snowRounds');f.SnowMultiple=readNum('snowMultiple');validateSnow(f);return}if(kind==='layer66'){let custom=$('layerMode').value==='custom';let grid=[];for(let i=0;i<4;i++){let x=$('layerSeq'+i);if(!x){grid.push((f.Grid?.[i]||[]).join(','));continue}grid.push(x.value.trim().replaceAll('/',','))}f.Grid=call('parseGrid',{Sequence:grid.join(';')});f.layerRules=custom?Array.from({length:3},(_,i)=>Object.fromEntries(['winMode','winCount','winTarget','lossMode','lossCount','lossTarget'].map(k=>[k,readNum(k+i)]))):null}if(kind==='loss00'||kind==='win99'){let x=seqList($('sequence').value);f.Sequence=x;f[kind==='loss00'?'LossSequence':'WinSequence']=x}if(kind==='dual27'){f.DualWin=seqList($('dualWin').value);f.DualLoss=seqList($('dualLoss').value)}if(kind==='equal26'){f.EqualMin=readNum('equalMin');f.EqualMax=readNum('equalMax')}for(let [k] of chipFields[kind]||[]){f.Chip[k]=['Attack','Retreat'].includes(k)?$('chip'+k).value:readNum('chip'+k)}if($('autoLock'))f.Chip.AutoLock=readNum('autoLock')}
function specialForm(){let f=draft.Funds,k=f.Kind,p=$('special');p.replaceChildren();if(k==='snow29'){
    const box=el('div',null,'panel formgrid'),rounds=field(box,'關數（1～50）','snowRounds',f.SnowRounds);
    rounds.min=1;rounds.max=50;rounds.step=1;rounds.inputMode='numeric';
    selectLabel(box,'未中倍率','snowMultiple',[[2,'2 倍'],[3,'3 倍'],[4,'4 倍']],f.SnowMultiple);
    const preview=el('p','');preview.id='snowPreview';preview.setAttribute('role','status');
    p.append(box,preview);
    $('fundHelp').textContent='#29 操作金滾雪球（勝進）\n中獎重新計算起注；未中沿用本輪起注進下一關；和退／觀望不進關；末關未中停止。\n依操作金及上下限判斷可用關數。停利、停損及共用回撤優先。主注僅莊閒。';
    return;
  }if(k==='layer66'){let custom=!!f.layerRules?.length,wrapper=el('div',null,'panel');let sel=selectLabel(wrapper,'#66 分層配注','layerMode',[['custom','自訂跳層（3層）'],['legacy','舊版相容（4層）']],custom?'custom':'legacy');p.append(wrapper);for(let i=0;i<(custom?3:4);i++){let card=el('article',null,'panel layer');card.append(el('h2','第 '+(i+1)+' 層'));let seq=field(card,'金額序列','layerSeq'+i,(f.Grid?.[i]||[]).join('/'),'text');seq.parentElement.className='seq';if(custom){let r=f.layerRules[i];for(let [key,title,opts] of [['loss','掛牌條件',[[0,'輪掛'],[1,'期掛']]],['win','中獎條件',[[0,'期中'],[1,'連中']]]]){let row=el('div',null,'line'),mode=el('select'),count=el('input'),target=el('select');mode.id=key+'Mode'+i;count.id=key+'Count'+i;target.id=key+'Target'+i;select(mode,opts,r[key+'Mode']);count.type='number';count.value=r[key+'Count'];count.setAttribute('aria-label',title+'次數');select(target,[[0,'不跳'],[1,'跳第一層'],[2,'跳第二層'],[3,'跳第三層']],r[key+'Target']);row.append(el('span',title),mode,count,target);card.append(row)}}p.append(card)}sel.onchange=()=>{let wanted=sel.value;sel.value=custom?'custom':'legacy';try{readSpecial(k);if(wanted==='custom'){if((f.Grid[3]||[]).length){note('第四層仍有舊資料；請先在舊版相容清空第四層');return}f.layerRules=Array.from({length:3},()=>({winMode:0,winCount:1,winTarget:0,lossMode:0,lossCount:1,lossTarget:0}))}else f.layerRules=null;specialForm()}catch(e){note(e.message)}}}else if(k==='loss00'||k==='win99'){let box=el('div',null,'panel');field(box,'倍率序列（逗號分隔）','sequence',(f[k==='loss00'?'LossSequence':'WinSequence']||['1','1','1']).join(','),'text');p.append(box)}else if(k==='dual27'){let box=el('div',null,'panel');field(box,'勝進倍率（逗號分隔）','dualWin',f.DualWin.join(','),'text');field(box,'負追倍率（逗號分隔）','dualLoss',f.DualLoss.join(','),'text');p.append(box)}else if(k==='equal26'){let box=el('div',null,'panel formgrid');field(box,'最低等份','equalMin',f.EqualMin);field(box,'最高等份','equalMax',f.EqualMax);p.append(box)}if(chipFields[k]){let box=el('div',null,'panel formgrid');for(let [key,label] of chipFields[k])field(box,label,'chip'+key,f.Chip[key],['Attack','Retreat'].includes(key)?'text':'number');p.append(box)}if(!['peak01','consensus10','equal26'].includes(k)){let box=el('div',null,'panel');field(box,'週期自動鎖利 %（其餘留在可用金）','autoLock',f.Chip.AutoLock);p.append(box)}$('fundHelp').textContent=k==='layer66'&&f.layerRules?.length?'#66 自訂跳層\n每層最多三關，以 / 分隔總金額；至少啟用兩層。\n期中：累計中獎；連中：連續中獎。期掛：單局未中；輪掛：整個序列均未中。\n中獎回首關；未中進下一關，末關未中回首關。跳層從新層首關開始。\n和退與觀望不計數；原有停止條件仍有效。':call('help',{Kind:k}).replace('負追末關掛暫停','負追末關掛回勝進首關，開新輪並保留累計輸贏')}
let fundValidationTimer;
function showFundValidation() {
  clearTimeout(fundValidationTimer);
  if ($('fund').hidden||$('kind').value==='twin') return true;
  const panel = $('fund');
  for (const label of panel.querySelectorAll('.fund-field-warning')) {
    label.classList.remove('fund-field-warning');
    label.querySelector('.fund-warning-detail')?.remove();
    label.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid');
  }
  const summary = $('fundValidation');
  summary.replaceChildren();
  const messages = new Map();
  let blocked = false;
  function issue(ids, message, stop = false) {
    blocked ||= stop;
    if (!messages.has(message)) messages.set(message, new Set());
    for (const id of ids) if ($(id) && !$(id).closest('[hidden]')) messages.get(message).add(id);
  }
  const template = draft;
  const kind = template.Funds.Kind;
  const automatic = automaticBaseKind(kind);
  const opening = updateAutomaticBase(kind);
  const sequenceIds = kind === 'dual27' ? ['dualWin','dualLoss'] :
    ['loss00','win99'].includes(kind) ? ['sequence'] : [];
  const specialIds = [...$('special').querySelectorAll('input,select')].map(input => input.id);
  const fields = ['fCapital','fFlat','fMin','fMax','fStopPct','fTargetPct','fplanned','fDrawPct'];
  try {
    draft = clone(template);
    for (const input of panel.querySelectorAll('input[type=number]')) {
      if (input.readOnly || input.closest('[hidden]')) continue;
      const raw = input.value.trim();
      if (fields.includes(input.id)) {
        if (!validCommonInteger(input)) {
          const message=input.id==='fStopPct'?'停損請填入 1～100 的整數。'
            :input.id==='fplanned'?'局數上限請填 0 或正整數。':'請填入正整數。';
          issue([input.id], message, true);
        }
      } else if (!raw || !input.validity.valid || !Number.isFinite(Number(raw))) {
        issue([input.id], '請填入有效數字。', true);
      }
    }
    if (!blocked) {
      readCommon();
      const f = draft.Funds;
      if (f.Capital <= 0) issue(['fCapital'], '操作金必須大於 0。', true);
      if (f.Min <= 0 || f.Max < f.Min) issue(['fMin','fMax'], '最低限紅必須大於 0，最高限紅須大於或等於最低限紅。', true);
      if (f.Stop <= 0 || f.Stop > f.Capital) issue(['fStopPct','fCapital'], '停損金額須大於 0 且不得超過操作金。', true);
      if (f.Target <= 0 && kind !== 'equal26') issue(['fTargetPct'], '停利金額必須大於 0。', true);
      if (!Number.isInteger(f.planned) || f.planned < 0) issue(['fplanned'], '局數上限請填 0 或正整數。', true);
      for (const id of sequenceIds) {
        const values = seqList($(id).value);
        if (values.some(value => !value || !Number.isFinite(Number(value)) || Number(value) <= 0))
          issue([id], '倍率請用逗號分隔，每一關都需填入正數。', true);
      }
      if (!blocked && automatic) {
        const related = ['fCapital','fFlat','fMin','fMax',...(kind==='snow29'?['snowRounds','snowMultiple']:[lossMultiplierField[kind]])].filter(Boolean);
        if (!opening) {
          issue(related, '無法計算基本注額，請檢查操作金與倍率格式。', true);
        } else if (opening.base < f.Min || opening.first < f.Min) {
          const amount = Math.min(opening.base,opening.first);
          issue(related, '起注 '+formatUnits.format(amount)+' 低於最低限紅 '+formatUnits.format(f.Min)+'。請調整標示欄位。', true);
        } else if (kind==='snow29'&&!opening.valid) {
          issue(related,'起注或末關超出投注金額限制。',true);
        } else if (opening.base > f.Max || opening.first > f.Max) {
          issue(['fCapital','fFlat','fMax',lossMultiplierField[kind]].filter(Boolean),
            '起注超過最高限紅，請調整標示欄位。', true);
        }
      }
      if (!blocked) {
        readSpecial(kind);
        validate(draft);
        if(kind!=='snow29'){
        const probe = clone(draft);
        probe.Funds.Direction ||= 66;
        const first = call('home',{Sequence:'',Settings:probe});
        const stake = Number(String(first.stake).replaceAll(',',''));
        if (stake === 0) {
          const result = probe.Funds.Direction === 66 ? 'P' : 'B';
          const next = call('home',{Sequence:result,Settings:probe});
          const reason = next.fund.Paused || first.fund.Paused;
          if (/限額|限紅|資金不足|停損不足|預算/.test(reason)) {
            const associated = /限額|限紅/.test(reason) ? ['fMin','fMax'] :
              /停損/.test(reason) ? ['fStopPct','fCapital'] : ['fCapital'];
            issue([...associated,'fFlat',...sequenceIds,...specialIds.filter(id => /layerSeq1|RoundBudget|equalMin|chipAttack/.test(id))],
              '首注無法配注（'+reason+'）。請調整標示欄位。',true);
          }
        }
        }
        const seq = kind === 'dual27' ? f.DualLoss : kind === 'loss00' ? f.LossSequence : [];
        let spent = 0, fundsWarning = false, stopWarning = false;
        for (const [index,multiplier] of seq.entries()) {
          const scaled = scaledMultiplier(multiplier);
          const amount = scaled===null?0:Number(BigInt(f.Flat)*scaled/multiplierScale);
          const label = `第 ${index+1} 關需 ${amount.toLocaleString('zh-TW')}`;
          const input = sequenceIds.at(-1);
          if (amount > f.Max || amount < f.Min) {
            const above = amount > f.Max;
            issue([input,'fFlat',above?'fMax':'fMin'],label+(above?'，超過最高限紅。':'，低於最低限紅。'),index===0);
          }
          if (!fundsWarning && spent + amount > f.Capital) {
            fundsWarning = true;
            issue([input,'fFlat','fCapital'],label+`，若從首關連輸，只剩 ${Math.max(0,f.Capital-spent).toLocaleString('zh-TW')} 可用。`,index===0);
          }
          if (!stopWarning && f.Stop < f.Capital && spent + amount > f.Stop) {
            stopWarning = true;
            issue([input,'fFlat','fStopPct','fCapital'],label+'，若從首關連輸，會超過剩餘停損額。',index===0);
          }
          spent += amount;
        }
        if (kind === 'layer66') for (const [layer, values] of f.Grid.entries()) {
          for (const [index, value] of (values || []).entries()) {
            if (value < f.Min || value > f.Max) issue([`layerSeq${layer}`,value < f.Min ? 'fMin' : 'fMax'],
              `第 ${layer+1} 層第 ${index+1} 關需 ${value.toLocaleString('zh-TW')}，超出限紅範圍。`,layer===0&&index===0);
          }
        }
      }
    }
  } catch (error) {
    const message = String(error.message);
    const affected = kind==='snow29'?['fCapital','fFlat','fMin','fMax','fStopPct','snowRounds','snowMultiple']: /固定注額/.test(message) ? ['fFlat','fMin','fMax','fStopPct'] :
      /限額|操作金|停損|停利/.test(message) ? fields.slice(0,-1) :
      /倍率|序列/.test(message) && sequenceIds.length ? sequenceIds : specialIds;
    issue(affected,message,true);
  } finally {
    draft = template;
  }
  const byField = new Map();
  for (const [message, ids] of messages) {
    summary.append(el('li', message));
    for (const id of ids) {
      if (!byField.has(id)) byField.set(id,[]);
      byField.get(id).push(message);
    }
  }
  for (const [id, details] of byField) {
    const input = $(id);
    const label = input.closest('label') || input.parentElement;
    label.classList.add('fund-field-warning');
    input.setAttribute('aria-invalid','true');
    const detail = el('small', '⚠️ '+details.join(' '), 'fund-warning-detail');
    label.append(detail);
  }
  summary.hidden = !messages.size;
  $('applyFund').disabled = blocked;
  return !blocked;
}
$('fund').addEventListener('change',()=>{if(!$('fund').hidden)showFundValidation()});
$('fund').addEventListener('input', () => {
  if($('kind').value==='twin')return;
  updateAutomaticBase(draft.Funds.Kind);
  clearTimeout(fundValidationTimer);
  fundValidationTimer = setTimeout(showFundValidation,120);
});

$('kind').onchange=()=>{try{let next=$('kind').value;if(!$('commonFields').hidden){readCommon();readSpecial(prevKind);}draft.Funds.Kind=next;if(next==='snow29'&&draft.Funds.Direction===84)draft.Funds.Direction=0;if(next==='layer66'&&!draft.Funds.layerRules?.length&&!(draft.Funds.Grid?.[3]||[]).length)draft.Funds.layerRules=Array.from({length:3},()=>({winMode:0,winCount:1,winTarget:0,lossMode:0,lossCount:1,lossTarget:0}));fundForm()}catch(e){$('kind').value=prevKind;note(e.message)}};$('applyFund').onclick=()=>{if(!showFundValidation())return;try{readCommon();readSpecial(draft.Funds.Kind);validate(draft);applySettings('fund')}catch(e){note(e.message)}};$('resetFund').onclick=()=>{draft.Funds=clone(defaultSettings().Funds);fundForm();saveDraft('fund')};
let roadImage, roadBox, roadStart, roadRows = [], roadRequest = 0;
const roadCanvas = $('roadPhoto'), roadContext = roadCanvas.getContext('2d', {willReadFrequently: true});

function paintRoadSelection() {
  roadContext.putImageData(roadImage, 0, 0);
  roadContext.strokeStyle = '#ffb52b';
  roadContext.lineWidth = Math.max(2, roadCanvas.width / 300);
  if (roadBox) roadContext.strokeRect(roadBox.left, roadBox.top, roadBox.right-roadBox.left, roadBox.bottom-roadBox.top);
  if (roadStart) roadContext.strokeRect(roadStart.x-4, roadStart.y-4, 8, 8);
}

function showRoadReview() {
  const counts = ['B','P','T'].map(side => roadRows.filter(r => r.side === side).length);
  const total = counts.reduce((a,b) => a+b, 0);
  const expected = Number($('roadExpected').value);
  const unresolved = roadRows.some(r => r.uncertain);
  $('roadImportStatus').textContent = roadRows.length
    ? `可見 ${total} 局｜莊 ${counts[0]}｜閒 ${counts[1]}｜和 ${counts[2]}` +
      (expected && expected !== total ? `｜⚠️ 平台總局數 ${expected}，相差 ${Math.abs(expected-total)} 局` : '') +
      (unresolved ? '｜請確認標有 ⚠️ 的格子' : '')
    : '未讀到牌局。請確認選到完整珠盤路，並填入正確欄數。';
  $('applyRoadImport').disabled = !total || unresolved;
}

function scanRoadSelection() {
  roadRows = [];
  $('roadReview').replaceChildren();
  const cols = Number($('roadColumns').value);
  if (!roadBox || !Number.isInteger(cols) || cols < 1 || cols > 60 ||
      (roadBox.right-roadBox.left)/cols < 10 || (roadBox.bottom-roadBox.top)/6 < 10) {
    $('roadImportStatus').textContent = '請框選完整的六列珠盤路，並填寫框內欄數。';
    $('applyRoadImport').disabled = true;
    return;
  }
  roadRows = SkyEyeRoadImport.scan(roadImage, roadBox, cols);
  for (const row of roadRows) {
    const line = el('div', null, 'road-review-row');
    const title = el('span', `第${row.column}欄第${row.row}列${row.uncertain ? ' ⚠️' : ''}`);
    const side = el('select');
    side.setAttribute('aria-label', title.textContent + '結果');
    for (const [value, label] of [['','空格'],['B','莊'],['P','閒'],['T','和']]) {
      const option = el('option',label);
      option.value = value;
      side.append(option);
    }
    side.value = row.side;
    const point = el('input');
    point.type = 'number'; point.min = '0'; point.max = '9'; point.inputMode = 'numeric';
    point.placeholder = '點數';
    point.setAttribute('aria-label', title.textContent + '點數');
    point.value = row.point ?? '';
    const check = el('button','確認');
    check.hidden = !row.uncertain;
    check.onclick = () => {
      row.uncertain = false;
      title.textContent = `第${row.column}欄第${row.row}列`;
      check.hidden = true;
      showRoadReview();
    };
    side.onchange = () => { row.side = side.value; showRoadReview(); };
    point.oninput = () => {
      row.point = point.value === '' || !point.validity.valid ? null : Number(point.value);
    };
    line.append(title, side, point, check);
    $('roadReview').append(line);
  }
  showRoadReview();
}

function autoRoadSelection() {
  if (!roadImage) return;
  const found = SkyEyeRoadImport.locate(roadImage);
  if (!found) {
    $('roadImportStatus').textContent = '找不到完整珠盤路，請點格線的兩個對角。';
    return;
  }
  roadStart = null;
  roadBox = found.box;
  $('roadColumns').value = found.columns;
  paintRoadSelection();
  scanRoadSelection();
  $('roadImportStatus').textContent = '已自動框選｜' + $('roadImportStatus').textContent;
}

$('autoRoadSelection').onclick = autoRoadSelection;

async function readRoadFile(event) {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  const request = ++roadRequest;
  roadImage = null; roadStart = null; roadBox = null; roadRows = [];
  roadCanvas.hidden = true;
  $('autoRoadSelection').hidden = true;
  $('roadReview').replaceChildren();
  $('applyRoadImport').disabled = true;
  $('roadExpected').value = '';
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (request !== roadRequest) return;
    const scale = Math.min(1, 1800 / Math.max(image.width,image.height));
    roadCanvas.width = Math.round(image.width*scale);
    roadCanvas.height = Math.round(image.height*scale);
    roadContext.drawImage(image,0,0,roadCanvas.width,roadCanvas.height);
    roadImage = roadContext.getImageData(0,0,roadCanvas.width,roadCanvas.height);
    roadCanvas.hidden = false;
    $('autoRoadSelection').hidden = false;
    autoRoadSelection();
  } catch {
    if (request === roadRequest) $('roadImportStatus').textContent = '讀不到這張圖，請改用 PNG 或 JPEG 截圖。';
  } finally {
    URL.revokeObjectURL(url);
  }
}

$('openRoadImport').onclick = () => {
  $('roadImportMode').hidden = !state.Sequence;
  $('importHelp').open=false;$('roadImportDialog').showModal();
};
$('roadPick').onchange = readRoadFile;
$('roadCamera').onchange = readRoadFile;
$('roadColumns').onchange = scanRoadSelection;
$('roadExpected').oninput = () => { if (roadRows.length) showRoadReview(); };
roadCanvas.onclick = event => {
  if (!roadImage) return;
  const bounds = roadCanvas.getBoundingClientRect();
  const p = {x: (event.clientX-bounds.left)*roadCanvas.width/bounds.width,
    y: (event.clientY-bounds.top)*roadCanvas.height/bounds.height};
  if (!roadStart) {
    roadStart = p; roadBox = null;
    scanRoadSelection();
    $('roadImportStatus').textContent = '已標記第一角，請點對角。';
  } else {
    roadBox = {left:Math.min(roadStart.x,p.x),right:Math.max(roadStart.x,p.x),
      top:Math.min(roadStart.y,p.y),bottom:Math.max(roadStart.y,p.y)};
    roadStart = null;
    scanRoadSelection();
  }
  paintRoadSelection();
};
$('roadImportDialog').addEventListener('close', () => {
  ++roadRequest;
  roadImage = null; roadStart = null; roadBox = null; roadRows = [];
  roadCanvas.hidden = true;
  roadCanvas.width = roadCanvas.height = 1;
  $('autoRoadSelection').hidden = true;
  $('roadExpected').value = '';
  $('roadReview').replaceChildren();
  $('roadImportStatus').textContent = '';
  $('applyRoadImport').disabled = true;
});
$('applyRoadImport').onclick = () => {
  const entries = roadRows.filter(row => row.side);
  if (!entries.length || roadRows.some(row => row.uncertain)) return;
  const incoming = entries.map(row => row.side).join('');
  const append = state.Sequence && $('roadImportHow').value === 'append';
  if (append && state.Sequence.endsWith(incoming)) return $('roadImportStatus').textContent='同一段牌局已在末端，請確認匯入內容';
  if ((append ? state.Sequence.length : 0) + incoming.length > 400) return $('roadImportStatus').textContent='單靴最多 400 局';
  if (state.Sequence && !append && !confirm('以匯入結果取代目前牌局？')) return;
  const expected = Number($('roadExpected').value);
  if (expected && expected !== entries.length && !confirm(`平台填寫 ${expected} 局，本次只匯入可見的 ${entries.length} 局。繼續？`)) return;
  if(!append){state.LegacyShoe=false;delete state.Pre152;delete state.Pre143;delete state.Pre144;delete state.BeforePlays;}
  pendingPairs=0;renderPairInput();
  state.SixKnown=[...(append?state.SixKnown:[]),...entries.map(row=>row.point!=null)];
  state.Points = [...(append ? state.Points : []), ...entries.map(row => row.point)];
  state.Pairs = [...(append ? state.Pairs : []), ...entries.map(() => null)];
  state.Sequence = (append ? state.Sequence : '') + incoming;
  $('roadImportDialog').close();
  save(); home();
};

function fitResultButtonLabels() {
  const ns='http://www.w3.org/2000/svg';
  for(const button of document.querySelectorAll('.entry button')){
    const label=el('span',button.textContent,'entry-label-original');
    const svg=document.createElementNS(ns,'svg');
    const text=document.createElementNS(ns,'text');
    svg.classList.add('entry-label-fit');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('focusable','false');
    text.textContent=label.textContent;
    svg.append(text);
    button.replaceChildren(label,svg);
    let bounds;
    try {bounds=text.getBBox();} catch(error) {svg.remove();continue;}
    if(bounds.width>0 && bounds.height>0){
      svg.setAttribute('viewBox',[bounds.x,bounds.y,bounds.width,bounds.height].join(' '));
      button.classList.add('entry-label-ready');
    }else svg.remove();
  }
}

document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>page(b.dataset.page));document.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{discardDraft(b.closest('.page').id);page('home')});document.querySelectorAll('[data-result]').forEach(b=>b.onclick=()=>{if(state.Sequence.length>=400)return note('單靴最多400局');state.Points.push(b.id==='luckySix'?6:null);state.SixKnown.push(true);state.Pairs.push(pendingPairs);pendingPairs=0;renderPairInput();state.Sequence+=b.dataset.result;save();home()});$('undo').onclick=()=>{state.Sequence=state.Sequence.slice(0,-1);state.Points.pop();if(state.Pre152)state.Pre152.until=Math.min(state.Pre152.until,state.Sequence.length);if(state.BeforePlays)state.BeforePlays=Math.min(state.BeforePlays,state.Sequence.length);if(state.Pre144)state.Pre144.until=Math.min(state.Pre144.until,state.Sequence.length);if(state.Pre143)state.Pre143.until=Math.min(state.Pre143.until,state.Sequence.length);state.SixKnown.pop();if(!state.Sequence)state.LegacyShoe=false;state.Pairs.pop();pendingPairs=0;renderPairInput();save();home()};$('newshoe').onclick=()=>{if(!state.Sequence)return;
const prior=state;
try{
 const active=JSON.parse(localStorage.getItem(KEY)||'{}');
 if(active.ShoeID&&(active.ShoeID!==state.ShoeID||active.Sequence!==state.Sequence))return note('其他頁面已更新，請重新整理');
 SkyTwin.archive(archiveKey,state);
}catch(e){return note('封存失敗，已保留本靴。請檢查本機空間')}
state={...prior,ShoeID:crypto.randomUUID(),Sequence:''};state.Points=[];delete state.Pre152;delete state.Pre143;delete state.Pre144;delete state.BeforePlays;state.SixKnown=[];state.LegacyShoe=false;state.Pairs=[];if(!save()){state=prior;return}pendingPairs=0;renderPairInput();home()};$('theme').onclick=()=>{state.Theme=state.Theme==='light'?'dark':'light';document.body.classList.toggle('light',state.Theme==='light');save()};
const factoryReset=$('factoryReset');
factoryReset.addEventListener('click',event=>{
  event.preventDefault();
  if(!confirm('恢復策略、籌碼與皮膚的原廠設定？目前牌路、自訂策略和已儲存組合會保留。牌局的配注紀錄會依原廠設定重新計算。'))return;
  const settings=defaultSettings();
  settings.Rules=state.Settings.Rules;
  for(const p of state.Settings.Plays)if(!settings.Plays.some(x=>x.ID===p.ID))settings.Plays.push(p);
  settings.Custom=state.Settings.Custom;
  validate(settings);
  const previous=state;
  state={...state,Settings:settings,Theme:'dark',Twin:true,TwinOnly:false,TwinRisk:{...SkyTwin.defaults},Combo:factoryCombo};
  delete state.PriorOptions;
  if(!save()){state=previous;return}
  $('twEnable').checked=true;
  showPatternOptions(settings);
  for(const x of document.querySelectorAll('#sideGrid input:checked,#cards input:checked'))x.checked=false;
  discardDraft('fund');discardDraft('strategy');
  draft=null;
  document.body.classList.remove('light');
  page('home');
  note('已恢復原廠設定，僅啟用分形孿生；使用一般籌碼法');
});
if(migrateTwin){save();note('分形孿生已改用一般籌碼法，請核對既有籌碼設定。')}
factoryReset.hidden=false;
document.body.classList.toggle('light',state.Theme==='light');$('loading').hidden=true;$('main').hidden=false;fitResultButtonLabels();home();window.addEventListener('resize',()=>{clearTimeout(window._skyResize);window._skyResize=setTimeout(()=>{if(!$('home').hidden)home(true)},120)});
})().catch(e=>{document.getElementById('loading').textContent=e.message;console.error(e)});
