import fs from 'node:fs/promises';
import {FileBlob,PresentationFile} from '@oai/artifact-tool';
const run='C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity/presentation/canva/rebuild-2026-10-08-004155';
const p=await PresentationFile.importPptx(await FileBlob.load(run+'/import-source/ResQCity_Canva_Import_Polished.pptx'));
await fs.mkdir(run+'/final-previews',{recursive:true});
for(let i=0;i<p.slides.items.length;i++){
 const b=await p.export({slide:p.slides.items[i],format:'png',scale:1});
 await fs.writeFile(run+'/final-previews/slide-'+String(i+1).padStart(2,'0')+'.png',new Uint8Array(await b.arrayBuffer()));
}
console.log(JSON.stringify({renderedFinalPptxSlides:p.slides.items.length}));
