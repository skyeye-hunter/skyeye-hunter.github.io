'use strict';

window.SkyEyeRoadImport = (() => {
  const colors = ['B', 'P', 'T'];

  function color(r, g, b) {
    if (r > g * 1.45 && r > b * 1.35 && r - g > 45) return 0;
    if (b > r * 1.45 && b > g * 1.18 && b - r > 45) return 1;
    if (g > r * 1.35 && g > b * 1.2 && g - r > 35) return 2;
    return -1;
  }

  function digitMask(width, height, isInk) {
    let x0 = width, y0 = height, x1 = -1, y1 = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      if (!isInk(x, y)) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (x1 < x0 || y1 < y0) return null;
    return {
      ratio: (x1 - x0 + 1) / (y1 - y0 + 1),
      height: y1 - y0 + 1,
      bits: Array.from({length: 192}, (_, i) =>
        isInk(x0 + Math.round((i % 12) * (x1 - x0) / 11),
          y0 + Math.round(Math.floor(i / 12) * (y1 - y0) / 15)))
    };
  }

  // Each hexadecimal pattern is a normalized 12 × 16 digit mask.
  const digitTemplates = [
    [0, 0.6538, '0f03fc3fc70ef0ff0ff0ff0ff0ff0ff0ff0f70e3fc3fc0f0'],
    [1, 0.6923, '0f03f07f06700700700700700700700700700707ffffffff'],
    [2, 0.7308, '0f03fc7fe70e70e00e00e03c0780f01c03c0700fffffffff'],
    [3, 0.7308, '0f03fc7fe70e70e00e01e0f80f801e00f60ff0e7fe7fe0f0'],
    [4, 0.7692, '0380780780f80d8198198318718618fffffffff018018018'],
    [5, 0.7308, '7fe7fe7fe7007007787fe79e70f00700760770e7fe3fc0f0'],
    [6, 0.7308, '0f01fc3fe70e7007006fc7fef0e70f70770f70e3fe1fc0f0'],
    [7, 0.6538, 'fffffffff00f00c01c0380700700f00e00e01c01c01c01c0'],
    [8, 0.7308, '0f03fe7fe70e70e70e78e1f81fc70ef07e07f0f7fe7fe0f0'],
    [9, 0.7308, '0f03fc7fe70ef0ef0e70f70f7ff3f600e00e70e7fc3f80f0'],
    [0, 0.7931, '0e03f87fc71e70ef0ef0ef0ef0ef0ef0e70e71e7fc3f80e0'],
    [1, 0.7143, '1f0ff0ff0cf00f00f00f00f00f00f00f00f00f07ff7ff7ff'],
    [2, 0.6897, '1f0ffcffec1f81f00f01e01e07c0f81f03e0780fffffffff'],
    [3, 0.6897, '1f07fe7fe01f00f01e1fc1f81fe01f00f00f01fffeffc3f0'],
    [4, 0.8214, '03c07c0fc0fc1fc1bc33c73c63ce3cfffffffff03c03c03c'],
    [5, 0.7500, '7fe7fe7fe7007007f07fc7fe63e01f00f81ee3effeffc1e0'],
    [6, 0.7586, '0781fe3fe7807807007fc7fef8f70f70770f78f3fe1fc070'],
    [7, 0.7143, 'fffffffff00f01e01e03c0780780780f00f01e01e01e03c0'],
    [8, 0.7586, '0f03fe7fe70e70e70e3fe1f87fe70ef0ff0f70f7fe3fe0f0'],
    [9, 0.7586, '0f03fc7fc70ef0ef0ef0f71f7ff3ff00e00e41e7fc7f81e0'],
    [0, 0.6923, '0e07fc70c606c06c06c06c07c07c06c06c0660671c3fc0e0'],
    [1, 0.6154, '0603e07e0460060060060060060060060060060060ffffff'],
    [2, 0.6538, '0f03fc70ee0700700700e00c0380700c0180300600ffffff'],
    [3, 0.6538, '0f03fc70ee0700700600c0f00fc007003003c0370e3fe0f0'],
    [4, 0.7308, '0080380380680c80c8188308608608ffffff008008008008'],
    [5, 0.6538, '7fe7fe6006006006007fcf0e407003003003c0770e7fc0f0'],
    [6, 0.6538, '0703fc30e700600600cfcf0ee07e03e0360360330e3fc0f0'],
    [7, 0.6538, 'ffffff00300c00c01c0300300300600c00c00c00c00c00c0'],
    [8, 0.6538, '0f039c70ee07e0760630c1f839ce07c03c03c0370e39e0f0'],
    [9, 0.6538, '0f03fc70ce06c03c03c0360770f3f300300760670c3fc0f0']
  ].map(([value, ratio, encoded]) => ({
    value, ratio, bits: [...encoded].flatMap(hex => {
      const nibble = parseInt(hex, 16);
      return [8, 4, 2, 1].map(bit => Boolean(nibble & bit));
    })
  }));

  function scan(image, box, columns, templates = digitTemplates) {
    const rows = [];
    const cellWidth = (box.right - box.left) / columns;
    const cellHeight = (box.bottom - box.top) / 6;
    for (let c = 0; c < columns; c++) for (let r = 0; r < 6; r++) {
      const cx = box.left + (c + .5) * cellWidth;
      const cy = box.top + (r + .5) * cellHeight;
      const hits = [0, 0, 0];
      const pixel = (x, y) => (Math.floor(y) * image.width + Math.floor(x)) * 4;
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
        if (i * i + j * j > 36) continue;
        const k = pixel(cx + i * cellWidth / 16, cy + j * cellHeight / 16);
        const key = color(image.data[k], image.data[k + 1], image.data[k + 2]);
        if (key >= 0) hits[key]++;
      }
      const strongest = Math.max(...hits);
      if (strongest < 10) {
        rows.push(null);
        continue;
      }
      const tone = hits.indexOf(strongest);
      const uncertain = strongest < 25 || strongest < 1.8 * (hits.reduce((a, b) => a + b, 0) - strongest);
      const size = 36;
      const mask = digitMask(size, size, (x, y) => {
        const dx = (x / (size - 1) - .5) * .78;
        const dy = (y / (size - 1) - .5) * .86;
        if (dx*dx + dy*dy > .35*.35) return false;
        const k = pixel(cx + dx * cellWidth, cy + dy * cellHeight);
        return image.data[k] > 193 && image.data[k+1] > 193 && image.data[k+2] > 193;
      });
      const scores = mask && mask.height >= 20 ? templates.map(t => ({
        value: t.value,
        error: t.bits.reduce((n, b, i) => n + Number(b !== mask.bits[i]), 0) / 192 +
          Math.abs(t.ratio - mask.ratio) * .45
      })).sort((a, b) => a.error - b.error) : [];
      const best = scores[0];
      const next = best && scores.find(s => s.value !== best.value);
      const point = best && best.error < .24 && next && next.error - best.error > .035 ? best.value : null;
      rows.push({side: colors[tone], point, uncertain, column: c + 1, row: r + 1});
    }
    while (rows.length && rows[rows.length - 1] === null) rows.pop();
    return rows.map((entry, i) => entry || {
      side: '', point: null, uncertain: true, column: Math.floor(i / 6) + 1, row: i % 6 + 1
    });
  }

  // The supported scoreboard places a six-row bead grid at the left of a wide white panel.
  function locate(image) {
    const {width,height,data}=image;
    const pale=(x,y)=>{
      const i=(Math.floor(y)*width+Math.floor(x))*4;
      return data[i]>217 && data[i+1]>217 && data[i+2]>217 && data[i+3]>240;
    };
    const candidates=[];
    const step=Math.max(1,Math.round(width/620));
    let priorWide=false;
    for(let y=step; y<height; y+=step){
      let bestLeft=0,bestWidth=0,start=0;
      for(let x=0; x<=width; x+=step){
        if(x<width && pale(x,y)) continue;
        if (x-start>bestWidth){bestLeft=start;bestWidth=x-start;}
        start=x+step;
      }
      const wide=bestWidth>=width*.55;
      if(wide && !priorWide){
        const cell=bestWidth*.05085, top=y+bestWidth*.011;
        const left=bestLeft+bestWidth*.027;
        const box={left,top,right:left+cell*6,bottom:top+cell*6};
        if(box.bottom<height && box.right<width && cell>=12){
          const right=bestLeft+bestWidth*.91;
          const background=Array.from({length:5},(_,i)=>pale(right,top+(i+.5)*cell));
          if(background.filter(Boolean).length>=4)candidates.push({box,columns:6,width:bestWidth});
        }
      }
      priorWide=wide;
    }
    for(const candidate of candidates.reverse()) {
      const rows=scan(image,candidate.box,candidate.columns);
      if(rows.length>=3 && rows.every(row=>row.side && !row.uncertain))return candidate;
    }
    return null;
  }

  return {scan,locate};
})();
