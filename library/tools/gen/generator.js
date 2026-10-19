// Farther education 1-pager generator. Parses a report .md into a 4-page DC.
(function(){
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g,'<span style="font-weight:600">$1</span>');
const BLUE='#3B5A69', CLAY='#9F8E75', SLATE='#5B6A71', LINE='#E3D3C5', GREY='#8a8580';
const SER="font-family:'ABC Arizona Text',Georgia,serif;font-weight:300;letter-spacing:-.02em";

function splitSections(md){
  const parts = md.split(/\n\\pagebreak\n/);
  return {p1: parts[0], p2: parts.slice(1).join('\n')};
}
function h2Blocks(txt){
  const out=[]; const re=/^##\s+(.+)$/gm; let m, last=null;
  while((m=re.exec(txt))){
    if(last) out.push({title:last.t, body:txt.slice(last.i, m.index).trim()});
    last={t:m[1].trim(), i:m.index+m[0].length};
  }
  if(last) out.push({title:last.t, body:txt.slice(last.i).trim()});
  return out;
}
function parseTable(body){
  const lines = body.split('\n').filter(l=>l.trim().startsWith('|'));
  if(lines.length<2) return null;
  const cells = l => l.replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
  const head = cells(lines[0]);
  const rows = lines.slice(2).map(cells);
  const hasHead = head.some(h=>h.length>0);
  return {head: hasHead?head:null, rows};
}
function italicNote(body){
  const m = body.match(/^\*([^*].+)\*$/m);
  return m ? m[1].trim() : '';
}
function paragraphs(body){
  return body.split('\n').map(l=>l.trim())
    .filter(l=>l && !l.startsWith('|') && !l.startsWith('-') && !l.startsWith('*') && !l.startsWith('#') && l!=='---');
}
function bullets(body){
  return body.split('\n').map(l=>l.trim()).filter(l=>l.startsWith('- ')).map(l=>l.slice(2).trim());
}

function parse(md){
  const {p1,p2} = splitSections(md);
  const title = (p1.match(/^#\s+(.+)$/m)||[])[1].trim();
  const secs = h2Blocks(p1);
  const lead = secs[0];
  const headline = lead.title;
  const deck = paragraphs(lead.body.split('### Headline Numbers')[0])[0] || '';
  const stats = [];
  const hn = (p1.split('### Headline Numbers')[1]||'').split('### Recommended Visual')[0];
  const sre = /\*\*(.+?)\*\*\s*\n(.+)/g; let sm;
  while((sm=sre.exec(hn))) stats.push({v:sm[1].trim(), l:sm[2].trim()});
  const find = n => secs.find(s=>s.title.toLowerCase()===n);
  const core = find('the core idea');
  const how = find('how it works');
  const steps = [...(how?how.body:'').matchAll(/\*\*STEP\s*(\d+)\.\*\*\s*(.+)/g)].map(m=>({n:m[1], t:m[2].trim()}));
  const idxHow = secs.indexOf(how), idxWho = secs.findIndex(s=>s.title.toLowerCase()==='who this is designed for');
  const scenario = secs.slice(idxHow+1, idxWho)[0] || null;
  const who = bullets((find('who this is designed for')||{body:''}).body);
  const benefits = bullets((find('key benefits at a glance')||{body:''}).body);
  const cons = [...((find('important considerations')||{body:''}).body).matchAll(/\*\*(.+?)\.?\*\*\s*(.+)/g)]
    .map(m=>({h:m[1].replace(/\.$/,'').trim(), t:m[2].trim()}));
  const qref = parseTable((find('quick reference')||{body:''}).body);
  const fartherSec = find('how farther approaches this') || {body:''};
  const fartherP = paragraphs(fartherSec.body.split('**Questions')[0])[0] || '';
  const questions = bullets(fartherSec.body);
  const disc = find('important disclosures') || {body:''};
  const refm = disc.body.match(/Ref:\s*([A-Za-z0-9\-]+)/);
  const ref = refm ? refm[1] : '';
  const refLine = (disc.body.match(/^\*(The Intelligent Wealth Series.+)\*$/m)||[])[1] || '';
  const discParas = disc.body.split('\n').map(l=>l.trim())
    .filter(l=>l && !l.startsWith('*The Intelligent') && l!=='---' && !l.startsWith('#'));
  // appendix
  const asecs = h2Blocks(p2).filter(s=>!/^disclosures/i.test(s.title) && !/^extended quick reference/i.test(s.title));
  const appendix = asecs.map(s=>({title:s.title, table:parseTable(s.body), note:italicNote(s.body)})).filter(s=>s.table);
  return {title, headline, deck, stats, core:paragraphs(core?core.body:'')[0]||'', steps, scenario:scenario?{
      title:scenario.title, para:paragraphs(scenario.body.split('|')[0])[0]||'', table:parseTable(scenario.body), note:italicNote(scenario.body)
    }:null, who, benefits, cons, qref, fartherP, questions, discParas, refLine, ref};
}

function num(s){
  const m = String(s).replace(/,/g,'').match(/-?\d+(\.\d+)?/);
  if(!m) return null;
  let v = parseFloat(m[0]);
  if(/k\b/i.test(s)) v*=1000;
  if(/m\b/i.test(s) && /\$/.test(s)) v*=1000000;
  return v;
}
function barsFromTable(t, maxRows){
  if(!t || !t.rows.length) return null;
  const col = t.rows[0].length-1;
  const vals = t.rows.map(r=>({l:r[0], v:num(r[col]), raw:r[col]}));
  if(vals.some(x=>x.v===null||isNaN(x.v))) return null;
  const rows = vals.slice(0,maxRows||5);
  if(rows.length<2) return null;
  const max = Math.max(...rows.map(x=>Math.abs(x.v)));
  if(!max) return null;
  return rows.map((x,i)=>({...x, pct: Math.max(2, Math.round(Math.abs(x.v)/max*100))}));
}

function tableHTML(t, opts){
  const o = Object.assign({fs:9.5, headFs:7, first:1.7, pad:7}, opts||{});
  const cols = (t.head||t.rows[0]).length;
  const flex = i => i===0 ? o.first : 1;
  const align = i => i===0 ? 'left' : 'right';
  let h = '<div style="display:flex;flex-direction:column">';
  if(t.head){
    h += '<div style="display:flex;gap:9px;border-bottom:1px solid #333;padding-bottom:5px">' +
      t.head.map((c,i)=>`<div style="flex:${flex(i)};font-size:${o.headFs}px;letter-spacing:.12em;text-transform:uppercase;color:${SLATE};text-align:${align(i)}">${inline(c)}</div>`).join('') + '</div>';
  }
  t.rows.forEach((r,ri)=>{
    const lastRow = ri===t.rows.length-1;
    const emph = /^(difference|total|net)/i.test(r[0]||'');
    h += `<div style="display:flex;gap:9px;padding:${o.pad}px 0;${lastRow?'':'border-bottom:1px solid #efece8'}${emph?';color:'+BLUE:''}">` +
      r.map((c,i)=>`<div style="flex:${flex(i)};font-size:${o.fs}px;line-height:1.35;text-align:${align(i)}${emph?';font-weight:600':''}">${inline(c)}</div>`).join('') + '</div>';
  });
  return h + '</div>';
}
function note(txt, fs){ return txt ? `<div style="font-size:${fs||7}px;line-height:1.45;color:${GREY};font-style:italic">${inline(txt)}</div>` : ''; }
function heading(txt, size){ return `<div style="${SER};font-size:${size||18}px">${inline(txt)}</div>`; }
function eyebrow(txt){ return `<div style="font-size:8px;letter-spacing:.16em;text-transform:uppercase;color:${CLAY}">${esc(txt)}</div>`; }
function header(right){
  return `<div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1px solid #333;padding-bottom:7px">
    <img src="assets/wordmark-navy.svg" alt="Farther" style="width:74px;display:block;margin-left:-6.7px">
    <div style="font-size:7.5px;letter-spacing:.18em;text-transform:uppercase;color:${SLATE}">${esc(right)}</div>
  </div>`;
}
function footer(ref){
  return `<div style="display:flex;justify-content:space-between;align-items:flex-end;border-top:1px solid ${LINE};padding-top:8px;margin-top:auto">
    <div style="font-size:9px;color:${SLATE}">Farther Wealth Management · farther.com</div>
    <div style="font-size:7.5px;letter-spacing:.06em;color:${CLAY}">${esc(ref)}</div>
  </div>`;
}
function page(label, inner){
  return `<div data-screen-label="${esc(label)}" style="width:612px;height:792px;box-sizing:border-box;background:#fff;color:#333;padding:38px 44px 22px;box-shadow:0 1px 2px rgba(51,51,51,.04),0 8px 24px rgba(51,51,51,.06)">
  <div data-fit style="height:100%;display:flex;flex-direction:column;gap:18px;transform-origin:top left">${inner}</div>
</div>`;
}
function bulletList(items, fs){
  return items.map(t=>`<div style="display:flex;gap:9px"><div style="width:4px;height:4px;border-radius:50%;background:${BLUE};margin-top:6px;flex:none"></div><div style="font-size:${fs||10}px;line-height:1.5">${inline(t)}</div></div>`).join('');
}

function build(d, eyebrowText){
  const P = [];
  // page 2 — guide
  const bars = (d.scenario ? barsFromTable(d.scenario.table, 4) : null) || ((d.appendix&&d.appendix[0]) ? barsFromTable(d.appendix[0].table, 4) : null);
  const scenarioBlock = `<div style="display:flex;flex-direction:column;gap:8px">
      ${heading(d.scenario ? d.scenario.title : 'The numbers')}
      ${d.scenario && d.scenario.para ? `<div style="font-size:10px;line-height:1.5;color:${SLATE};text-wrap:pretty">${inline(d.scenario.para)}</div>` : ''}
      ${d.scenario && d.scenario.table ? tableHTML(d.scenario.table, {fs:10}) : ''}
      ${d.scenario ? note(d.scenario.note) : ''}
    </div>`;
  const chartBlock = bars ? `<div style="display:flex;flex-direction:column;gap:8px">
      ${heading('At a glance', 18)}
      <div style="display:flex;flex-direction:column;gap:9px;margin-top:2px">
        ${bars.map((b,i)=>`<div style="display:flex;flex-direction:column;gap:4px">
          <div style="display:flex;justify-content:space-between;gap:8px"><div style="font-size:9px;line-height:1.35;color:${SLATE}">${inline(b.l)}</div><div style="font-size:9px;font-weight:600;color:${BLUE};white-space:nowrap">${inline(b.raw)}</div></div>
          <div style="height:9px;background:#f1eeea;border-radius:2px;overflow:hidden"><div style="width:${b.pct}%;height:100%;background:${i===bars.length-1?BLUE:'#557A89'}"></div></div>
        </div>`).join('')}
      </div>
      <div style="font-size:7px;line-height:1.45;color:${GREY};font-style:italic">Relative scale of the figures in the table at left. Illustrative only.</div>
    </div>` : '';
  P.push(page('02 Guide', `
    ${header('Client education guide · ' + eyebrowText)}
    <div style="display:flex;flex-direction:column;gap:11px">
      ${eyebrow(eyebrowText)}
      <div style="${SER};font-size:31px;line-height:1.08;max-width:490px;text-wrap:pretty">${inline(d.headline)}</div>
      <div style="font-size:11.5px;line-height:1.5;color:${SLATE};max-width:486px;text-wrap:pretty">${inline(d.deck)}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:11px;border-top:1px solid ${LINE};padding-top:16px">
      ${heading('How it works')}
      <div style="font-size:10.5px;line-height:1.55;color:${SLATE};text-wrap:pretty">${inline(d.core)}</div>
      <div style="display:grid;grid-template-columns:repeat(${Math.min(4, Math.max(2,d.steps.length))},1fr);gap:16px;margin-top:4px">
        ${d.steps.map(s=>`<div style="display:flex;flex-direction:column;gap:7px;border-top:2px solid ${BLUE};padding-top:8px"><div style="font-size:7.5px;letter-spacing:.16em;text-transform:uppercase;color:${CLAY}">Step ${s.n}</div><div style="font-size:10px;line-height:1.45">${inline(s.t)}</div></div>`).join('')}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:${chartBlock?'1.15fr 1fr':'1fr'};gap:28px;border-top:1px solid ${LINE};padding-top:16px">
      ${scenarioBlock}
      ${chartBlock}
    </div>
    ${footer(d.ref)}`));

  // page 3 — fit and reference
  P.push(page('03 Fit and reference', `
    ${header(d.title + ' · fit and reference')}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:28px">
      <div style="display:flex;flex-direction:column;gap:9px">${heading('Who this is designed for')}${bulletList(d.who)}</div>
      <div style="display:flex;flex-direction:column;gap:9px">${heading('Key benefits at a glance')}${bulletList(d.benefits)}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;border-top:1px solid ${LINE};padding-top:16px">
      ${heading('Important considerations')}
      <div style="display:grid;grid-template-columns:repeat(${Math.min(3,Math.max(2,d.cons.length))},1fr);gap:18px">
        ${d.cons.map(c=>`<div style="display:flex;flex-direction:column;gap:6px;border-top:2px solid ${CLAY};padding-top:8px"><div style="font-size:10px;font-weight:600">${inline(c.h)}</div><div style="font-size:9.5px;line-height:1.5;color:${SLATE}">${inline(c.t)}</div></div>`).join('')}
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1.15fr;gap:26px;border-top:1px solid ${LINE};padding-top:16px">
      <div style="background:#F8F4F0;border:1px solid ${LINE};border-radius:4px;padding:14px;display:flex;flex-direction:column;gap:9px;align-self:flex-start">
        ${eyebrow('Quick reference')}
        ${(d.qref?d.qref.rows:[]).map(r=>`<div style="display:flex;justify-content:space-between;gap:12px"><div style="font-size:9.5px;color:${SLATE}">${inline(r[0])}</div><div style="font-size:9.5px;text-align:right">${inline(r[1]||'')}</div></div>`).join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:9px">
        ${heading('How Farther approaches this')}
        <div style="font-size:10px;line-height:1.55;color:${SLATE};text-wrap:pretty">${inline(d.fartherP)}</div>
        <div style="font-size:8px;letter-spacing:.16em;text-transform:uppercase;color:${CLAY};margin-top:4px">Questions worth asking your advisor</div>
        ${d.questions.map((q,i)=>`<div style="display:flex;gap:9px"><div style="font-size:9.5px;color:${CLAY};flex:none">0${i+1}</div><div style="font-size:9.5px;line-height:1.5">${inline(q)}</div></div>`).join('')}
      </div>
    </div>
    ${footer(d.ref)}`));

  // page 4 — data appendix
  const app = d.appendix || [];
  P.push(page('04 Data appendix', `
    ${header('Deep-dive data appendix')}
    ${app.map((s,i)=>`<div style="display:flex;flex-direction:column;gap:8px">
      ${heading(s.title, i===0?18:16)}
      ${tableHTML(s.table, {fs:9, pad:5})}
      ${note(s.note)}
    </div>`).join('')}
    <div style="display:flex;flex-direction:column;gap:9px;margin-top:auto;border-top:1px solid ${LINE};padding-top:12px">
      ${eyebrow('Important disclosures')}
      ${d.discParas.map(p=>`<div style="font-size:6.3px;line-height:1.45;color:${GREY}">${inline(p)}</div>`).join('')}
      <div style="display:flex;justify-content:space-between;align-items:flex-end">
        <div style="font-size:7px;color:${GREY};font-style:italic">${inline(d.refLine)}</div>
        <div style="font-size:7.5px;letter-spacing:.06em;color:${CLAY}">${esc(d.ref)}</div>
      </div>
    </div>`));
  return P.join('\n\n');
}

const LOGIC = `class Component extends DCLogic {
  componentDidMount(){ this.fit(); window.addEventListener('load', ()=>this.fit()); setTimeout(()=>this.fit(), 400); setTimeout(()=>this.fit(), 1500); }
  componentDidUpdate(){ this.fit(); }
  fit(){
    document.querySelectorAll('[data-fit]').forEach(el=>{
      el.style.transform='none'; el.style.width='100%';
      const avail = el.clientHeight, need = el.scrollHeight;
      if(need > avail + 1){
        const s = Math.max(0.72, avail/need);
        el.style.transform = 'scale('+s+')';
        el.style.width = (100/s)+'%';
      }
    });
  }
}`;

function wrap(bodyPages, coverAttrs){
  return `<helmet>
<link rel="stylesheet" href="_ds/farther-design-system-image-bank-3c8d0a02-393c-4ac4-a226-01a7a6ea201f/colors_and_type.css">
<link rel="stylesheet" href="_ds/farther-design-system-image-bank-3c8d0a02-393c-4ac4-a226-01a7a6ea201f/styles.css">
<script src="_ds/farther-design-system-image-bank-3c8d0a02-393c-4ac4-a226-01a7a6ea201f/_ds_bundle.js"></script>
<style>
body{margin:0;background:#e9e5e0;font-family:"Fakt Pro",system-ui,sans-serif}
a{color:#3B5A69}a:hover{color:#31465C}
</style></helmet>

<div style="display:flex;flex-direction:column;align-items:center;gap:28px;padding:28px 0">

<dc-import name="Series Cover" ${coverAttrs} hint-size="612px,792px"></dc-import>

${bodyPages}

</div>`;
}

function docFor(md, eyebrowText, image){
  const d = parse(md);
  d.appendix = parse(md).appendix;
  const full = parse(md);
  const dd = Object.assign({}, d, {appendix: (function(){ const {p2}=splitSections(md);
    return h2Blocks(p2).filter(s=>!/^disclosures/i.test(s.title) && !/^extended quick reference/i.test(s.title))
      .map(s=>({title:s.title, table:parseTable(s.body), note:italicNote(s.body)})).filter(s=>s.table); })()});
  const cover = [
    `topic="${esc(dd.title)}"`,
    `deck="${esc(dd.headline)}"`,
    ...dd.stats.slice(0,3).flatMap((s,i)=>[`stat${i+1}="${esc(s.v)}"`, `stat${i+1}-label="${esc(s.l)}"`]),
    `compliance="${esc(dd.ref)}"`,
    `image="${esc(image||'assets/cover-bridge.jpg')}"`
  ].join(' ');
  return {html: wrap(build(dd, eyebrowText), cover), logic: LOGIC, data: dd};
}

return {parse, docFor, LOGIC, splitSections, h2Blocks, parseTable};
})()
