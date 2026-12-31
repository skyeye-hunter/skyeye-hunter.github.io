'use strict';

const SkyEyeVotes = (() => {
  const banker = 66, player = 80;
  const openingRounds = 6;
  const opposite = side => side === banker ? player : banker;
  const strategies = [
    ['graphics', 'patternGraphics', '圖形判斷'],
    ['majority', 'patternMajority', '三株路・多數法'],
    ['first', 'patternFirst', '三株路・首顆法'],
    ['formation', 'patternFormation', '三株路・型態法'],
    ['triPower', 'patternTriPower', 'Tri-Power'],
    ['operator', 'patternOperator', '天眼 操盤手'],
    ['treasures', 'patternTreasures', '三寶訊號']
  ];

  function asksRed(columns, side) {
    const c = columns.length - 1;
    const last = columns[c];
    return [1, 2, 3].every(offset => {
      if (!last) return false;
      if (last.side !== side) {
        return c >= offset && last.length === columns[c-offset].length;
      }
      if (c < offset) return false;
      const prior = columns[c-offset].length;
      return prior !== last.length;
    });
  }

  function askRoad(columns) {
    const b = asksRed(columns, banker), p = asksRed(columns, player);
    return b === p ? 0 : b ? banker : player;
  }

  function tally(votes) {
    const B = votes.filter(v => v.Side === banker).length;
    const P = votes.filter(v => v.Side === player).length;
    return {B,P,Side:B===P?0:B>P?banker:player,Share:B+P?100*Math.max(B,P)/(B+P):0};
  }

  const formationNames=['連','連跳','跳連','跳'];
  function formationKind(group) {
    return Number(group[0]!==group[1])*2+Number(group[1]!==group[2]);
  }

  function trace(sequence, options, graphicVote) {
    const columns = [], rounds = [];
    const formationCounts=formationNames.map(()=>0);
    const trioKeys=['majority','first','formation'];
    const stopped=new Set();
    let previous=[], group=[], formationNote='';
    let trend = true, losses = 0, firstAfterSwitch = false, last = 0;
    for (let i = 0; i <= sequence.length; i++) {
      const canRecommend=i>=openingRounds;
      const votes = [];
      const add = (key, side, note='') => {
        if (canRecommend && options[key] && (side === banker || side === player)) {
          votes.push({key,Source:strategies.find(item=>item[0]===key)[2],Name:note,Side:side});
        }
      };
      if (canRecommend && options.graphics) add('graphics',graphicVote(i));
      if (previous.length) {
        if (!stopped.has('majority')) add('majority',previous.filter(v=>v===banker).length>=2?banker:player);
        if (!stopped.has('first')) add('first',previous[0]);
        if (!stopped.has('formation')) add('formation',previous[group.length],formationNote);
      }
      const tri = canRecommend && options.triPower && last ? (trend?last:opposite(last)) : 0;
      add('triPower',tri);
      if (options.operator) add('operator',askRoad(columns));
      if(canRecommend&&options.twin){const f=SkyTwin.classify(sequence.slice(0,i));if(f.pick)votes.push({key:'twin',Source:'分形孿生',Name:f.grade,Side:f.pick.charCodeAt(0)});}
      const decision=tally(votes);
      rounds.push({...decision,votes});
      const result=sequence.charCodeAt(i);
      if (result!==banker && result!==player) continue;

      for (const vote of votes) {
        if (trioKeys.includes(vote.key) && vote.Side===result) stopped.add(vote.key);
      }
      if (tri) {
        if (tri===result) {
          losses=0;
          firstAfterSwitch=false;
        } else if (firstAfterSwitch) {
          trend=!trend;
          losses=0;
          firstAfterSwitch=false;
        } else if (++losses===2) {
          trend=!trend;
          losses=0;
          firstAfterSwitch=true;
        }
      }
      group.push(result);
      if (group.length===3) {
        previous=group;
        group=[];
        stopped.clear();
        const kind=formationKind(previous);
        const count=++formationCounts[kind];
        formationNote=formationCounts.every((other,index)=>index===kind || count>other)
          ? '加強 '+formationNames[kind] : '';
      }
      const column=columns.at(-1);
      if (column?.side===result) column.length++;
      else columns.push({side:result,length:1});
      last=result;
    }
    return rounds;
  }

  function settlementSettings(sequence, rounds, settings) {
    const source='棋盤路';
    // The existing WASM accepts transient rules for replay. Two opposing wildcards
    // cancel in the vote and keep the pattern-break policy from delaying the supplied directions.
    const rules=[banker,player].map(Next=>({
      ID:'VoteAnchor'+Next,Name:'回放定位',Source:source,Kind:'sequence',Pattern:'?',Next,Mirror:false
    }));
    for(let i=1;i<rounds.length;i++){
      const side=rounds[i].Side;
      if(!side)continue;
      const start=Math.floor((i-1)/6)*6;
      const target=i-start, cols=Math.ceil((target+1)/6);
      const pattern=(sequence[start]+'?'.repeat(target-1)+String.fromCharCode(side)).padEnd(cols*6,'?');
      rules.push({
        ID:'VoteRound'+i,Name:'逐局方向',Source:source,Kind:'board',Pattern:pattern,
        Cols:cols,Start:start+1,Min:target,Target:-1,Next:0,Mirror:false
      });
    }
    return {
      ...settings, Rules:rules, Keys:rules.map(r=>'棋盤幾何/'+r.ID), Mode:'majority',
      PatternOptions:{graphics:true,majority:false,first:false}, Retry:{Enabled:false,Threshold:51,Max:1}
    };
  }

  function quote(sequence, options, graphicVote, settings, fundCall) {
    const rounds=trace(sequence,options,graphicVote);
    const fund=fundCall(settlementSettings(sequence,rounds,settings));
    const rows=fund.Rows||[];
    if (!settings.Funds.Direction &&
        (fund.ActualSide!==rounds.at(-1).Side || rows.length!==sequence.length ||
         rows.some((row,n)=>row.Stake>0 && row.Side!==rounds[n].Side))) {
      throw Error('策略方向與結算不一致');
    }
    return {rounds,fund,settingsAt:length=>settlementSettings(
      sequence.slice(0,length),rounds.slice(0,length+1),settings
    )};
  }

  return {openingRounds,strategies,askRoad,tally,trace,quote};
})();
if (typeof module!=='undefined') module.exports=SkyEyeVotes;
