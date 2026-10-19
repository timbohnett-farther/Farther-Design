(() => {
const F="font-family:'Fakt Pro','Fakt',system-ui,sans-serif;";
const A="font-family:'ABC Arizona Text',Georgia,serif;";
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const md=s=>String(s).replace(/\*\*(.+?)\*\*/g,'<strong style="font-weight:600">$1</strong>');
let D={};
const tag=(t,kind)=>{if(!t)return'';const aqua=kind==='case';return '<div style="position:absolute;top:60px;right:100px;z-index:2;'+F+'font-size:24px;color:'+(aqua?'#1D7682':'#92643C')+';border:1.5px solid '+(aqua?'#1D7682':'#92643C')+';border-radius:9999px;padding:6px 18px;background:'+(aqua?'#EEF8FA':'#F4ECDD')+'">'+t+'</div>';};
const eyebrow=(t,dark)=>'<div style="'+F+'font-size:24px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:'+(dark?'#D8BD96':'#92643C')+';display:flex;align-items:center;gap:14px"><span style="width:10px;height:10px;border-radius:50%;background:#C9A36A"></span>'+t+'</div>';
const title=(t,dark,size)=>'<div style="'+A+'font-weight:300;font-size:'+(size||60)+'px;line-height:1.08;letter-spacing:-.03em;color:'+(dark?'#F8F4F0':'#333333')+';max-width:1480px;text-wrap:pretty">'+t+'</div>';
const footer=(src,dark)=>'<div style="position:absolute;left:100px;right:100px;bottom:40px;display:flex;justify-content:space-between;align-items:flex-end;gap:40px;'+F+'font-size:24px;color:'+(dark?'#C9C9C9':'#5B6A71')+';border-top:1.5px solid '+(dark?'rgba(248,244,240,.22)':'#E3D3C5')+';padding-top:12px"><span>General education'+(src?' · Source: '+src:'')+'</span><span style="color:'+(dark?'#D8BD96':'#9F8E75')+';white-space:nowrap">'+D.comp+'</span></div>';
const card=(inner,extra)=>'<div style="background:#FFFFFF;border:1.5px solid #E3D3C5;border-radius:16px;padding:28px 30px;display:flex;flex-direction:column;gap:14px;min-width:0;'+(extra||'')+'">'+inner+'</div>';
const label=(t,c)=>'<div style="'+F+'font-size:24px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:'+(c||'#92643C')+'">'+t+'</div>';
const icon=(n,sz,c)=>n?'<span data-farther-icon="'+n+'" style="color:'+(c||'#B68A4C')+';width:'+(sz||48)+'px;height:'+(sz||48)+'px;display:block;flex:none"></span>':'';

function slide(o){
  const dark=!!o.dark;
  return '<section data-label="'+esc(o.label)+'" data-speaker-notes="'+esc(o.notes||'')+'" style="background:'+(dark?'#31465C':'#F8F4F0')+';overflow:hidden">'
   +'<div style="position:relative;width:1920px;height:1080px;box-sizing:border-box;padding:76px 100px 130px;display:flex;flex-direction:column;gap:30px;color:#333">'
   +tag(o.tag,o.tagKind)+eyebrow(o.eyebrow,dark)+(o.title?title(o.title,dark,o.titleSize):'')
   +'<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:26px">'+o.body+'</div>'
   +footer(o.src,dark)+'</div></section>';
}

// ---------- body archetypes ----------
function list(items,o){o=o||{};const cols=o.cols||1;
  let h='<div style="display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:30px 64px;align-content:center;flex:1">'
   +items.map(t=>'<div style="display:flex;gap:20px;align-items:baseline"><span style="width:22px;height:3px;background:#B68A4C;flex:none;transform:translateY(-8px)"></span><span style="'+F+'font-size:'+(o.size||34)+'px;line-height:1.35">'+md(t)+'</span></div>').join('')+'</div>';
  if(o.callout)h+='<div style="margin-top:auto;background:#FFFFFF;border:1.5px solid #E3D3C5;border-radius:16px;padding:24px 30px;display:flex;gap:24px;align-items:center">'+icon(o.calloutIcon||'goals',44)+'<div style="'+A+'font-size:36px;line-height:1.25;color:#31465C">'+md(o.callout)+'</div></div>';
  return h;}
function table(cols,rows,o){o=o||{};const fl=o.flex||cols.map((c,i)=>i===0?1.2:1);
  return '<div style="display:flex;flex-direction:column">'
   +'<div style="display:flex;gap:28px;padding:0 0 16px;border-bottom:2px solid #333">'+cols.map((c,i)=>'<div style="flex:'+fl[i]+';'+F+'font-size:24px;letter-spacing:.1em;text-transform:uppercase;font-weight:600;color:#5B6A71">'+c+'</div>').join('')+'</div>'
   +rows.map(r=>'<div style="display:flex;gap:28px;padding:'+(o.pad||18)+'px 0;border-bottom:1.5px solid #E3D3C5">'+r.map((c,i)=>'<div style="flex:'+fl[i]+';'+(i===0?A+'font-size:'+(o.first||38)+'px;color:#31465C':F+'font-size:'+(o.size||32)+'px;color:#333')+';line-height:1.3">'+md(c)+'</div>').join('')+'</div>').join('')
   +'</div>'+(o.callout?'<div style="margin-top:auto;'+A+'font-size:34px;line-height:1.3;color:#31465C">'+md(o.callout)+'</div>':'');}
function numbered(items,o){o=o||{};const cols=o.cols||3;
  return '<div style="display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:22px;flex:1;align-content:stretch">'
   +items.map((it,i)=>card('<div style="display:flex;flex-direction:column;gap:22px;align-items:flex-start">'+(it.icon?icon(it.icon,64):'<div style="'+A+'font-size:46px;line-height:1;color:#B68A4C;flex:none">'+String(i+1).padStart(2,'0')+'</div>')+'<div style="display:flex;flex-direction:column;gap:10px">'+(it.t?'<div style="'+F+'font-size:'+(o.tsize||34)+'px;font-weight:600;line-height:1.25;color:#31465C">'+md(it.t)+'</div>':'')+(it.d?'<div style="'+F+'font-size:'+(o.dsize||30)+'px;line-height:1.38;color:#333">'+md(it.d)+'</div>':'')+'</div></div>','justify-content:center')).join('')+'</div>';}
function hub(center,nodes,o){o=o||{};const W=1720,H=o.h||600,cx=W/2,cy=H/2,rx=o.rx||620,n=nodes.length,w=o.nw||300;
  const hasD=nodes.some(x=>x.d);const nh=hasD?150:104;const ry=Math.round(H/2-nh/2-12);const R=Math.max(110,Math.min(150,ry-nh/2-18));
  const pts=nodes.map((_,i)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)];});
  return '<div style="position:relative;width:'+W+'px;height:'+H+'px;margin:auto 0"><svg width="'+W+'" height="'+H+'" style="position:absolute;inset:0" aria-hidden="true">'
   +pts.map(p=>'<line x1="'+cx+'" y1="'+cy+'" x2="'+p[0].toFixed(1)+'" y2="'+p[1].toFixed(1)+'" stroke="#C9A36A" stroke-width="2" stroke-dasharray="6 8"/>').join('')
   +(o.ring?pts.map((p,i)=>{const q=pts[(i+1)%n];return '<line x1="'+p[0].toFixed(1)+'" y1="'+p[1].toFixed(1)+'" x2="'+q[0].toFixed(1)+'" y2="'+q[1].toFixed(1)+'" stroke="#E3D3C5" stroke-width="2"/>';}).join(''):'')
   +'</svg><div style="position:absolute;left:'+(cx-R)+'px;top:'+(cy-R)+'px;width:'+(2*R)+'px;height:'+(2*R)+'px;border-radius:50%;background:#31465C;display:flex;align-items:center;justify-content:center;text-align:center;padding:'+(R>130?30:24)+'px;box-sizing:border-box;'+A+'font-size:'+(R>130?36:30)+'px;line-height:1.15;color:#F8F4F0">'+center+'</div>'
   +nodes.map((nd,i)=>'<div style="position:absolute;left:'+pts[i][0].toFixed(1)+'px;top:'+pts[i][1].toFixed(1)+'px;transform:translate(-50%,-50%);width:'+w+'px;box-sizing:border-box;background:#FFFFFF;border:1.5px solid #E3D3C5;border-radius:16px;padding:16px 20px;display:flex;align-items:center;gap:16px;text-align:left">'+icon(nd.icon,44)+'<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><div style="'+F+'font-size:30px;font-weight:600;color:#31465C;line-height:1.15">'+nd.t+'</div>'+(nd.d?'<div style="'+F+'font-size:24px;line-height:1.28;color:#5B6A71">'+nd.d+'</div>':'')+'</div></div>').join('')
   +'</div>';}
function columns(cols,o){o=o||{};
  return '<div style="display:grid;grid-template-columns:repeat('+cols.length+',minmax(0,1fr));gap:24px;flex:1">'
   +cols.map((c,i)=>card((c.icon?icon(c.icon,48):'')+'<div style="'+A+'font-size:44px;line-height:1.1;color:#31465C">'+c.h+'</div>'+(c.sub?'<div style="'+F+'font-size:24px;color:#92643C;letter-spacing:.08em;text-transform:uppercase;font-weight:600">'+c.sub+'</div>':'')+'<div style="display:flex;flex-direction:column;gap:14px;border-top:1.5px solid #E3D3C5;padding-top:16px">'+c.items.map(t=>'<div style="'+F+'font-size:32px;line-height:1.3">'+md(t)+'</div>').join('')+'</div>',c.accent?'border:2.5px solid #31465C':'')).join('')
   +'</div>'+(o.callout?'<div style="'+A+'font-size:34px;line-height:1.3;color:#31465C">'+md(o.callout)+'</div>':'');}
function caseStudy(o){
  return '<div style="display:grid;grid-template-columns:1fr 1.05fr;gap:28px;flex:1">'
   +'<div style="display:flex;flex-direction:column;gap:22px">'
   +card(label('The situation')+'<div style="'+F+'font-size:36px;line-height:1.42">'+md(o.situation)+'</div>','flex:1;justify-content:center')
   +(o.decision?'<div style="background:#31465C;border-radius:16px;padding:26px 30px;display:flex;flex-direction:column;gap:10px">'+label(o.decisionLabel||'The decision','#D8BD96')+'<div style="'+A+'font-size:46px;line-height:1.18;color:#F8F4F0">'+md(o.decision)+'</div></div>':'')
   +'</div>'
   +'<div style="display:flex;flex-direction:column;gap:16px">'+label(o.qLabel||'Questions to coordinate')
   +o.questions.map((q,i)=>'<div style="display:flex;gap:20px;align-items:center;background:#FFFFFF;border:1.5px solid #E3D3C5;border-radius:14px;padding:18px 24px;flex:1"><span style="'+A+'font-size:40px;color:#B68A4C;flex:none;width:56px">'+String(i+1).padStart(2,'0')+'</span><span style="'+F+'font-size:32px;line-height:1.3">'+md(q)+'</span></div>').join('')
   +'</div></div>';}
function stages(items,o){o=o||{};const n=items.length;
  return '<div style="position:relative;display:grid;grid-template-columns:repeat('+n+',minmax(0,1fr));gap:22px;flex:1;align-content:center;padding-top:10px">'
   +'<div style="position:absolute;left:calc(100% / '+n+' / 2);right:calc(100% / '+n+' / 2);top:46px;height:3px;background:#C9A36A"></div>'
   +items.map((it,i)=>'<div style="position:relative;display:flex;flex-direction:column;gap:16px;align-items:center;text-align:center"><div style="width:74px;height:74px;border-radius:50%;background:'+(i===n-1&&o.lastDark?'#31465C':'#FFFFFF')+';border:2.5px solid #31465C;display:flex;align-items:center;justify-content:center;'+A+'font-size:32px;color:'+(i===n-1&&o.lastDark?'#F8F4F0':'#31465C')+'">'+(i+1)+'</div><div style="'+F+'font-size:'+(o.tsize||34)+'px;font-weight:600;color:#31465C;line-height:1.2">'+it.h+'</div>'+(it.d?'<div style="'+F+'font-size:'+(o.dsize||28)+'px;line-height:1.38;color:#333">'+md(it.d)+'</div>':'')+'</div>').join('')
   +'</div>'+(o.callout?'<div style="'+A+'font-size:34px;line-height:1.3;color:#31465C">'+md(o.callout)+'</div>':'');}
function waterfall(steps,o){o=o||{};
  let w=100;const dec=(100-(o.floor||34))/(steps.length-1);
  return '<div style="display:flex;flex-direction:column;gap:12px;flex:1;justify-content:center">'
   +steps.map((s,i)=>{const last=i===steps.length-1;const left=last?0:(i===0?0:100-w);const wd=last?(o.floor||34):(i===0?100:dec);const off=i===0?0:(100-w);if(i>0&&!last)w-=dec;
     return '<div style="display:flex;align-items:center;gap:28px"><div style="flex:0 0 560px;'+F+'font-size:32px;line-height:1.25;'+(last||i===0?'font-weight:600;color:#31465C':'color:#333')+'">'+md(s)+'</div><div style="flex:1;height:52px;position:relative;background:#F4F1EC;border-radius:4px"><div style="position:absolute;top:0;bottom:0;left:'+(last?0:off)+'%;width:'+(i===0||last?(last?(o.floor||34):100):dec)+'%;background:'+(i===0?'#31465C':last?'#3CC1D3':'#B6D0ED')+';border-radius:4px"></div></div></div>';}).join('')
   +'</div>'+(o.note?'<div style="'+F+'font-size:24px;color:#5B6A71;font-style:italic">'+o.note+'</div>':'');}
function split(l,r){return '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px;flex:1">'+l+r+'</div>';}
function panel(h,inner,o){o=o||{};return card((o.icon?icon(o.icon,52):'')+label(h,o.color)+inner,(o.dark?'background:#31465C;border-color:#31465C;':'')+(o.accent?'border:2.5px solid #31465C;':'')+'flex:1;justify-content:center;gap:22px');}
function lines(items,o){o=o||{};return '<div style="display:flex;flex-direction:column;gap:'+(o.gap||14)+'px">'+items.map(t=>'<div style="display:flex;gap:16px;align-items:baseline"><span style="width:16px;height:3px;background:#B68A4C;flex:none;transform:translateY(-8px)"></span><span style="'+F+'font-size:'+(o.size||32)+'px;line-height:1.35;color:'+(o.dark?'#F8F4F0':'#333')+'">'+md(t)+'</span></div>').join('')+'</div>';}
function chips(items,o){o=o||{};return '<div style="display:flex;flex-wrap:wrap;gap:14px">'+items.map(t=>'<span style="'+F+'font-size:'+(o.size||30)+'px;color:#31465C;background:#F8F4F0;border:1.5px solid #B6D0ED;border-radius:9999px;padding:10px 22px">'+t+'</span>').join('')+'</div>';}

function cover(o){
  return '<section data-label="01 Cover" data-speaker-notes="'+esc(o.notes)+'" style="background:#31465C;overflow:hidden">'
   +'<div style="position:relative;width:1920px;height:1080px;box-sizing:border-box;padding:76px 100px 130px;display:flex;flex-direction:column;gap:28px">'
   +'<div style="position:absolute;inset:0;background:url(assets/waves/steel.png) center/cover"></div>'
   +'<div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(27,38,50,.86) 0%,rgba(27,38,50,.55) 55%,rgba(27,38,50,.2) 100%)"></div>'
   +'<img src="assets/wordmark-cream.svg" alt="Farther" style="position:absolute;top:66px;left:100px;height:36px">'
   +'<div style="position:absolute;top:60px;right:100px;z-index:2;'+F+'font-size:24px;color:#92643C;border:1.5px solid #92643C;border-radius:9999px;padding:6px 18px;background:#F4ECDD">Audience · Opening poll</div>'
   +'<div style="position:relative;margin-top:auto;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:70px;align-items:end">'
   +'<div style="display:flex;flex-direction:column;gap:26px">'+eyebrow('Group education series',true)
   +'<div style="'+A+'font-weight:300;font-size:96px;line-height:1.04;letter-spacing:-.03em;color:#F8F4F0;text-wrap:pretty">'+o.headline+'</div>'
   +'<div style="'+F+'font-size:32px;line-height:1.4;color:rgba(248,244,240,.88);max-width:980px">'+o.sub+'</div></div>'
   +'<div style="background:rgba(248,244,240,.08);border:1.5px solid rgba(248,244,240,.28);border-radius:18px;padding:32px 34px;display:flex;flex-direction:column;gap:18px;backdrop-filter:blur(24px)">'+label('Opening poll','#D8BD96')
   +'<div style="'+A+'font-size:40px;line-height:1.2;color:#F8F4F0">'+o.poll+'</div>'
   +(o.pollOptions?'<div style="display:flex;flex-wrap:wrap;gap:12px">'+o.pollOptions.map(p=>'<span style="'+F+'font-size:24px;color:#F8F4F0;border:1.5px solid rgba(248,244,240,.4);border-radius:9999px;padding:8px 18px">'+p+'</span>').join('')+'</div>':'')
   +'</div></div>'
   +'<div style="position:absolute;left:100px;right:100px;bottom:40px;display:flex;justify-content:space-between;align-items:flex-end;'+F+'font-size:24px;color:rgba(248,244,240,.8)"><span>General education only · Not individualized advice · '+o.runtime+'</span><span style="color:#D8BD96">'+D.comp+'</span></div>'
   +'</div></section>';}

function takeaways(o){
  return '<section data-label="10 Takeaways" data-speaker-notes="'+esc(o.notes)+'" style="background:#31465C;overflow:hidden">'
   +'<div style="position:relative;width:1920px;height:1080px;box-sizing:border-box;padding:76px 100px 130px;display:flex;flex-direction:column;gap:30px">'
   +tag('Audience · Self-assessment')+eyebrow('Three things to remember',true)
   +'<div style="display:flex;gap:56px;flex:1;min-height:0">'
   +'<div style="flex:1.15;display:flex;flex-direction:column;gap:44px;justify-content:center">'+title(o.headline,true,58)
   +o.three.map((t,i)=>'<div style="display:flex;gap:24px;align-items:baseline"><span style="'+A+'font-size:52px;color:#D8BD96;flex:none">'+(i+1)+'</span><span style="'+F+'font-size:38px;line-height:1.32;color:#F8F4F0">'+t+'</span></div>').join('')
   +'</div>'
   +'<div style="flex:1;display:flex;flex-direction:column;gap:26px;justify-content:center">'
   +'<div style="background:rgba(248,244,240,.07);border:1.5px solid rgba(248,244,240,.25);border-radius:16px;padding:28px 32px;display:flex;flex-direction:column;gap:16px">'+label('Quick self-check','#D8BD96')
   +o.self.map(q=>'<div style="display:flex;justify-content:space-between;gap:20px;align-items:baseline;'+F+'font-size:31px;line-height:1.3;color:#F8F4F0;border-top:1px solid rgba(248,244,240,.2);padding-top:14px"><span>'+q+'</span><span style="color:#C9C9C9;white-space:nowrap">Yes · No</span></div>').join('')
   +'</div>'
   +'<div style="background:#F8F4F0;border-radius:16px;padding:26px 32px;display:flex;flex-direction:column;gap:10px">'+label('Discussion')+'<div style="'+A+'font-size:42px;line-height:1.22;color:#31465C">'+o.prompt+'</div></div>'
   +'</div></div>'
   +footer(o.src,true)+'</div></section>';}

function disclosure(extra){
  const p=t=>'<p style="'+F+'font-size:25px;line-height:1.45;color:#D9D9D9;margin:0;max-width:1680px">'+t+'</p>';
  return '<section data-label="11 Disclosures" data-speaker-notes="Required closing slide. Leave on screen during Q&amp;A." style="background:#31465C;overflow:hidden">'
   +'<div style="position:relative;width:1920px;height:1080px;box-sizing:border-box;padding:76px 100px 130px;display:flex;flex-direction:column;gap:30px">'
   +eyebrow('Important disclosures',true)
   +'<div style="display:flex;flex-direction:column;gap:22px">'
   +p('This material is for informational and educational purposes only and is not investment, tax, or legal advice or a recommendation to buy or sell securities or pursue any strategy. Farther Finance Advisors, LLC (&ldquo;Farther&rdquo;) is an SEC-registered investment adviser; registration does not imply a particular level of skill or training.')
   +p('Examples and projections are hypothetical, illustrative only, and do not guarantee future results. Investing involves risk, including possible loss of principal. Tax and legal outcomes depend on individual circumstances and applicable law.')
   +p('Farther does not provide tax or legal advice or prepare tax returns. Consult qualified professionals before acting. For Farther&rsquo;s Form ADV Part 2A Brochure and Form CRS, visit adviserinfo.sec.gov or contact Christopher Powers, Chief Compliance Officer, at 628-246-8004')
   +'</div>'
   +'<div style="margin-top:auto;border-top:1.5px solid rgba(248,244,240,.22);padding-top:22px;display:flex;flex-direction:column;gap:12px">'+label('Topic-specific notes','#D8BD96')
   +extra.map(t=>'<div style="'+F+'font-size:24px;line-height:1.42;color:#C9C9C9">'+t+'</div>').join('')+'</div>'
   +'<div style="position:absolute;right:100px;bottom:40px;'+F+'font-size:24px;color:#D8BD96">'+D.comp+'</div>'
   +'</div></section>';}

function doc(slides){
  return '<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<script src="./support.js"></script>\n</head>\n<body>\n<x-dc>\n'
  +'<helmet>\n<link rel="stylesheet" href="_ds/farther-design-system-image-bank-3c8d0a02-393c-4ac4-a226-01a7a6ea201f/colors_and_type.css">\n<link rel="stylesheet" href="_ds/farther-design-system-image-bank-3c8d0a02-393c-4ac4-a226-01a7a6ea201f/styles.css">\n<script src="_ds/farther-design-system-image-bank-3c8d0a02-393c-4ac4-a226-01a7a6ea201f/_ds_bundle.js"></script>\n<script src="assets/icons/farther-icons.js"></script>\n<style>html,body{margin:0;background:#1f2a36}a{color:#3B5A69}a:hover{color:#31465C}</style>\n</helmet>\n'
  +'<x-import component-from-global-scope="deck-stage" from="./deck-stage.js" width="1920" height="1080" hint-size="100%,100%">\n'
  +slides.join('\n')+'\n</x-import>\n</x-dc>\n</body>\n</html>\n';}

return {set:d=>{D=d;},slide,list,table,numbered,hub,columns,caseStudy,stages,waterfall,split,panel,lines,chips,cover,takeaways,disclosure,doc,label,icon,F,A,md};
})()