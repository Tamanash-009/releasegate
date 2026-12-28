import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const cli = new URL('../bin/releasegate.mjs',import.meta.url).pathname;
async function fixture(content){
 const dir=await mkdtemp(resolve(tmpdir(),'releasegate-fixture-'));
 await writeFile(resolve(dir,'package.json'),JSON.stringify({name:'trial',version:'1.0.0',license:'MIT',scripts:{test:'node --test',build:'node build.js'}}));
 await writeFile(resolve(dir,'README.md'),content);
 return dir;
}
const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});
test('CLI observes real local paths without executing manifest scripts',async()=>{
 const dir=await fixture('# Demo\n## Setup\n[exists](docs/ok.txt)');
 await mkdir(resolve(dir,'docs'));await writeFile(resolve(dir,'docs/ok.txt'),'ok');
 const res=run(dir,'--json');
 assert.equal(res.status,0,res.stderr);const data=JSON.parse(res.stdout);
 assert.equal(data.checks.find(c=>c.id==='local-links').status,'pass');assert.equal(data.source,'cli');
});
test('CLI fails missing and outside symlink targets',async()=>{
 const dir=await fixture('[missing](docs/missing.txt) [outside](outside.txt) [traversal](../outside.txt)');
 await symlink('/etc/hosts',resolve(dir,'outside.txt'));
 const res=run(dir,'--json');assert.equal(res.status,1);
 assert.equal(JSON.parse(res.stdout).checks.find(c=>c.id==='local-links').status,'fail');
});
test('CLI rejects absolute test-log path',async()=>{
 const dir=await fixture('# Test');
 const res=run(dir,'--test-log','/etc/hosts','--json');
 assert.equal(res.status,2);assert.match(res.stderr,/outside repository/);
});
test('unknown options return tool error',()=>assert.equal(run('--bad').status,2));
