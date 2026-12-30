import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
await build({entryPoints:['plugin/entry.js'],outfile:'web/owlbear-runtime.js',bundle:true,format:'esm',target:'es2022',external:['./app.js','./obr-adapter.js'],legalComments:'eof'});
const html=readFileSync('web/index.html','utf8').replace('src="app.js"','src="owlbear-runtime.js"');
writeFileSync('web/owlbear.html',html);
const base=process.env.FARLANDERS_PLUGIN_BASE;const asset=f=>base?new URL(f,base.endsWith('/')?base:base+'/').href:'./'+f;
writeFileSync('web/owlbear-manifest.json',JSON.stringify({name:'Farlanders VTT Bridge',version:'0.8.0',manifest_version:1,description:'Local rules and AI proposal bridge for a GM scene.',author:'Farlanders Studio',icon:asset('icon-192.png'),action:{title:'Farlanders VTT Bridge',icon:asset('icon-192.png'),popover:asset('owlbear.html'),width:480,height:700}},null,2));
