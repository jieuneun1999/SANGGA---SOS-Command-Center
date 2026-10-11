import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import sharp from 'sharp';

const run=path.dirname(path.dirname(new URL(import.meta.url).pathname.replace(/^\//,'')));
const root='C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity';
const hash=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex');
const manifest=JSON.parse(await fs.readFile(run+'/build/authoring-manifest.json','utf8'));
const assetChecks=[];
for(const asset of [...new Map(manifest.assets.map(a=>[a.path,a])).values()]) {
 const actual=await hash(asset.path);
 assetChecks.push({name:asset.name,path:asset.path,expected:asset.sha256,actual,passed:actual===asset.sha256});
}
const authorityChecks=[];
for(const [name,file,expected] of [
 ['frozen-master',root+'/implementation/ResQCity_Project_Concept_Frozen_Implementation.md','889441469b917cd557e7f3fd5e4aedffa123d6061881c67778a45b397f08f476'],
 ['completed-film',root+'/presentation/final/ResQCity_Advanced_Motion_Final_Polish.mp4','dfdce7033226c3c80281e7b66928ccd6a79b16d1c76fd1997bf0952e8d533f90'],
 ['canva-import-source',run+'/import-source/ResQCity_Canva_Import_Polished.pptx','6480bcc14c314af7e30de561429b50b130e6ab7539d220b8dc12c43c8e3a6e8c']
 ]) {const actual=await hash(file);authorityChecks.push({name,path:file,expected,actual,passed:actual===expected});}
const imageChecks=[];
for(let n=1;n<=21;n++) {
 const file='slide-'+String(n).padStart(2,'0')+'.png';
 const before=await sharp(run+'/previews/'+file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const after=await sharp(run+'/final-previews/'+file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 let differentPixels=0,maxChannelDifference=0;
 if(before.info.width===after.info.width&&before.info.height===after.info.height&&before.data.length===after.data.length){
  for(let i=0;i<before.data.length;i+=4){let changed=false;for(let c=0;c<4;c++){const diff=Math.abs(before.data[i+c]-after.data[i+c]);maxChannelDifference=Math.max(maxChannelDifference,diff);if(diff)changed=true;}if(changed)differentPixels++;}
 }else differentPixels=-1;
 imageChecks.push({slide:n,beforeDimensions:[before.info.width,before.info.height],finalDimensions:[after.info.width,after.info.height],identical:differentPixels===0,differentPixels,maxChannelDifference});
}
const result={assetChecks,authorityChecks,imageChecks,mainSpeakingSeconds:manifest.mainSpeakingSeconds,allPreservationChecksPass:[...assetChecks,...authorityChecks].every(a=>a.passed),allFinalRendersIdentical:imageChecks.every(a=>a.identical)};
await fs.writeFile(run+'/validation/delivery-checks.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
if(!result.allPreservationChecksPass)process.exitCode=1;
