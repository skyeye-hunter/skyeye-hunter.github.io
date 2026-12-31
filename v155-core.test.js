'use strict';
// Run from repository root: node v155-core.test.js
const run=(core)=>{
  const check=(condition,name)=>{if(!condition)throw Error(name);passed.push(name)};
  const passed=[],c={capital:150,min:10,max:100,rounds:4,multiple:2};
  let s=core.create(c);
  check(core.plan(c).base===10&&core.plan(c).last===80&&core.plan(c).total===150,'150 / 15 = 10; last 80');
  check(core.limits(c).max===4,'maximum valid rounds');
  check(core.next(s,'B').amount===10,'first stake');
  s=core.settle(s,'B','P').state;
  check(s.stage===2&&s.base===10&&core.next(s,'B').amount===20,'loss advances without recalculating');
  s=core.settle(s,'B','T').state;
  check(s.stage===2&&s.balance===14000,'tie leaves stage and funds unchanged');
  s=core.settle(s,'P','P').state;
  check(s.stage===1&&s.balance===16000&&s.base===10,'win restarts with actual settled net');
  s=core.create(c);
  for(let i=0;i<4;i++)s=core.settle(s,'B','P').state;
  check(s.balance===0&&s.stopped==='末關未中停止'&&core.next(s,'B').amount===0,'terminal loss cannot restart');
  s=core.create({...c,capital:1500,max:1500});
  s=core.settle(s,'P','P').state;
  check(s.base===106&&s.balance===160000,'whole-unit recalculation after profit');
  check(core.plan({...c,rounds:50,multiple:4}).totalMultiplier==='422550200076076467165567735125','50-round exact BigInt denominator');
  check(!core.plan({...c,rounds:5}).valid,'minimum stake validation');
  check(!core.plan({...c,max:79}).valid,'maximum stake validation');
  check(core.drawdown(1200000,1080000,10).hit,'drawdown threshold including positive lifetime PNL');
  check(core.drawdown(1200000,1100000,10,30000).blocks,'pre-settlement combined exposure guard');
  check(!core.drawdown(1200000,1100000,10,20000).blocks,'exact boundary allowed before settlement');
  check(!core.drawdown(1200000,1080000,0,100000).blocks,'disabled guard preserves behavior');
  check(core.next(core.create(c),'B',5).amount===0,'new plan blocked when next stake exceeds drawdown budget');
  check(core.next(core.create(c),'').amount===0,'observation does not advance');
  return passed;
};
if(typeof require!=='undefined'&&typeof module!=='undefined'&&require.main===module){
  const passed=run(require('./v155-core.js'));console.log(passed.length+' passed',passed);
}
