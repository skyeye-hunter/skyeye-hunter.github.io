'use strict';
// V155 isolated calculation candidate. Offline simulation only; no platform connection.
// All balances and PNL are integer cents; configured stakes are whole currency units.
const SkyEyeV155 = (() => {
  const int=(x,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
  function checkConfig(c){
    if(!c||!int(c.capital,1,1000000000)||!int(c.min,1,1000000000)||!int(c.max,c.min,1000000000)||!int(c.rounds,1,50)||![2,3,4].includes(c.multiple))throw Error('操作金、關數、倍率或投注金額上下限無效');
  }
  function plan(c,balanceCents=c.capital*100){
    checkConfig(c);
    if(!int(balanceCents,0))throw Error('資金餘額無效');
    const m=BigInt(c.multiple),n=BigInt(c.rounds);
    const sum=(m**n-1n)/(m-1n),base=BigInt(balanceCents)/(100n*sum),last=base*m**(n-1n);
    const valid=base>=BigInt(c.min)&&last<=BigInt(c.max);
    return {valid,base:Number(base),last:Number(last),totalMultiplier:sum.toString(),total:Number(base*sum),rounds:c.rounds};
  }
  function limits(c,balanceCents=c.capital*100){
    checkConfig(c);
    const valid=Array.from({length:50},(_,i)=>plan({...c,rounds:i+1},balanceCents)).filter(x=>x.valid).map(x=>x.rounds);
    return {valid,max:valid.at(-1)||0};
  }
  // Peak is total settled equity, including realized gains/losses. Exposure is
  // worst-case loss of the proposed main + side stakes, supplied by the caller.
  function drawdown(peakCents,equityCents,pct,exposureCents=0){
    if(!int(peakCents,1)||!int(equityCents,0)||!int(exposureCents,0)||!int(pct,0,100))throw Error('回撤參數無效');
    const peak=Math.max(peakCents,equityCents);
    const gap=peak-equityCents;
    const limit=BigInt(peak)*BigInt(pct);
    return {peak,percent:gap*100/peak,hit:pct>0&&BigInt(gap)*100n>=limit,
      blocks:pct>0&&(BigInt(gap)*100n>=limit||(BigInt(gap)+BigInt(exposureCents))*100n>limit)};
  }
  function create(c){
    checkConfig(c);
    const p=plan(c);
    return {config:{...c},balance:c.capital*100,peak:c.capital*100,base:p.base,stage:1,stopped:p.valid?'':'起注或末關超出投注金額限制',net:0};
  }
  function next(s,direction,drawPct=0){
    if(s.stopped)return {amount:0,reason:s.stopped};
    if(!['B','P'].includes(direction))return {amount:0,reason:'觀望'};
    const exact=BigInt(s.base)*BigInt(s.config.multiple)**BigInt(s.stage-1);
    const amount=Number(exact),cost=amount*100;
    if(exact>BigInt(s.config.max)||exact<BigInt(s.config.min)||cost>s.balance)return {amount:0,reason:'限紅或資金不足'};
    if(drawdown(s.peak,s.balance,drawPct,cost).blocks)return {amount:0,reason:'回撤風控停止'};
    return {amount,reason:''};
  }
  function settle(s,direction,result,drawPct=0){
    if(!['B','P','T'].includes(result))throw Error('開獎結果無效');
    const q=next(s,direction,drawPct),out={...s};
    if(!q.amount){
      if(q.reason!=='觀望')out.stopped=q.reason;
      return {state:out,amount:0,delta:0,reason:q.reason};
    }
    if(result==='T')return {state:out,amount:q.amount,delta:0,reason:'和退'};
    const win=direction===result,delta=win?q.amount*(direction==='B'?95:100):-q.amount*100;
    out.balance+=delta;out.net+=delta;out.peak=Math.max(out.peak,out.balance);
    if(win){
      out.stage=1;
      const p=plan(out.config,out.balance);
      out.base=p.base;
      if(!p.valid)out.stopped='重算後超出投注金額限制';
    }else if(out.stage===out.config.rounds)out.stopped='末關未中停止';
    else out.stage++;
    if(drawdown(out.peak,out.balance,drawPct).hit)out.stopped||='回撤風控停止';
    return {state:out,amount:q.amount,delta,reason:win?'中':'掛'};
  }
  return {plan,limits,drawdown,create,next,settle};
})();
if(typeof module!=='undefined')module.exports=SkyEyeV155;
