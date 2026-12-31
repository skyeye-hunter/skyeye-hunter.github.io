'use strict';
// Run with node v155-history.test.js (no browser or real records required).
function runHistoryTests(twin){
 const passed=[],check=(ok,n)=>{if(!ok)throw Error(n);passed.push(n)};
 check(twin.sampleCount(0)===500&&twin.sampleCount(42)===458&&twin.sampleCount(500)===0&&twin.sampleCount(600)===0,'capacity fills only missing slots');
 let a=twin.sampleSequence(0);
 check(a.length===70&&/^[BPT]+$/.test(a),'valid sample length and alphabet');
 check(a===twin.sampleSequence(0)&&a!==twin.sampleSequence(1),'deterministic distinct seeds');
 const samples=Array.from({length:500},(_,i)=>twin.sampleSequence(i));
 check(new Set(samples).size===500,'500 unique sample sequences');
 const all=samples.join(''),b=all.split('B').length-1,p=all.split('P').length-1,t=all.split('T').length-1;
 check(all.length===35000&&Math.abs(b/all.length-.46)<.02&&Math.abs(p/all.length-.445)<.02&&Math.abs(t/all.length-.095)<.02,'35000 modeled categorical outcomes');
 const seq='B'.repeat(14)+'PTBPPBBTTB',d=twin.analyze(seq,true);
 check(d.records.length===seq.length&&d.records.slice(0,13).every(x=>x.outcome==='O'),'opening observation recorded');
 check(d.records[13].pick==='B'&&d.records[13].outcome==='W','first eligible signal settled');
 check(d.records.every((row,i)=>row.pick===twin.classify(seq.slice(0,i)).pick),'no future outcome leakage');
 const extended=twin.analyze(seq+'PPPTB',true);
 check(JSON.stringify(d.records)===JSON.stringify(extended.records.slice(0,seq.length)),'appending results cannot rewrite prior signals');
 const counts=d.rows.get('分形孿生');
 check(counts.W===d.records.filter(x=>x.outcome==='W').length&&counts.L===d.records.filter(x=>x.outcome==='L').length&&counts.T===d.records.filter(x=>x.outcome==='T').length,'records and aggregate agree');
 check(d.streak.maxWin===Math.max(0,...d.records.map(x=>x.win))&&d.streak.maxLoss===Math.max(0,...d.records.map(x=>x.loss)),'streak summary agrees with details');
 check(d.records.filter(x=>x.outcome==='T'||x.outcome==='O').every(x=>x.round===1||(x.win===d.records[x.round-2].win&&x.loss===d.records[x.round-2].loss)),'ties and observation do not advance or reset streak');
 check(twin.analyze(seq).records.length===0&&JSON.stringify([...twin.analyze(seq).rows])===JSON.stringify([...d.rows]),'aggregate path remains compatible');
 check(twin.analyze('').streak.observe===0&&twin.analyze('',true).records.length===0,'empty shoe supported');
 let err=false;try{twin.sampleSequence(500)}catch(e){err=true}check(err,'invalid simulated index rejected');
 return {passed,distribution:{B:b,P:p,T:t}};
}
if(typeof require!=='undefined'&&typeof module!=='undefined'&&require.main===module){
 const fs=require('node:fs');const twin=new Function(fs.readFileSync(require('node:path').join(__dirname,'twin.js'),'utf8')+'\nreturn SkyTwin')();
 console.log(runHistoryTests(twin));
}
