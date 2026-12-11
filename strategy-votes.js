'use strict';

const SkyEyeVotes = (() => {
  const banker = 66, player = 80;
  const openingRounds = 6;
  const opposite = side => side === banker ? player : banker;
  const strategies = [
    ['graphics', 'patternGraphics', '圖形判斷'],
    ['majority', 'patternMajority', '三株路・多數法'],
    ['first', 'patternFirst', '三株路・首顆法'],
    ['reverse', 'patternReverse', '三株路・本欄首顆反打'],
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

  function trace(sequence, options, graphicVote, settled) {
    const columns = [], rounds = [];
    let previous = [], group = [], stopMajority = false, stopFirst = false, stopReverse = false;
    let trend = true, losses = 0, firstAfterSwitch = false, last = 0;
    for (let i = 0; i <= sequence.length; i++) {
      const canRecommend=i>=openingRounds;
      const votes = [];
      const add = (key, side) => {
        if (canRecommend && options[key] && (side === banker || side === player)) {
          votes.push({key,Source:strategies.find(item=>item[0]===key)[2],Name:'',Side:side});
        }
      };
      if (canRecommend && options.graphics) add('graphics',graphicVote(i));
      if (previous.length && !stopMajority) add('majority', previous.filter(v=>v===banker).length>=2?banker:player);
      if (!stopFirst) add('first',previous[0]);
      if (group.length && !stopReverse) add('reverse',opposite(group[0]));
      const tri = canRecommend && options.triPower && last ? (trend?last:opposite(last)) : 0;
      add('triPower',tri);
      if (options.operator) add('operator',askRoad(columns));
      const decision=tally(votes);
      rounds.push({...decision,votes});
      const result=sequence.charCodeAt(i);
      if (result!==banker && result!==player) continue;

      const actual=settled?.[i];
      const fundedHit=actual ? actual.Stake>0 && actual.Side===result : decision.Side===result;
      if (fundedHit) {
        if (votes.some(v=>v.key==='majority'&&v.Side===result)) stopMajority=true;
        if (votes.some(v=>v.key==='first'&&v.Side===result)) stopFirst=true;
      }
      if (votes.some(v=>v.key==='reverse'&&v.Side===result)) stopReverse=true;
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
        stopMajority=stopFirst=stopReverse=false;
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

  function quote(sequence, options, graphicVote, settings, fundCall, previousRows) {
    let rounds=trace(sequence,options,graphicVote,previousRows);
    for(let i=0;i<=sequence.length+1;i++){
      const fund=fundCall(settlementSettings(sequence,rounds,settings));
      const rows=fund.Rows||[];
      if (!settings.Funds.Direction &&
          (fund.ActualSide!==rounds.at(-1).Side || rows.length!==sequence.length ||
           rows.some((row,n)=>row.Stake>0 && row.Side!==rounds[n].Side))) {
        throw Error('策略方向與結算不一致');
      }
      const settled=trace(sequence,options,graphicVote,rows);
      if (rounds.every((round,n)=>round.Side===settled[n].Side)) {
        return {rounds:settled,fund,settingsAt:length=>settlementSettings(
          sequence.slice(0,length),settled.slice(0,length+1),settings
        )};
      }
      rounds=settled;
    }
    throw Error('三株路結算重算未收斂');
  }

  return {openingRounds,strategies,askRoad,tally,trace,quote};
})();
if (typeof module!=='undefined') module.exports=SkyEyeVotes;
