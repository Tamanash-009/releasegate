export const VERSION = 1;
const MAX = 500_000;
const statuses = ['pass', 'fail', 'review'];
const origins = ['inspected','supplied','manual'];
const cap = (s,n=200) => String(s??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,n);
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const nonempty = x => typeof x === 'string' && x.trim().length>0;

// This intentionally recognizes a restricted Markdown subset, not full CommonMark.
export function readmeLinks(text) {
  const cleaned = String(text).replace(/^```[^\n]*\n[\s\S]*?^```\s*$/gm,'');
  const links=[];
  const regex = /!?\[[^\]\n]*\]\(\s*(?:<([^>\n]+)>|([^\s)]+))(?:\s+"[^"\n]*")?\s*\)/g;
  for(const m of cleaned.matchAll(regex)) {
    const link = m[1] || m[2];
    if (!links.includes(link)) links.push(link);
    if(links.length===200) break;
  }
  return links;
}
export function linkType(url){
  if (/^https?:\/\//i.test(url)){
    try {
      const u=new URL(url); return u.hostname && !u.username && !u.password ? 'external' : 'invalid';
    } catch {return 'invalid'}
  }
  if (/^#/.test(url)) return 'anchor';
  if (/^mailto:/i.test(url)) return 'external';
  if (/^\/|^\\|^[a-z][a-z\d+.-]*:|[\x00-\x1f]/i.test(url)) return 'invalid';
  try { const decoded=decodeURIComponent(url.split(/[?#]/)[0]); return /^\/|^\\|^[a-z][a-z\d+.-]*:|[\x00-\x1f]/i.test(decoded)?'invalid':'local'; }
  catch{return 'invalid'}
}
export function checkRelease({manifest='',readme='',testLog='',source='browser',localPaths=null,readmePresent=true,manifestPresent=true}={}){
  const checks=[];
  const origin=source==='cli'?'inspected':'supplied';
  const add=(id,group,title,status,detail,o=origin)=>checks.push({id,group,title,status,detail:cap(detail,700),origin:o});
  let pkg;
  try {if(typeof manifest !=='string' || manifest.length>MAX)throw Error(); pkg=JSON.parse(manifest);if(!isObject(pkg))throw Error();}
  catch{pkg=null}
  add('manifest','Repository','Valid package manifest',pkg?'pass':'fail',!manifestPresent?'package.json not found.':pkg?'JSON parsed as an object.':'Provide valid package.json object (up to 500 KB).');
  if(pkg){
    const name = nonempty(pkg.name) && /^[a-z0-9@][a-z0-9@/._-]{0,213}$/.test(pkg.name);
    const version = nonempty(pkg.version) && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[\da-z-]+(?:\.[\da-z-]+)*)?(?:\+[\da-z-]+(?:\.[\da-z-]+)*)?$/i.test(pkg.version);
    add('identity','Repository','Package name and version',name&&version?'pass':'fail', name&&version ? 'Package identity fields are present and version resembles SemVer.' : 'Missing or unexpected package name/version fields.');
    for(const [id,label] of [['test','Test command'],['build','Build command']]){
      const cmd=pkg.scripts?.[id];
      const ok=nonempty(cmd) && !/^\s*(?:echo\b|true\b|exit\s+0\b|:)/i.test(cmd) && !/no test specified/i.test(cmd);
      add(id+'-script','Repository',label,ok?'pass':'fail',ok?'Non-placeholder script declared; execution not verified.':'Declare a non-placeholder npm '+id+' script.');
    }
    add('license','Repository','License field',nonempty(pkg.license)?'pass':'review',nonempty(pkg.license)?'Manifest license field present; actual terms not reviewed.':'Add a license field or decide whether intentionally unlicensed.');
  }
  const hasReadme=readmePresent&&nonempty(readme)&&readme.length<=MAX;
  add('readme','Documentation','README is present',hasReadme?'pass':'fail',hasReadme?'README contains text.':'Provide nonempty README text (up to 500 KB).');
  if(hasReadme){
    for(const [key,title,pattern] of [['setup','Setup instructions',/^#{1,6}\s+.*(?:install|set[ -]?up|quick[ -]?start|getting started)/im],['usage','Usage instructions',/^#{1,6}\s+.*(?:usage|how to use|running|demo)/im],['testing','Test instructions',/^#{1,6}\s+.*(?:test|verif)/im],['limits','Limitations disclosed',/^#{1,6}\s+.*(?:limit|caveat|known issue|scope)/im]]){
      add('docs-'+key,'Documentation',title,pattern.test(readme)?'pass':'review',pattern.test(readme)?'Matching Markdown heading found; its content is not assessed.':'No matching Markdown heading detected.');
    }
    const links=readmeLinks(readme);
    const invalid=links.filter(l=>linkType(l)==='invalid');
    const local=links.filter(l=>linkType(l)==='local');
    const unchecked=links.filter(l=>['external','anchor'].includes(linkType(l)));
    add('link-format','Documentation','Link target syntax',invalid.length?'fail':links.length?'pass':'review', invalid.length?invalid.length+' unsupported or invalid link target(s).':links.length?links.length+' inline Markdown link(s) parsed.':'No inline Markdown links found.');
    if(local.length && source==='cli' && localPaths){
      const missing=local.filter(l=>localPaths[l] !== true);
      add('local-links','Documentation','Local link targets',missing.length?'fail':'pass',missing.length ? missing.length+' missing, unsafe or unreadable target(s): '+missing.map(x=>cap(x,100)).slice(0,6).join(', '):local.length+' repository-relative target(s) readable on disk.');
    }else add('local-links','Documentation','Local link targets','review',local.length?local.length+' relative links; run CLI to inspect target files.':'No relative link targets inspected.','manual');
    add('remote-links','Live release','External URLs and anchors','review',unchecked.length?unchecked.length+' external URLs/anchors not fetched. Verify destination and signed-out access separately.':'Add deployment/documentation links if appropriate.','manual');
  }
  const log=typeof testLog==='string'&&testLog.length<=MAX?testLog:'';
  // Match Node's TAP summary or explicit failures. Logs never represent proof of a current run.
  const failLine=log.match(/^\s*#?\s*fail(?:ed)?\s*[: ]\s*(\d+)\s*$/im);
  const passLine=log.match(/^\s*#?\s*pass(?:ed)?\s*[: ]\s*(\d+)\s*$/im);
  const hasFailure=Number(failLine?.[1]||0)>0||/^\s*not ok\s+\d+/im.test(log)||/^\s*FAIL(?:\s|$)/m.test(log);
  add('test-evidence','Verification','Test execution evidence',hasFailure?'fail':'review',hasFailure?'Supplied log includes a failure marker. Review and rerun.':passLine?'Supplied log reports '+cap(passLine[1],12)+' passing checks; authenticity and current revision not verified.':log?'Supplied log lacks a recognized pass summary. Verify a fresh test run.':'No test log supplied. Run tests and record exact revision.','supplied');
  add('build-evidence','Verification','Production build evidence','review','Run the production build and record its exit status at the exact release revision.','manual');
  add('live-evidence','Live release','Signed-out deployed workflow','review','Open the public URL, exercise a real workflow and verify output on desktop/mobile.','manual');
  add('privacy','Verification','Privacy and secret review','review','Inspect tracked files, dependencies and environment configuration. This tool is not a security scanner.','manual');
  return {schemaVersion:VERSION,source:source==='cli'?'cli':'browser',createdAt:new Date().toISOString(),project:pkg&&nonempty(pkg.name)?cap(pkg.name,80):'Untitled project',checks};
}
export function validateReport(raw){
  if(!isObject(raw)||raw.schemaVersion!==VERSION||!['cli','browser'].includes(raw.source)||!nonempty(raw.project)||!Array.isArray(raw.checks)||!raw.checks.length||raw.checks.length>100)throw Error('Unsupported ReleaseGate report.');
  const ids=new Set();
  const checks=raw.checks.map(x=>{
    if(!isObject(x)||!nonempty(x.id)||ids.has(x.id)||!nonempty(x.group)||!nonempty(x.title)||!statuses.includes(x.status)||!origins.includes(x.origin)||typeof x.detail!=='string')throw Error('Invalid or duplicate check in report.');
    if(x.id.length>80)throw Error('Invalid check ID.');
    ids.add(x.id);
    return {id:x.id,group:cap(x.group,80),title:cap(x.title,180),status:x.status,detail:cap(x.detail,700),origin:x.origin};
  });
  const date=new Date(raw.createdAt);
  if(typeof raw.createdAt!=='string'||!Number.isFinite(date.getTime()))throw Error('Invalid report timestamp.');
  return {schemaVersion:VERSION,source:raw.source,project:cap(raw.project,80),createdAt:date.toISOString(),checks};
}
export function summarize(report){
  const pass=report.checks.filter(c=>c.status==='pass').length;
  const fail=report.checks.filter(c=>c.status==='fail').length;
  const review=report.checks.length-pass-fail;
  return {pass,fail,review,total:report.checks.length,verdict:fail?'Blocked':review?'Needs review':'Checks passed'};
}
