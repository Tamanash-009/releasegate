import {mkdir,copyFile} from 'node:fs/promises';
const files=['index.html','app.js','styles.css','manifest.webmanifest','sw.js','lib/checks.mjs','icons/logo.svg','icons/icon-192.png','icons/icon-512.png'];
for(const file of files){
  const output=new URL('../dist/'+file,import.meta.url);
  await mkdir(new URL('./',output),{recursive:true});
  await copyFile(new URL('../'+file,import.meta.url),output);
}
console.log('Static build complete: '+files.length+' files in dist.');
