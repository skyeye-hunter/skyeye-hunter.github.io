'use strict';

const SkyEyeSnapshot=(()=>{
  const $=id=>document.getElementById(id);
  const value=control=>control?.selectedOptions?.[0]?.textContent.trim() ||
    control?.value?.trim() || '—';

  function fieldRows(section){
    return Array.from(section.querySelectorAll('label')).flatMap(label=>{
      const field=label.querySelector('input,select');
      if(!field || field.closest('[hidden]'))return [];
      const name=Array.from(label.childNodes).filter(node=>node.nodeType===3)
        .map(node=>node.textContent).join('').trim();
      return name ? [name+'｜'+value(field)] : [];
    });
  }

  function strategySections(draft,catalog,combo){
    const options=Array.from(document.querySelectorAll('.pattern-options input:checked'),input=>
      input.closest('label').textContent.trim());
    const sections=[];
    if(options.length || $('patternGraphics')){
      sections.push(['已選策略', options.length?[options.join('、')]:['未勾選']]);
    }
    if($('patternGraphics').checked)sections.push(['圖形判斷設定', ['組合｜'+combo,...fieldRows($('mode').closest('.formgrid'))]]);
    if($('patternTreasures').checked&&draft.SideRules)sections.push(['三寶＋幸運6',[
      draft.SideMode==='profit'?'剩餘獲利金｜和 5%・對各 2.5%・幸運6 3%（1:12）':'只統計與提示',
      ...draft.SideRules.map((a,i)=>['和局','對子',draft.SideMode==='profit'?'幸運6':'幸運6（僅提示）'][i]+'｜'+(a.join('、')||'未勾選'))]]);
    if(!$('patternGraphics').checked)return sections;
    const selected=new Set(draft.Keys);
    const byCategory=new Map();
    for(const {rule} of catalog.cards){
      if(!selected.has(rule.Key))continue;
      if(!byCategory.has(rule.Category))byCategory.set(rule.Category,[]);
      byCategory.get(rule.Category).push(rule.Name);
    }
    for(const [category,names] of byCategory)sections.push([category,[names.join('、')]]);
    if(!byCategory.size)sections.push(['圖形項目',['未勾選']]);
    return sections;
  }

  function fundSections(){
    const [first]=Array.from($('fund').querySelectorAll(':scope > .panel'));
    const special=$('special');
    const sections=[['籌碼設定',fieldRows(first)]];
    for(const part of special.children){
      const lines=fieldRows(part);
      for(const row of part.querySelectorAll('.line')){
        const title=row.querySelector('span')?.textContent.trim();
        const fields=Array.from(row.querySelectorAll('select,input'),value);
        if(title&&fields.length)lines.push([title,...fields].join('｜'));
      }
      if(lines.length)sections.push([part.querySelector('h2')?.textContent.trim()||'',lines]);
    }
    return sections;
  }

  function draw(title,sections){
    const width=540, inset=24;
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    if(!ctx)throw Error('無法建立設定快照');
    const family='system-ui, -apple-system, "Microsoft JhengHei", sans-serif';
    const lines=[];
    let y=25;
    function add(text,size,color,bold=false){
      const font=(bold?'700 ':'')+size+'px '+family;
      const lineHeight=Math.ceil(size*1.45);
      ctx.font=font;
      let line='';
      for(const letter of text){
        if(line&&ctx.measureText(line+letter).width>width-inset*2){
          lines.push({line,y,font,color});
          y+=lineHeight;
          line='';
        }
        line+=letter;
      }
      if(line){
        lines.push({line,y,font,color});
        y+=lineHeight;
      }
    }
    add('天眼獵手｜'+title,25,'#e2c17c',true);
    for(const [heading,rows] of sections){
      y+=12;
      if(heading)add(heading,18,'#e2c17c',true);
      for(const row of rows)add(row,17,'#eff1f4');
    }
    const height=y+18;
    const scale=Math.min(2,8192/height,Math.sqrt(12000000/(width*height)));
    canvas.width=Math.ceil(width*scale);
    canvas.height=Math.ceil(height*scale);
    ctx.scale(scale,scale);
    ctx.fillStyle='#151a20';
    ctx.fillRect(0,0,width,height);
    ctx.textBaseline='top';
    for(const {line,y,font,color} of lines){
      ctx.font=font;
      ctx.fillStyle=color;
      ctx.fillText(line,inset,y);
    }
    return canvas.toDataURL('image/png');
  }

  function bind(getStrategy,notify){
    const dialog=$('settingsSnapshotDialog');
    const preview=$('settingsSnapshotImage');
    const download=$('settingsSnapshotDownload');
    function show(title,sections){
      const source=draw(title,sections);
      $('settingsSnapshotTitle').textContent=title;
      preview.alt=sections.map(([heading,rows])=>[heading,...rows].filter(Boolean).join('。')).join('。');
      preview.src=source;
      download.href=source;
      download.download='天眼獵手_'+title+'.png';
      dialog.showModal();
      preview.parentElement.scrollTop=0;
    }
    $('strategySnapshot').addEventListener('click',()=>{
      try{
        const {settings,catalog,combo}=getStrategy();
        show('策略設定快照',strategySections(settings,catalog,combo));
      }catch(error){notify(error.message);}
    });
    $('fundSnapshot').addEventListener('click',()=>{
      try{show('籌碼設定快照',fundSections());}catch(error){notify(error.message);}
    });
    dialog.addEventListener('close',()=>{
      preview.removeAttribute('src');
      download.removeAttribute('href');
    });
  }

  return {bind};
})();
