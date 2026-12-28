import test from 'node:test';
import assert from 'node:assert/strict';
import {checkRelease,readmeLinks,linkType,summarize,validateReport} from '../lib/checks.mjs';
const manifest=JSON.stringify({name:'sample',version:'1.0.1',license:'MIT',scripts:{test:'node --test',build:'node build.mjs'}});
const readme='# Example\n## Setup\n## Usage\n## Tests\n## Limitations\nSee [file](docs/file.png), [web](https://example.com) and [section](#setup).';
const check=(r,id)=>r.checks.find(x=>x.id===id);
test('valid manifest and docs are structural passes, test log remains manual',()=>{
 const r=checkRelease({manifest,readme,testLog:'# pass 20\n# fail 0'});
 assert.equal(check(r,'identity').status,'pass');assert.equal(check(r,'test-script').status,'pass');
 assert.equal(check(r,'test-evidence').status,'review');assert.equal(check(r,'remote-links').status,'review');
 assert.equal(summarize(r).verdict,'Needs review');
});
test('malformed package JSON and empty README fail',()=>{
 const r=checkRelease({manifest:'{bad',readme:''});
 assert.equal(check(r,'manifest').status,'fail');assert.equal(check(r,'readme').status,'fail');assert.equal(summarize(r).verdict,'Blocked');
});
test('placeholder scripts and invalid version fail',()=>{
 const r=checkRelease({manifest:JSON.stringify({name:'bad project',version:'one',scripts:{test:'echo "hello"',build:'true'}}),readme});
 for(const id of ['identity','test-script','build-script'])assert.equal(check(r,id).status,'fail');
});
test('explicit test failure markers prevent green claims',()=>{
 for(const log of ['# pass 10\n# fail 2','not ok 3 example','FAIL my-test']){
  const r=checkRelease({manifest,readme,testLog:log});assert.equal(check(r,'test-evidence').status,'fail');
 }
});
test('browser cannot claim local files inspected',()=>{
 const r=checkRelease({manifest,readme});
 assert.equal(check(r,'local-links').status,'review');
 assert.equal(check(r,'manifest').origin,'supplied');
});
test('CLI reports actual target map with missing relative file',()=>{
 const r=checkRelease({manifest,readme,source:'cli',localPaths:{'docs/file.png':false}});
 assert.equal(check(r,'local-links').status,'fail');
 assert.equal(check(r,'local-links').origin,'inspected');
 const ok=checkRelease({manifest,readme,source:'cli',localPaths:{'docs/file.png':true}});
 assert.equal(check(ok,'local-links').status,'pass');
});
test('link extraction ignores fenced code snippets and deduplicates',()=>{
 assert.deepEqual(readmeLinks('[a](docs/a.png) [b](docs/a.png)\n```js\n[ignore](bad)\n```\n![preview](<path with spaces.png>)'),['docs/a.png','path with spaces.png']);
});
test('URL syntax rejects credential, javascript and encoded absolute paths',()=>{
 for(const value of ['javascript:alert','file:///etc/passwd','https://a:b@example.com/','%2Fetc/passwd','C:\\a','bad%ZZ']) assert.equal(linkType(value),'invalid',value);
 assert.equal(linkType('docs/example.png#hash'),'local');
});
test('report validation rejects malformed, duplicated or injected statuses',()=>{
 const r=checkRelease({manifest,readme});assert.deepEqual(validateReport(r),r);
 assert.throws(()=>validateReport({...r,schemaVersion:99}));
 assert.throws(()=>validateReport({...r,checks:[r.checks[0],r.checks[0]]}));
 assert.throws(()=>validateReport({...r,checks:[{...r.checks[0],status:'arbitrary'}]}));
});
test('oversized manifest is rejected rather than parsed',()=>{
 const r=checkRelease({manifest:' '.repeat(500001),readme});
 assert.equal(check(r,'manifest').status,'fail');
});
