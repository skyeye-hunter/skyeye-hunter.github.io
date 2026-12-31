'use strict';
// V155 Rev1: offline chronological simulation; settled account values are cents.
const SkyEyeReplay = ((core)=>{
  const units=n=>Number(String(n).replaceAll(',',''));
  const cents=n=>Math.round(units(n)*100);
  const empty=()=>({tie:0,bankerPair:0,playerPair:0,lucky:0});
  const sum=a=>Object.values(a||{}).reduce((s,n)=>s+Number(n||0),0);
  const sideNet=b=>b.reduce((s,x)=>s+(x.delta??0),0);
  const exposure=(main,side)=>cents(main)+cents(sum(side));
  const fmt=n=>String(Math.round(n/100));
  const stopRisk='回撤風控停止',unknown='副注結果未確認，暫停配注';
  function risk(peak,equity,pct,cost=0){
    if(equity<0)return {blocks:true,hit:true,percent:100};
    return core.drawdown(peak,equity,pct,cost);
  }
  function scan({capital,pct,rows,settlements=new Map(),currentMain=0,currentSide=empty()}){
    let equity=capital*100,peak=equity,maxGap=0,maxPct=0,cut=rows.length,reason='';
    const update=()=>{peak=Math.max(peak,equity);maxGap=Math.max(maxGap,peak-equity);maxPct=Math.max(maxPct,100*(peak-equity)/peak)};
    for(let i=0;i<rows.length;i++){
      const row=rows[i],bets=settlements.get(row.N)||[];
      const cost=cents(row.Stake)+bets.reduce((s,b)=>s+cents(b.amount),0);
      if(risk(peak,equity,pct,cost).blocks){cut=i;reason=stopRisk;break}
      equity+=row.Delta+sideNet(bets);update();
      if(bets.some(b=>b.delta===null)){cut=i+1;reason=unknown;break}
      if(risk(peak,equity,pct).hit){cut=i+1;reason=stopRisk;break}
    }
    if(!reason&&risk(peak,equity,pct,exposure(currentMain,currentSide)).blocks)reason=stopRisk;
    return {cut,reason,equity,peak,maxGap,maxPct};
  }
  function snow({sequence,directions,config,drawPct=0,target=0,stop=0,sideAt=()=>({amounts:empty(),bets:[]})}){
    let s=core.create(config),mainPNL=0,sidePNL=0,mainTurn=0,sideTurn=0,W=0,L=0,T=0,Skip=0,maxGap=0,maxPct=0;
    const rows=[],settlements=new Map();
    const enforce=(q,side)=>{
      if(s.stopped)return s.stopped;
      const cost=exposure(q.amount,side);
      if(target>0&&s.net>=target*100)return '停利';
      if(stop>0&&(s.net<=-stop*100||cost>stop*100+s.net))return '停損';
      if(cost>s.balance)return '資金不足';
      if(drawPct&&risk(s.peak,s.balance,drawPct,cost).blocks)return stopRisk;
      return '';
    };
    let currentMain=0,currentSide=empty(),actual=0;
    for(let i=0;i<=sequence.length;i++){
      const direction=directions[i]||0,code=direction===66?'B':direction===80?'P':'';
      const q=core.next(s,code);
      if(!s.stopped&&q.reason&&q.reason!=='觀望')s.stopped=q.reason;
      const opening={Stake:String(q.amount),ActualSide:direction,State:{PNL:s.net,Locked:0,Paused:s.stopped}};
      let proposal=s.stopped?{amounts:empty(),bets:[]}:sideAt(i,opening);
      let reason=enforce(q,proposal.amounts);
      if(reason){s.stopped=reason;proposal={amounts:empty(),bets:[]}}
      const amount=reason?0:q.amount;
      if(i===sequence.length){currentMain=amount;currentSide=proposal.amounts;actual=direction;break}
      const result=sequence[i],N=i+1,priorPeak=s.peak;
      let delta=0,label=s.stopped||'觀望',won=false;
      if(amount){
        const settled=core.settle(s,code,result);
        s=settled.state;delta=settled.delta;label=settled.reason;won=label==='中';
        if(label==='中')W++;else if(label==='掛')L++;else if(label==='和退')T++;
        mainTurn+=cents(amount);mainPNL+=delta;
      }else Skip++;
      const bets=proposal.bets||[],extra=sideNet(bets);
      if(bets.length){settlements.set(N,bets);sideTurn+=bets.reduce((v,b)=>v+cents(b.amount),0);sidePNL+=extra}
      s.balance+=extra;s.net+=extra;s.peak=Math.max(priorPeak,s.balance);
      maxGap=Math.max(maxGap,s.peak-s.balance);maxPct=Math.max(maxPct,100*(s.peak-s.balance)/s.peak);
      if(won&&(!s.stopped||s.stopped==='重算後超出投注金額限制')){
        if(s.balance<0)s.stopped='資金不足';
        else {const plan=core.plan(config,s.balance);s.base=plan.base;s.stopped=plan.valid?'':'重算後超出投注金額限制'}
      }
      if(bets.some(b=>b.delta===null))s.stopped||=unknown;
      if(target>0&&s.net>=target*100)s.stopped||='停利';
      if(stop>0&&s.net<=-stop*100)s.stopped||='停損';
      if(drawPct&&risk(s.peak,s.balance,drawPct).hit)s.stopped||=stopRisk;
      rows.push({N,Side:direction,Result:result.charCodeAt(0),Stake:amount,Delta:delta,PNL:mainPNL,Label:label});
    }
    return {fund:{Rows:rows,ActualSide:actual,Stake:String(currentMain),State:{W,L,T,Skip,PNL:mainPNL,Locked:0,Turnover:mainTurn,Paused:s.stopped},Wallet:fmt(config.capital*100+mainPNL),Profit:fmt(mainPNL),Position:'第 '+s.stage+'/'+config.rounds+' 關',Turnover:fmt(mainTurn),Locked:'0',Drawdown:fmt(maxGap)},
      side:{settlements,next:{tie:50,pair:50},delta:sidePNL,turnover:sideTurn,drawdown:maxGap},currentSide,draw:{maxPct,maxGap,peak:s.peak,equity:s.balance,reason:s.stopped}};
  }
  return {scan,snow,empty,sum};
})(SkyEyeV155);
if(typeof module!=='undefined')module.exports=SkyEyeReplay;
