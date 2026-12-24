import {build} from 'esbuild';import fs from 'fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'esm',write:false,target:'es2022',legalComments:'inline',loader:{'.webp':'dataurl'}});
const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',fs.readFileSync('template.html','utf8').replace('/*JS*/',()=>js));console.log((fs.statSync('dist/index.html').size/1e6).toFixed(2),'MB');
