(() => {
const FK="font-family=\"Fakt Pro, Fakt, system-ui, sans-serif\"", AZ="font-family=\"ABC Arizona Text, Georgia, serif\"";
const C={steel:'#3B5A69',granite:'#31465C',smalt:'#557A89',sky:'#B6D0ED',clay:'#9F8E75',bronze:'#B68A4C',gold:'#C9A36A',pom:'#CE3657',aqua:'#3CC1D3',line:'#E3D3C5',ink:'#333333',mute:'#5B6A71'};
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const txt=(x,y,t,o={})=>{const lines=String(t).split('|');const lh=o.lh||30;const y0=o.vcenter?y-(lines.length-1)*lh/2:y;
  return '<text x="'+x+'" y="'+y0+'" '+(o.az?AZ:FK)+' font-size="'+(o.size||24)+'" fill="'+(o.fill||C.ink)+'"'+(o.anchor?' text-anchor="'+o.anchor+'"':'')+(o.weight?' font-weight="'+o.weight+'"':'')+(o.italic?' font-style="italic"':'')+'>'
   +lines.map((l,i)=>'<tspan x="'+x+'" dy="'+(i?lh:0)+'">'+esc(l)+'</tspan>').join('')+'</text>';};
const svg=(W,H,inner)=>'<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="display:block;overflow:visible" aria-hidden="true">'+inner+'</svg>';

function barsV(items,o={}){const W=1000,H=o.h||500,top=60,bot=o.bottom||90,left=30,right=30;const max=o.max||Math.max(...items.map(i=>i.v))*1.1;
  const n=items.length,slot=(W-left-right)/n,bw=Math.min(o.bw||150,slot*.6);let s='';
  s+='<line x1="'+left+'" y1="'+(H-bot)+'" x2="'+(W-right)+'" y2="'+(H-bot)+'" stroke="'+C.ink+'" stroke-width="2"/>';
  items.forEach((it,i)=>{const h=(H-bot-top)*it.v/max,x=left+slot*i+(slot-bw)/2,y=H-bot-h;
    s+='<rect x="'+x+'" y="'+y+'" width="'+bw+'" height="'+h+'" rx="6" fill="'+(it.c||C.steel)+'"/>';
    if(it.val){const inside=o.ref&&it.v<o.ref.v+8;s+=txt(x+bw/2,inside?y+46:y-16,it.val,{az:1,size:34,anchor:'middle',fill:inside?'#FFFFFF':C.granite});}
    s+=txt(x+bw/2,H-bot+38,it.l,{anchor:'middle',fill:C.mute});});
  if(o.ref){const y=H-bot-(H-bot-top)*o.ref.v/max;s+='<line x1="'+left+'" y1="'+y+'" x2="'+(W-right)+'" y2="'+y+'" stroke="'+C.pom+'" stroke-width="3" stroke-dasharray="10 8"/>'+'<line x1="'+(W-right-330)+'" y1="14" x2="'+(W-right-290)+'" y2="14" stroke="'+C.pom+'" stroke-width="3" stroke-dasharray="10 8"/>'+txt(W-right-280,22,o.ref.l,{fill:C.pom,weight:600});}
  if(o.band){const x0=left+slot*o.band.from,x1=left+slot*(o.band.to+1);s='<rect x="'+x0+'" y="'+(top-30)+'" width="'+(x1-x0)+'" height="'+(H-bot-top+30)+'" fill="#E8F1FA" rx="10"/>'+txt((x0+x1)/2,top-4,o.band.l,{anchor:'middle',fill:C.steel,weight:600})+s;}
  return svg(W,H,s);}

function barsGroup(cats,series,o={}){const W=1000,H=o.h||500,top=70,bot=80,left=30,right=30;const max=o.max||Math.max(...series.flatMap(s=>s.vals))*1.1;
  const n=cats.length,slot=(W-left-right)/n,gw=slot*.7,bw=gw/series.length;let s='';
  series.forEach((se,k)=>{s+='<rect x="'+(left+k*260)+'" y="8" width="26" height="26" rx="4" fill="'+se.c+'"/>'+txt(left+k*260+38,30,se.name,{fill:C.mute});});
  s+='<line x1="'+left+'" y1="'+(H-bot)+'" x2="'+(W-right)+'" y2="'+(H-bot)+'" stroke="'+C.ink+'" stroke-width="2"/>';
  cats.forEach((c,i)=>{series.forEach((se,k)=>{const v=se.vals[i];if(!v)return;const h=(H-bot-top)*v/max,x=left+slot*i+(slot-gw)/2+k*bw;s+='<rect x="'+(x+3)+'" y="'+(H-bot-h)+'" width="'+(bw-6)+'" height="'+h+'" rx="5" fill="'+se.c+'"/>';});
    s+=txt(left+slot*i+slot/2,H-bot+38,c,{anchor:'middle',fill:C.mute});});
  return svg(W,H,s);}

function lines(series,xl,o={}){const W=1000,H=o.h||500,top=70,bot=70,left=o.left||30,right=30;const all=series.flatMap(s=>s.pts);const max=o.max||Math.max(...all)*1.08,min=o.min??Math.min(0,...all);
  const n=xl.length,X=i=>left+(W-left-right)*i/(n-1),Y=v=>H-bot-(H-bot-top)*(v-min)/(max-min);let s='';
  if(o.band){s+='<rect x="'+X(o.band.from)+'" y="'+top+'" width="'+(X(o.band.to)-X(o.band.from))+'" height="'+(H-bot-top)+'" fill="#E8F1FA" rx="8"/>'+txt((X(o.band.from)+X(o.band.to))/2,top+32,o.band.l,{anchor:'middle',fill:C.steel,weight:600});}
  if(min<0)s+='<line x1="'+left+'" y1="'+Y(0)+'" x2="'+(W-right)+'" y2="'+Y(0)+'" stroke="'+C.mute+'" stroke-width="2" stroke-dasharray="6 6"/>';
  s+='<line x1="'+left+'" y1="'+(H-bot)+'" x2="'+(W-right)+'" y2="'+(H-bot)+'" stroke="'+C.ink+'" stroke-width="2"/>';
  xl.forEach((l,i)=>{if(l)s+=txt(X(i),H-bot+38,l,{anchor:'middle',fill:C.mute});});
  series.forEach((se,k)=>{const d=se.pts.map((v,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(v).toFixed(1)).join(' ');
    if(se.area)s+='<path d="'+d+' L'+X(n-1)+' '+Y(Math.max(min,0))+' L'+X(0)+' '+Y(Math.max(min,0))+'Z" fill="'+se.c+'" opacity=".12"/>';
    s+='<path d="'+d+'" fill="none" stroke="'+se.c+'" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"'+(se.dash?' stroke-dasharray="12 10"':'')+'/>';
    const lx=X(n-1),ly=Y(se.pts[n-1]);s+='<circle cx="'+lx+'" cy="'+ly+'" r="8" fill="'+se.c+'"/>';
    s+='<rect x="'+(left+k*(o.legendW||330))+'" y="10" width="26" height="6" rx="3" fill="'+se.c+'"/>'+txt(left+k*(o.legendW||330)+38,24,se.name,{fill:C.mute});});
  return svg(W,H,s);}

function stackH(rows,o={}){const W=1000,rh=o.rh||84,gap=o.gap||64,lw=o.lw||0;let s='';
  const segNames=[];rows.forEach(r=>r.segs.forEach(g=>{if(!segNames.find(x=>x.l===g.l))segNames.push(g);}));
  let ly=8;if(o.legend!==false){let lx=0;segNames.forEach(g=>{const w=36+g.l.length*12.5+34;if(lx+w>W&&lx>0){lx=0;ly+=42;}s+='<rect x="'+lx+'" y="'+ly+'" width="26" height="26" rx="4" fill="'+g.c+'"/>'+txt(lx+36,ly+22,g.l,{fill:C.mute});lx+=w;});}
  const top=o.legend===false?10:ly+100;const H=top+rows.length*(rh+gap)-gap+(o.bottom||20);
  rows.forEach((r,i)=>{const y=top+i*(rh+gap);const tot=r.segs.reduce((a,g)=>a+g.v,0);let x=lw;
    if(r.l)s+=txt(0,y-12,r.l,{fill:C.ink,weight:600});
    r.segs.forEach(g=>{const w=(W-lw)*g.v/(o.total||tot);s+='<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w-4)+'" height="'+rh+'" rx="6" fill="'+g.c+'"/>';
      if(g.in&&w>120)s+=txt(x+18,y+rh/2+9,g.in,{fill:g.dark?C.ink:'#F8F4F0',weight:600});x+=w;});});
  return svg(W,H,s);}

function waterfall(steps,o={}){const W=1000,H=o.h||520,top=40,bot=100,left=10,right=10;const n=steps.length,slot=(W-left-right)/n,bw=slot*.62;let run=0;const max=steps[0].v;let s='';
  const Y=v=>H-bot-(H-bot-top)*v/max;
  s+='<line x1="'+left+'" y1="'+(H-bot)+'" x2="'+(W-right)+'" y2="'+(H-bot)+'" stroke="'+C.ink+'" stroke-width="2"/>';
  steps.forEach((st,i)=>{const x=left+slot*i+(slot-bw)/2;let y0,y1,c;
    if(st.type==='total'){y0=Y(st.v);y1=Y(0);run=st.v;c=i?C.granite:C.steel;}
    else{const nv=run-st.v;y0=Y(run);y1=Y(nv);run=nv;c=st.c||C.clay;}
    s+='<rect x="'+x+'" y="'+y0+'" width="'+bw+'" height="'+(y1-y0)+'" rx="5" fill="'+c+'"/>';
    if(i<n-1){const ny=st.type==='total'?y0:y1;s+='<line x1="'+(x+bw)+'" y1="'+ny+'" x2="'+(x+slot)+'" y2="'+ny+'" stroke="'+C.mute+'" stroke-width="2" stroke-dasharray="4 5"/>';}
    s+=txt(x+bw/2,H-bot+36,st.l,{anchor:'middle',fill:C.mute,size:24,lh:28});});
  return svg(W,H,s);}

function matrix(pts,o={}){const W=1000,H=o.h||540,L=110,T=20,R=20,B=90;const pw=W-L-R,ph=H-T-B;let s='';
  s+='<rect x="'+L+'" y="'+T+'" width="'+pw+'" height="'+ph+'" fill="#FFFFFF" stroke="'+C.line+'" stroke-width="2" rx="8"/>';
  s+='<rect x="'+(L+pw/2)+'" y="'+T+'" width="'+pw/2+'" height="'+ph/2+'" fill="#FBEFF1" rx="8"/>';
  s+='<line x1="'+(L+pw/2)+'" y1="'+T+'" x2="'+(L+pw/2)+'" y2="'+(T+ph)+'" stroke="'+C.line+'" stroke-width="2"/><line x1="'+L+'" y1="'+(T+ph/2)+'" x2="'+(L+pw)+'" y2="'+(T+ph/2)+'" stroke="'+C.line+'" stroke-width="2"/>';
  if(o.hot)s+=txt(L+pw-18,T+40,o.hot,{anchor:'end',fill:C.pom,weight:600});
  s+=txt(L+pw/2,H-24,o.x+'  →',{anchor:'middle',fill:C.mute,weight:600});
  s+='<text x="'+(L-52)+'" y="'+(T+ph/2)+'" '+FK+' font-size="24" font-weight="600" fill="'+C.mute+'" text-anchor="middle" transform="rotate(-90 '+(L-52)+' '+(T+ph/2)+')">'+esc(o.y)+'  →</text>';
  pts.forEach(p=>{const cx=L+pw*p.x,cy=T+ph*(1-p.y);s+='<circle cx="'+cx+'" cy="'+cy+'" r="'+(p.r||16)+'" fill="'+(p.c||C.steel)+'"/>'+txt(cx+(p.left?-28:28),cy+9,p.l,{anchor:p.left?'end':'start',fill:C.ink,weight:600,vcenter:1});});
  return svg(W,H,s);}

function gantt(rows,ticks,o={}){const W=1000,lw=o.lw||300,rh=o.rh||54,gap=o.gap||26,top=10,H=top+rows.length*(rh+gap)+50;const n=ticks.length-1,X=v=>lw+(W-lw)*v/(o.span||n);let s='';
  ticks.forEach((t,i)=>{const x=X(i*(o.span||n)/n);s+='<line x1="'+x+'" y1="'+top+'" x2="'+x+'" y2="'+(H-50)+'" stroke="'+C.line+'" stroke-width="2"/>'+txt(x,H-14,t,{anchor:'middle',fill:C.mute});});
  rows.forEach((r,i)=>{const y=top+i*(rh+gap);s+=txt(0,y+rh/2+9,r.l,{fill:C.ink,weight:600,vcenter:1});
    (r.bars||[[r.s,r.e]]).forEach(b=>{const x0=X(b[0]),x1=X(b[1]);s+='<rect x="'+x0+'" y="'+y+'" width="'+Math.max(18,x1-x0)+'" height="'+rh+'" rx="'+(rh/2)+'" fill="'+(r.c||C.steel)+'"'+(r.fade?' opacity=".55"':'')+'/>';});
    if(r.t){const b=(r.bars||[[r.s,r.e]])[0];const bw=X(b[1])-X(b[0]);const need=r.t.length*13+44;const fits=bw>=need;s+=txt(fits?X(b[0])+22:X(b[1])+14,y+rh/2+9,r.t,{fill:(fits&&!r.fade)?'#F8F4F0':C.ink,weight:600});}});
  return svg(W,H,s);}

function donut(segs,center,o={}){const W=1000,H=o.h||520,cx=260,cy=H/2,R=220,r=130;const tot=segs.reduce((a,s)=>a+s.v,0);let a=-Math.PI/2,s='';
  segs.forEach(g=>{const a2=a+2*Math.PI*g.v/tot,lg=a2-a>Math.PI?1:0;const p=(rad,ang)=>[cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)];const [x1,y1]=p(R,a),[x2,y2]=p(R,a2),[x3,y3]=p(r,a2),[x4,y4]=p(r,a);
    s+='<path d="M'+x1+' '+y1+' A'+R+' '+R+' 0 '+lg+' 1 '+x2+' '+y2+' L'+x3+' '+y3+' A'+r+' '+r+' 0 '+lg+' 0 '+x4+' '+y4+'Z" fill="'+g.c+'" stroke="#FFFFFF" stroke-width="4"/>';a=a2;});
  s+=txt(cx,cy,center,{anchor:'middle',az:1,size:34,fill:C.granite,vcenter:1,lh:38});
  const ly0=cy-(segs.length-1)*56;segs.forEach((g,i)=>{const y=ly0+i*112;s+='<rect x="560" y="'+(y-22)+'" width="34" height="34" rx="6" fill="'+g.c+'"/>'+txt(612,y+4,g.l,{weight:600})+(g.d?txt(612,y+38,g.d,{fill:C.mute}):'');});
  return svg(W,H,s);}

function cycle(steps,center,o={}){const W=1000,H=o.h||580,cx=W/2,cy=H/2,R=o.R||170;const n=steps.length;let s='<circle cx="'+cx+'" cy="'+cy+'" r="'+R+'" fill="none" stroke="'+C.gold+'" stroke-width="3" stroke-dasharray="10 10"/>';
  s+='<circle cx="'+cx+'" cy="'+cy+'" r="110" fill="'+C.granite+'"/>'+txt(cx,cy,center,{anchor:'middle',az:1,size:30,fill:'#F8F4F0',vcenter:1,lh:34});
  steps.forEach((st,i)=>{const a=-Math.PI/2+i*2*Math.PI/n,x=cx+R*Math.cos(a),y=cy+R*Math.sin(a);
    s+='<circle cx="'+x+'" cy="'+y+'" r="34" fill="#FFFFFF" stroke="'+C.granite+'" stroke-width="3"/>'+txt(x,y+11,String(i+1),{anchor:'middle',az:1,size:30,fill:C.granite});
    const right=Math.cos(a)>0.3,left=Math.cos(a)<-0.3,tx=right?x+52:left?x-52:x,nl=String(st).split('|').length,ty=Math.abs(Math.cos(a))<=0.3?(Math.sin(a)<0?y-50-(nl-1)*30:y+72):y+9;
    s+=txt(tx,ty,st,{anchor:right?'start':left?'end':'middle',weight:600,vcenter:Math.abs(Math.cos(a))>0.3?1:0});});
  return svg(W,H,s);}

function flow(pairs,o={}){const W=1000,bh=o.bh||92,gap=o.gap||28,H=pairs.length*(bh+gap)-gap+10,bw=300;let s='';
  pairs.forEach((p,i)=>{const y=i*(bh+gap);s+='<rect x="0" y="'+y+'" width="'+bw+'" height="'+bh+'" rx="12" fill="#FFFFFF" stroke="'+C.line+'" stroke-width="2"/>'+txt(24,y+bh/2+9,p[0],{weight:600,vcenter:1});
    s+='<line x1="'+(bw+10)+'" y1="'+(y+bh/2)+'" x2="'+(W-bw-30)+'" y2="'+(y+bh/2)+'" stroke="'+C.gold+'" stroke-width="3"/><path d="M'+(W-bw-30)+' '+(y+bh/2-10)+' L'+(W-bw-12)+' '+(y+bh/2)+' L'+(W-bw-30)+' '+(y+bh/2+10)+'Z" fill="'+C.gold+'"/>';
    if(p[2]){const nl=String(p[2]).split('|').length;s+=txt(W/2,y+bh/2-14-(nl-1)*28,p[2],{anchor:'middle',fill:C.mute,size:24,lh:28});}
    s+='<rect x="'+(W-bw)+'" y="'+y+'" width="'+bw+'" height="'+bh+'" rx="12" fill="'+(p[3]||C.steel)+'"/>'+txt(W-bw+24,y+bh/2+9,p[1],{fill:'#F8F4F0',weight:600,vcenter:1});});
  return svg(W,H,s);}

const F="font-family:'Fakt Pro','Fakt',system-ui,sans-serif;",A="font-family:'ABC Arizona Text',Georgia,serif;";
function layout(chart,notes,o={}){
  const note=n=>'<div style="display:flex;gap:16px;align-items:baseline"><span style="width:16px;height:3px;background:#B68A4C;flex:none;transform:translateY(-8px)"></span><span style="'+F+'font-size:28px;line-height:1.38;color:#333">'+n+'</span></div>';
  return '<div style="flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,'+(o.ratio||1.6)+'fr) minmax(0,1fr);gap:44px;align-items:center">'
   +'<div style="background:#FFFFFF;border:1.5px solid #E3D3C5;border-radius:16px;padding:30px 34px 22px;display:flex;flex-direction:column;gap:14px;min-width:0">'
   +(o.label?'<div style="'+F+'font-size:24px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#92643C">'+o.label+'</div>':'')
   +chart+'<div style="'+F+'font-size:24px;font-style:italic;color:#5B6A71">'+(o.cap||'Illustrative only. Not to scale and not a projection of any result.')+'</div></div>'
   +'<div style="display:flex;flex-direction:column;gap:22px;min-width:0">'+(o.kicker?'<div style="'+A+'font-weight:300;font-size:40px;line-height:1.15;color:#31465C;text-wrap:pretty">'+o.kicker+'</div>':'')+notes.map(note).join('')+'</div></div>';}

function blockEnd(s,start){let d=0;const re=/<\/?div\b/g;re.lastIndex=start;let m;while((m=re.exec(s))){d+=m[0]==='<div'?1:-1;if(d===0)return s.indexOf('>',m.index)+1;}return -1;}
function replaceBody(file,label,body){let i=file.indexOf('data-label="'+label+'"');if(i<0)throw new Error('no slide '+label);const end=file.indexOf('</section>',i);
  const t=file.indexOf("font-weight:300;font-size:",i);const ts=file.lastIndexOf('<div',t);const te=blockEnd(file,ts);const bs=file.indexOf('<div',te);if(bs>end)throw new Error('no body '+label);const be=blockEnd(file,bs);
  return file.slice(0,bs)+body+file.slice(be);}
return {C,barsV,barsGroup,lines,stackH,waterfall,matrix,gantt,donut,cycle,flow,layout,replaceBody};
})()
