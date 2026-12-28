#!/usr/bin/env node
import {readFile, stat, realpath, access} from 'node:fs/promises';
import path from 'node:path';
import {checkRelease, readmeLinks, linkType, summarize} from '../lib/checks.mjs';
const args=process.argv.slice(2);
if(args.includes('--help')||args.includes('-h')){
  console.log('ReleaseGate — local repository preflight\n\nUsage: node bin/releasegate.mjs [directory] [--test-log relative.log] [--json]\nRead-only. No package scripts executed and no URLs fetched. Exit 1 = failed checks; 2 = tool error; 0 = no failed checks (manual review may remain).');
  process.exit(0);
}
try {
  let directory='.',testLogFile=null,json=false,dirSet=false;
  for(let i=0;i<args.length;i++){
    if(args[i]==='--json')json=true;
    else if(args[i]==='--test-log'){if(!args[i+1]||args[i+1].startsWith('-'))throw Error('--test-log requires a file path');testLogFile=args[++i]}
    else if(args[i].startsWith('-')||dirSet)throw Error('Unknown argument: '+args[i]);
    else {directory=args[i];dirSet=true}
  }
  const root=await realpath(path.resolve(directory));
  if(!(await stat(root)).isDirectory())throw Error('Specify a repository directory.');
  const within=(file)=>file===root||file.startsWith(root+path.sep);
  async function safePath(relative){
    try {
      if(typeof relative!=='string'||path.isAbsolute(relative))return null;
      const resolved=path.resolve(root,relative);
      if(!within(resolved))return null;
      const actual=await realpath(resolved);
      return within(actual)?actual:null;
    }catch{return null}
  }
  async function read(relative){
    const resolved=await safePath(relative);
    if(!resolved)return {present:false,text:''};
    const st=await stat(resolved);
    if(!st.isFile())return {present:false,text:''};
    if(st.size>500000)throw Error(relative+' exceeds 500 KB limit.');
    return {present:true,text:await readFile(resolved,'utf8')};
  }
  const manifest=await read('package.json');
  const readme=await read('README.md');
  const log=testLogFile?await read(testLogFile):{text:'',present:false};
  if(testLogFile&&!log.present)throw Error('Test log is missing or outside repository.');
  const localPaths=Object.create(null);
  for(const link of readmeLinks(readme.text)){
    if(linkType(link)!=='local')continue;
    const target=await safePath(decodeURIComponent(link.split(/[?#]/)[0]));
    try {if(!target)throw Error('missing or unsafe');await access(target,4);localPaths[link]=true;} catch {localPaths[link]=false;}
  }
  const report=checkRelease({manifest:manifest.text,readme:readme.text,testLog:log.text,source:'cli',localPaths,manifestPresent:manifest.present,readmePresent:readme.present});
  const summary=summarize(report);
  if(json)console.log(JSON.stringify(report,null,2));
  else {
    console.log('ReleaseGate / '+report.project+' — '+summary.verdict);
    for(const c of report.checks)console.log('['+c.status.toUpperCase().padEnd(6)+'] '+c.title+': '+c.detail);
    console.log('\n'+summary.pass+' passed / '+summary.fail+' failed / '+summary.review+' manual review · '+report.createdAt);
  }
  process.exitCode=summary.fail?1:0;
}catch(e){console.error('ReleaseGate: '+e.message);process.exitCode=2}
