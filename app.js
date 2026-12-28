import {checkRelease,validateReport,summarize} from './lib/checks.mjs';
const $=id=>document.getElementById(id);
let report=null, imported=false, filter='all';
const sample={manifest:JSON.stringify({name:'pocket-library',version:'1.2.0',private:true,license:'MIT',scripts:{test:'node --test',build:'node scripts/build.js'}},null,2),readme:'# Pocket Library\nA fictional offline catalogue.\n\n## Quick start\nnpm install\n\n## Usage\nnpm run build\nSee [preview](docs/preview.png) and [demo](https://example.com/demo).\n\n## Testing\nnpm test\n',testLog:'TAP version 13\n# tests 12\n# pass 12\n# fail 0'};
function notice(text,error=false){$('notice').textContent=text;$('notice').classList.toggle('error',error)}
function inspect(){
  report=checkRelease({manifest:$('manifest').value,readme:$('readme').value,testLog:$('testlog').value});
  imported=false; filter='all';
  notice('Static browser inspection complete. Report contains supplied-content checks, not an executed release.');
  render();
  if(matchMedia('(max-width: 650px)').matches)$('results').scrollIntoView({block:'start'});
}
$('check-form').addEventListener('submit',e=>{e.preventDefault();inspect()});
$('sample').addEventListener('click',()=>{for(const [id,key] of [['manifest','manifest'],['readme','readme'],['testlog','testLog']])$(id).value=sample[key];inspect();notice('Fictional sample loaded. Passing structures coexist with manual checks and unverified test claims.');$('workspace-title').scrollIntoView()});
$('start').addEventListener('click',()=>{$('manifest').focus();$('workspace-title').scrollIntoView()});
$('about').addEventListener('click',()=>$('about-dialog').showModal());
$('close-about').addEventListener('click',()=>$('about-dialog').close());
$('report-file').addEventListener('change',async(e)=>{
  const file=e.target.files?.[0];if(!file)return;
  try {
    if(file.size>500000)throw Error('Report limit is 500 KB.');
    const next=validateReport(JSON.parse(await file.text()));
    report=next;imported=true;filter='all';render();
    notice('Imported report — its origin, timestamp and check results are not independently authenticated by this browser.');
  }catch(err){notice('Could not import report: '+err.message,true)}
  finally{e.target.value=''}
});
$('export').addEventListener('click',()=>{
  if(!report)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='releasegate-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.querySelectorAll('.filter').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;renderChecks()}));
function render(){
  $('empty').hidden=true;$('report').hidden=false;$('export').disabled=false;
  $('source-badge').textContent=imported?'Imported / unverified':'Browser / supplied';
  $('project-title').textContent=report.project;
  $('report-date').textContent=new Date(report.createdAt).toLocaleString();
  const s=summarize(report);
  $('verdict').textContent=s.verdict;$('verdict').className='verdict '+(s.fail?'fail':s.review?'review':'pass');
  $('pass-count').textContent=s.pass;$('fail-count').textContent=s.fail;$('review-count').textContent=s.review;
  $('coverage').value=100*s.pass/s.total;$('coverage').setAttribute('aria-label',s.pass+' of '+s.total+' checks passed');
  $('summary-copy').textContent=s.fail?'Fix failed checks before shipping. Manual review remains separate.':s.review?'No structural blockers reported. '+s.review+' checks still need review.':'All listed checks report passing; this is not a deployment certification.';
  renderChecks();
}
function renderChecks(){
  document.querySelectorAll('.filter').forEach(b=>{const active=filter===b.dataset.filter;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});
  const root=$('checks');root.textContent='';if(!report)return;
  const rows=report.checks.filter(c=>filter==='all'||c.status===filter);
  if(!rows.length){const p=document.createElement('p');p.className='muted';p.textContent='No checks in this filter.';root.append(p);return}
  let group=null;
  for(const c of rows){
    if(group!==c.group){const h=document.createElement('h4');h.className='check-group';h.textContent=c.group;root.append(h);group=c.group}
    const item=document.createElement('article');item.className='check';
    const badge=document.createElement('span');badge.className='legend-dot '+c.status;badge.textContent={pass:'✓',fail:'×',review:'?'}[c.status];badge.setAttribute('aria-label',c.status==='pass'?'Passed':c.status==='fail'?'Failed':'Review');
    const content=document.createElement('div'),heading=document.createElement('h4'),detail=document.createElement('p'),origin=document.createElement('span');
    heading.textContent=c.title;detail.textContent=c.detail;origin.className='origin';
    origin.textContent=imported?'Imported claim · '+c.origin:c.origin==='manual'?'Human review':c.origin==='supplied'?'Supplied content':'Inspected artifact';
    content.append(heading,detail,origin);item.append(badge,content);root.append(item);
  }
}
let installEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;$('install').hidden=false});
$('install').addEventListener('click',async()=>{if(!installEvent)return;await installEvent.prompt();installEvent=null;$('install').hidden=true});
notice('Your files stay in this browser. No uploads to a server, no external URL requests.');
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
