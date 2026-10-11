import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {Presentation, PresentationFile} from '@oai/artifact-tool';

const ROOT='C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity';
const RUN=path.dirname(path.dirname(new URL(import.meta.url).pathname.replace(/^\//,'')));
const SKILL='C:/Users/Papa/.codex/plugins/cache/openai-primary-runtime/presentations/26.915.20218/skills/presentations';
const {resolvePresentationFont}=await import(pathToFileURL(SKILL+'/container_tools/artifact_tool_utils.mjs'));
const font=resolvePresentationFont();
const outline=JSON.parse(await fs.readFile(RUN+'/outline.json','utf8'));
const assets=Object.fromEntries(outline.assetManifest.map(x=>[x.name,x.path]));
const C={bg:'#030b14',panel:'#091827',white:'#edf6ff',muted:'#a9bdcd',red:'#ed3540',blue:'#67b9ff',line:'#233d51',amber:'#e8b463'};
const p=Presentation.create({slideSize:{width:1280,height:720}});
let seq=0;const used=[];const timed=[];const diagramGeometry=new WeakMap();
const mainTiming=[20,20,30,30,25,25,20,20,25,25,40,45,25,30,10];

function box(s,x,y,w,h,fill=C.panel,line=C.line,r=0){return s.shapes.add({geometry:r?'roundRect':'rect',name:'box-'+(++seq),position:{left:x,top:y,width:w,height:h},fill,line:{fill:line,width:line==='none'?0:1},...(r?{borderRadius:r}:{})});}
function txt(s,t,x,y,w,h,size=24,color=C.white,bold=false,align='left'){
 const a=s.shapes.add({geometry:'textbox',name:'text-'+(++seq),position:{left:x,top:y,width:w,height:h},fill:'none',line:{fill:'none',width:0}});
 a.text=t;a.text.style={typeface:font,fontSize:size,color,bold,autoFit:'none',wrap:'square',alignment:align,verticalAlignment:'top',insets:{left:0,right:0,top:0,bottom:0}};return a;
}
function brand(s,x=48,y=26,size=21){txt(s,'ResQCity',x,y,220,32,size,C.white,true);}
function slide(n,label,title,subtitle='',appendix=false){const s=p.slides.add();s.background.fill=C.bg;brand(s);txt(s,appendix?'TECHNICAL APPENDIX':label,840,28,392,26,16,C.blue,false,'right');if(title)txt(s,title,48,76,1184,62,43,C.white,true);if(subtitle)txt(s,subtitle,48,141,1184,50,23,C.muted);txt(s,'QUEZON CITY',48,681,300,20,14,C.muted);txt(s,String(n).padStart(2,'0'),1188,677,44,26,17,C.muted,false,'right');return s;}
function note(s,n,t,seconds=0){seconds=mainTiming[n-1]||0;const source=outline.slides[n-1];s.speakerNotes.textFrame.setText(t+'\n\nSources: '+source.source+'\nFrozen authority: '+ROOT+'/implementation/ResQCity_Project_Concept_Frozen_Implementation.md\nSource assets: '+used.filter(x=>x.slide===n).map(x=>x.path+(x.crop?' (composition crop)':'')).join('; ')+'\n'+(seconds?'Suggested speaking time: '+seconds+' seconds.':'Appendix: open during questions.'));timed.push({slide:n,seconds,title:source.title});}
async function pic(s,n,key,x,y,w,h,crop){const file=assets[key]||key;let b=await fs.readFile(file);const meta=await sharp(b).metadata();if(crop)b=await sharp(b).extract(crop).png().toBuffer();s.images.add({blob:new Uint8Array(b),contentType:crop?'image/png':file.toLowerCase().endsWith('.png')?'image/png':'image/jpeg',alt:key,fit:'contain',position:{left:x,top:y,width:w,height:h}});used.push({slide:n,name:key,path:file,crop:crop||null,width:meta.width,height:meta.height,sha256:createHash('sha256').update(await fs.readFile(file)).digest('hex')});}
function node(s,title,body,x,y,w,h,color=C.blue){const a=box(s,x,y,w,h,C.panel,color,10);diagramGeometry.set(a,{x,y,w,h});txt(s,title,x+18,y+15,w-36,38,25,color,true);txt(s,body,x+18,y+59,w-36,h-68,19,C.white);return a;}
function arrow(s,a,b,from='right',to='left',color=C.blue,dash=false){
 const A=diagramGeometry.get(a),B=diagramGeometry.get(b);
 const port=(g,side)=>side==='left'?[g.x,g.y+g.h/2]:side==='right'?[g.x+g.w,g.y+g.h/2]:side==='top'?[g.x+g.w/2,g.y]:[g.x+g.w/2,g.y+g.h];
 const start=port(A,from),end=port(B,to);let points;
 if(from==='left'||from==='right'){const m=(start[0]+end[0])/2;points=[start,[m,start[1]],[m,end[1]],end];}
 else {const m=(start[1]+end[1])/2;points=[start,[start[0],m],[end[0],m],end];}
 // Explicit editable segments survive Canva import without elbow straightening.
 for(let i=1;i<points.length;i++){
  const [x1,y1]=points[i-1],[x2,y2]=points[i];const horizontal=y1===y2;const length=Math.abs(horizontal?x2-x1:y2-y1);if(length<0.01)continue;
  const lx=Math.min(x1,x2),ly=Math.min(y1,y2);const segments=dash?Math.ceil(length/13):1;
  for(let d=0;d<segments;d++){const offset=dash?d*13:0,span=dash?Math.min(7,length-offset):length;if(span<=0)continue;box(s,horizontal?lx+offset:lx-1,horizontal?ly-1:ly+offset,horizontal?span:2,horizontal?2:span,color,'none');}
 }
 const rotation=to==='left'?0:to==='right'?180:to==='top'?90:270;
 const x=to==='left'?end[0]-10:to==='right'?end[0]:end[0]-5;
 const y=to==='top'?end[1]-10:to==='bottom'?end[1]:end[1]-5;
 return s.shapes.add({geometry:'rightArrow',name:'diagram-arrow-'+(++seq),position:{left:x,top:y,width:10,height:10,rotation},fill:color,line:{fill:'none',width:0}});
}
function rail(s,items,y=207){const gap=18,w=(1184-(items.length-1)*gap)/items.length;return items.map((t,i)=>{const x=48+i*(w+gap);const a=box(s,x,y,w,58,C.panel,C.line,6);txt(s,t,x+8,y+17,w-16,28,20,C.white,true,'center');if(i)txt(s,'→',x-20,y+16,20,30,20,C.blue);return a;});}
function sideHeading(s,kicker,title,body,status='Approved design'){txt(s,kicker,48,135,350,30,16,C.blue);txt(s,title,48,185,350,180,45,C.white,true);txt(s,body,48,385,350,140,24,C.muted);txt(s,status,48,626,350,24,16,status.startsWith('Planned')?C.amber:C.muted);}
function bullets(s,items,x,y,w,size=24,gap=68){items.forEach((t,i)=>{txt(s,String(i+1).padStart(2,'0'),x,y+i*gap,36,28,18,C.blue,true);txt(s,t,x+50,y+i*gap,w-50,gap-8,size,C.white);});}

// 01: Native text and original product imagery form the cover.
{
 const s=slide(1,'CITIZEN SOS · HUMAN RESPONSE','');
 txt(s,'ResQ',48,144,390,110,88,C.white,true);txt(s,'City',275,144,240,110,88,C.red,true);
 txt(s,'Real people.\nFaster help.',52,271,540,180,63,C.white,true);
 txt(s,'Citizen emergency reporting and\naccountable response coordination.',54,483,515,80,26,C.muted);
 await pic(s,1,'command-center',610,343,615,308);
 await pic(s,1,'approved-mobile',833,105,255,538,{left:24,top:12,width:315,height:684});
 txt(s,'Local demonstration · Synthetic data',610,655,600,22,15,C.muted);
 note(s,1,'Introduce ResQCity as an emergency reporting and response-coordination project for Quezon City. The citizen UI is the current approved design; the Command Center image is an actual local capture. The operational demonstration uses synthetic data.',20);
}
{
 const s=slide(2,'PROJECT PURPOSE','A report needs a path to action.','ResQCity connects citizen information to a shared operational record.');
 const items=[['Citizen','Emergency, location\nand people affected'],['SOS report','Stable report identity\nSaved before sending'],['Incident','Operator review\nLinked reports'],['Response','Human approval\nControlled dispatch']];
 const nodes=items.map((v,i)=>node(s,v[0],v[1],48+i*306,263,266,175,i===0?C.red:C.blue));
 for(let i=0;i<3;i++)arrow(s,nodes[i],nodes[i+1]);
 txt(s,'The report and the incident remain distinct.',48,497,1184,44,34,C.white,true);
 txt(s,'One incident can link several citizen reports without losing their original identities.',48,554,1184,72,25,C.muted);
 note(s,2,'Explain the workflow in plain language: citizen reporting, durable report, operator incident review, approved response. These are separate domain records. Do not promise a measured reduction in response times.',30);
}
{
 const s=slide(3,'LOW-FIDELITY WIREFRAME','Citizen SOS journey','Six reporting states, with a saved-report route back to progress.');
 rail(s,['Home','Type','Details','Review','Transmission','Progress'],202);
 // Original grayscale panels, focused for classroom readability.
 await pic(s,3,'wireframe-mobile',48,285,245,339,{left:90,top:381,width:469,height:960});
 await pic(s,3,'wireframe-mobile',318,285,245,339,{left:1620,top:381,width:469,height:960});
 await pic(s,3,'wireframe-mobile',588,285,245,339,{left:2130,top:381,width:469,height:960});
 txt(s,'Save before send',877,300,350,44,28,C.white,true);
 txt(s,'SQLite keeps the same report\non the device when transport fails.',877,361,350,96,23,C.muted);
 txt(s,'Return paths',877,475,350,40,28,C.white,true);
 txt(s,'SOS → Progress → Reports\nReports → Selected report → Status',877,531,350,82,23,C.muted);
 note(s,3,'Walk through Home, emergency type, location/details, Review, Transmission and Progress. The three enlarged grayscale panels show the SOS action, review and queued state. Saved Reports reopens the existing record. The complete source board also contains every panel and its navigation labels.',45);
}
{
 const s=slide(4,'LOW-FIDELITY WIREFRAME','One operational workspace','Queue, map and report inspector keep the selected SOS in context.');
 const dest=['Overview','Live Operations','Incidents','Dispatches','Resources','Facilities','History'];
 dest.forEach((t,i)=>{if(i===1)box(s,48,209+i*51,230,42,'#142536',C.blue,4);txt(s,t,64,218+i*51,205,33,23,i===1?C.white:C.muted,i===1);});
 await pic(s,4,'wireframe-command',314,208,918,382,{left:1620,top:381,width:1485,height:620});
 txt(s,'Select a report → inspect details → acknowledge or link an incident',316,612,900,46,23,C.white);
 note(s,4,'Show the seven real workspace destinations. Live Operations has the incoming queue, geographic canvas and report inspector. Resources covers teams, vehicles and stock; Facilities covers evacuation centres and hospital reference information; History retains state changes and operational audit. Selection alone is not a database transition.',40);
}
{
 const s=slide(5,'CITIZEN EXPERIENCE','Citizen SOS','Capture the emergency, location and people affected. Save locally before transmission.');
 await pic(s,5,'approved-mobile',60,202,1160,452);
 txt(s,'Approved design',48,655,300,22,16,C.muted);
 note(s,5,'The five approved mobile screens show the intended product experience. Explain the fast SOS entry, incident category, location/details, offline queue and progress. The final frozen implementation also preserves a Review step. Avoid implying every illustrated progress status is already integrated in the current mobile checkpoint.',40);
}
{
 const s=slide(6,'ACTUAL COMMAND CENTER','Live Operations','Operators open reports from the queue or map at their stored coordinates.');
 await pic(s,6,'command-center',48,194,1184,456);
 txt(s,'Local demonstration · Synthetic data',48,655,600,22,16,C.muted);
 note(s,6,'This is the actual Command Center, with geographically distributed synthetic reports. The map uses persisted coordinates. No new data was written during this presentation rebuild. Highlight queue/map selection and the selected report inspector.',35);
}
{
 const s=slide(7,'INCIDENT MANAGEMENT','');sideHeading(s,'INCIDENT WORKSPACE','See the event\nin context.','Filter the list, review the selected incident and follow its operational state.');
 await pic(s,7,'approved-incidents',448,156,784,506);
 note(s,7,'Use the incident workspace to explain filters, selection, incident summary, units, reports and timeline. This is the approved design; it is not evidence of an active real incident.',30);
}
{
 const s=slide(8,'INCIDENT MANAGEMENT','Review the complete incident','Reports, location, media and operator notes sit beside the verification checklist.');
 await pic(s,8,'approved-detail',48,207,849,436);
 txt(s,'Verification',934,223,297,40,29,C.white,true);
 await pic(s,8,'approved-detail-focus',934,292,298,148,{left:936,top:526,width:491,height:227});
 txt(s,'Check the location, incident\ntype and reporter information\nbefore progressing the case.',934,471,298,128,22,C.muted);
 txt(s,'Approved design',48,655,300,22,16,C.muted);
 note(s,8,'The main incident screen and the separate verification focus are both from owner-approved UI. Explain the grouped reports, media, location and notes. The focus panel is separated, with no duplicate overlays obscuring the main screen.',30);
}
{
 const s=slide(9,'HUMAN OPERATIONAL AUTHORITY','');sideHeading(s,'RECOMMENDATION WORKFLOW','Review the\nresponse.\nMake the call.','Review the rationale, then approve, modify, reject or investigate.','Planned workflow · M13–M14');
 await pic(s,9,'approved-recommendation',448,157,784,506);
 note(s,9,'This is the approved design for the planned recommendation workflow. M13 builds a grounded recommendation and M14 retains the human decision. The UI reference contains illustrative distances, ETA and protocol language; those values are not current operational evidence. Do not read them as verified service guarantees.',40);
}
{
 const s=slide(10,'DISPATCH COORDINATION','');sideHeading(s,'DISPATCH WORKSPACE','Approve.\nAssign.\nFollow through.','Review pending assignments and follow the supported dispatch lifecycle.');
 await pic(s,10,'approved-dispatch',448,163,784,498);
 note(s,10,'Explain pending versus active dispatches and selected assignment context. Human approval goes through controlled backend validation, availability/concurrency checks and an Oracle transaction. Exact implemented states and permitted transitions remain governed by M6–M8. The image is approved UI, not live telemetry.',35);
}
{
 const s=slide(11,'FROZEN CORE ARCHITECTURE','Oracle owns the operational record.','Controlled API access. Realtime updates after a successful Oracle commit.');
 const app=node(s,'Android citizen app','React Native + TypeScript\nExpo Development Build\nSQLite durable SOS queue',48,216,290,157);
 const api=node(s,'NestJS REST API','JWT / RBAC\nnode-oracledb\nExplicit SQL / PL/SQL',422,216,326,157);
 const db=node(s,'Oracle AI Database 26ai Free','Relational constraints + Spatial\nDispatch packages\nAudit and status history',832,216,400,157);
 arrow(s,app,api);arrow(s,api,db);
 const socket=node(s,'After commit · Socket.IO','Immediate operator notification',832,416,400,104);
 arrow(s,db,socket,'bottom','top');
 const cc=node(s,'Command Center','Next.js / React / TypeScript\nMapLibre · OSM-derived tiles',422,548,326,109);
 arrow(s,socket,cc,'left','right');
 const n8n=node(s,'Planned M9 · n8n','Async enrichment and retries\nAfter SOS persistence',48,548,290,109,C.amber);
 arrow(s,api,n8n,'bottom','top',C.amber,true);
 txt(s,'NestJS owns commit / rollback.',832,560,400,38,24,C.white,true);
 txt(s,'Roles: CITIZEN · OPERATOR\nRESOURCE_MANAGER · ADMIN',832,606,400,54,19,C.muted);
 note(s,11,'Trace citizen SQLite through NestJS to Oracle. Clients do not bypass the API. Oracle is authoritative for operational data; NestJS owns transaction completion. Only after commit does Socket.IO publish to the Command Center. The planned n8n enrichment lane is asynchronous and is not the main backend or source of truth. Expo Go is not the long-term runtime. No ORM-first data-access claim.',55);
}
{
 const s=slide(12,'FROZEN PLANNED ARCHITECTURE','Evidence informs the recommendation.','M9–M14 · The valid SOS reaches the operator before long-running enrichment completes.');
 const orchestrate=node(s,'M9 · n8n Community','Fetch · normalize\nValidate · retry',48,214,306,123,C.amber);
 const evidence=node(s,'M10–M11 · Evidence','Separate urgency, credibility\nand abuse risk\nSource + time + location + reliability',48,373,306,176,C.amber);
 const sop=node(s,'M12 · SOP retrieval','Documents → chunks\nNVIDIA remote embeddings\nOracle VECTOR → retrieved SOPs',427,214,363,176,C.amber);
 const context=node(s,'Grounded context','SQL facts + Spatial context\nEvidence + scores + retrieved SOPs',427,466,363,115,C.blue);
 const model=node(s,'M13 · External model','Luna / DeepSeek V4 Flash\nInterchangeable API adapter',868,267,364,125,C.amber);
 const human=node(s,'M14 · Human review','Approve · modify · reject · investigate',868,466,364,115,C.red);
 arrow(s,orchestrate,evidence,'bottom','top',C.amber,true);arrow(s,evidence,context,'right','left',C.amber,true);arrow(s,sop,context,'bottom','top',C.amber,true);arrow(s,context,model,'right','left',C.amber,true);arrow(s,model,human,'bottom','top',C.amber,true);
 txt(s,'Controlled NestJS / Oracle operation → audit',868,610,364,47,21,C.white,true);
 txt(s,'External services · No local embedding model or local LLM',48,619,754,28,18,C.muted);
 note(s,12,'Explain planned n8n enrichment, separate deterministic scores and provenance. Weak corroboration alone must not suppress a potentially life-threatening SOS. NVIDIA produces remote embeddings; Oracle stores vectors. The external Luna / DeepSeek V4 Flash adapter combines exact SQL/Spatial facts, evidence, scores and retrieved SOP context. Humans decide; approved operations return through the controlled API and audit. Optional Property Graph is outside this core path.',65);
}
{
 const s=slide(13,'ORACLE DOMAIN MODEL','One incident can have several reports.','Each SOS keeps its own identity; incident links record how the reports relate.');
 const a=node(s,'SOS_REPORTS','Original citizen record',48,208,314,106);
 const b=node(s,'INCIDENT_REPORT_LINKS','PRIMARY · RELATED · DUPLICATE',447,208,386,106);
 const c=node(s,'INCIDENTS','Operational event',918,208,314,106);arrow(s,a,b);arrow(s,b,c);
 await pic(s,13,'oracle-sos-grid',48,326,1184,154,{left:0,top:0,width:914,height:144});
 await pic(s,13,'oracle-join-grid',48,495,1184,156,{left:0,top:0,width:755,height:146});
 txt(s,'Oracle SQL Developer · Synthetic demonstration data',48,655,900,22,16,C.muted);
 note(s,13,'Point out the SIM-prefix synthetic report rows, then the real joined readback. The join links reports to incidents through the relationship table rather than conflating their identities. These are captured native SQL Developer results, not recreated tables.',35);
}
{
 const s=slide(14,'CONTROLLED ORACLE TRANSACTION','Approval is one controlled operation.','Validate the actor and state, lock the selected assets, then apply the changes together.');
 await pic(s,14,'oracle-package',48,208,713,429,{left:401,top:257,width:1045,height:628});
 await pic(s,14,'oracle-package',828,202,404,221);
 bullets(s,['Human approval','Validate + lock records','State changes + audit','NestJS commit / rollback'],832,443,398,22,48);
 txt(s,'PKG_DISPATCH · Stored source inspection',48,655,760,22,16,C.muted);
 note(s,14,'The package source shows actor validation, dispatch-state checks and the explicit lock order. Source inspection is not a fresh transaction execution test. Explain that availability and conflicting assignments are checked, state/audit changes are atomic, and NestJS commits or rolls back the operation.',40);
}
{
 const s=slide(15,'PRODUCT DEMONSTRATION','');
 await pic(s,15,'film-poster',0,0,1280,720);
 note(s,15,'Close the main narrative: citizen reports and human decisions share a traceable operational record. Play the separate final 98-second movie if time permits, or leave this closing screen visible during questions. The movie is not embedded because the connector upload endpoint rejects MP4. No claim of production release.',15);
}
{
 const s=slide(16,'','Oracle schema and migration history','The native SQL Developer workspace shows the schema and migration ledger.',true);
 await pic(s,16,'oracle-migrations',48,211,733,401);
 txt(s,'Applied migrations',829,231,403,40,28,C.white,true);
 await pic(s,16,'oracle-migrations',829,296,403,90,{left:359,top:569,width:432,height:83});
 txt(s,'Oracle foundation\nOperational logic + seeds\nM6–M8 operational core',829,419,403,123,25,C.muted);
 txt(s,'Oracle SQL Developer · Local demonstration',48,655,900,22,16,C.muted);
 note(s,16,'Use during technical questions. This is the real native Oracle SQL Developer GUI connected to the local ResQCity schema. The ledger documents applied schema migrations; it does not claim production deployment.');
}
{
 const s=slide(17,'','Stored dispatch records','Persisted assignments retain their incident relationship and supported status.',true);
 await pic(s,17,'oracle-dispatches',48,211,733,401);
 txt(s,'Persisted states',829,211,403,40,28,C.white,true);
 await pic(s,17,'oracle-dispatches',829,275,403,320,{left:359,top:569,width:436,height:323});
 txt(s,'Oracle SQL Developer · Synthetic demonstration data',48,655,900,22,16,C.muted);
 note(s,17,'Use the real SQL Developer grid to discuss stored dispatch states. The demonstration includes approved, en-route, arrived, recommended, completed and cancelled rows. They are synthetic persisted examples, not real live response activity.');
}
{
 const s=slide(18,'','Oracle data and retrieval design','Exact operational status and availability come from SQL / Spatial.',true);
 const cols=[['Relational','Reports · incidents · links\nDispatches · teams · responders\nVehicles · stock · facilities\nHistory and audit',C.blue],['Spatial','Area containment\nNearby reports and incidents\nAvailable resources\nFacility proximity',C.blue],['Planned VECTOR','SOP / procedure chunks\nNVIDIA remote embeddings\nSemantic retrieval context\nGrounded recommendations',C.amber]];
 cols.forEach((v,i)=>{txt(s,v[0],48+i*405,230,360,42,30,v[2],true);txt(s,v[1],48+i*405,307,360,211,24,C.white);});
 box(s,48,578,1184,66,C.panel,C.line,8);txt(s,'Optional Property Graph',68,593,390,37,25,C.amber,true);txt(s,'Advanced relationships after the core is stable.',494,595,718,36,24,C.muted);
 note(s,18,'Relational constraints and explicit SQL own exact operational truth. Spatial supports area and proximity context. VECTOR/RAG is planned for documents and procedures; vectors do not decide exact resource availability. Property Graph remains an optional stretch capability.');
}
{
 const s=slide(19,'','Planned evidence sources','Availability and access conditions remain explicit.',true);
 const values=[['Source','Intended use','Plan status'],['Citizen SOS + simulated local sensors','Local report / marked demo evidence','Core plan'],['Open-Meteo','Weather context','Core plan'],['USGS + GDACS','International event context','Core plan'],['PHIVOLCS public + QC public references','Philippine hazard / local context','Core plan'],['QCDRRMO / iRISE-UP + PAGASA','Official data where granted / stable','Conditional'],['NASA FIRMS + GeoRisk / HazardHunter','Suitable thermal / approved hazard data','Later / optional']];
 const t=s.tables.add({rows:values.length,columns:3,left:48,top:207,width:1184,height:363,columnWidths:[491,465,228],values});
 t.borders.assign({fill:C.line,width:1,style:'solid'});
 for(let r=0;r<values.length;r++){t.rows[r].height=r===0?48:52;for(let c=0;c<3;c++){const cell=t.getCell(r,c);cell.fill=r===0?'#142536':C.bg;cell.text.style={typeface:font,fontSize:20,color:r===0?C.blue:C.white,bold:r===0,autoFit:'none',insets:{left:12,right:12,top:12,bottom:8}};}}
 txt(s,'Preserve source class, observation / retrieval time, affected area and reliability.',48,594,1184,37,23,C.white);
 txt(s,'OFFICIAL_PH · OFFICIAL_LOCAL_QC · INTERNATIONAL_AUTH · WEATHER_MODEL\nLOCAL_SENSOR · CITIZEN_REPORT · PUBLIC_SUPPORTING',48,637,1184,39,16,C.muted);
 note(s,19,'These are frozen implementation-plan choices, not newly verified API availability. PAGASA public advisories can corroborate reports; structured access is optional where stable. QCDRRMO/iRISE-UP requires granted access. NASA FIRMS is suitable for appropriate larger thermal events, not proof of a specific building fire. GeoRisk/HazardHunter requires approved access. Weak corroboration alone does not suppress a potentially life-threatening report.');
}
{
 const s=slide(20,'','Frozen implementation roadmap','All eighteen milestones, with the current checkpoint kept visible.',true);
 const groups=[['M0–M5 · Foundation',C.blue,[['M0','Feasibility'],['M1','Oracle foundation'],['M2','SQL / PL/SQL + seeds'],['M3','Citizen SOS'],['M4','SOS → Oracle → map'],['M5','Map-first Command Center']]],['M6–M8 · Active WIP',C.red,[['M6','Operational lifecycles'],['M7','Spatial intelligence'],['M8','Transactions + audit']]],['M9–M14 · Planned',C.amber,[['M9','n8n orchestration'],['M10','Deterministic scoring'],['M11','External evidence'],['M12','VECTOR / RAG'],['M13','Agent assessment'],['M14','Human review / approval']]],['M15–M17 · Later',C.amber,[['M15','History + readiness'],['M16','Reliability / demo hardening'],['M17','Stretch after core']]]];
 groups.forEach((g,i)=>{const x=48+i*306;txt(s,g[0],x,222,282,40,24,g[1],true);g[2].forEach((v,j)=>{txt(s,v[0],x,291+j*53,49,28,19,g[1],true);txt(s,v[1],x+57,290+j*53,226,45,21,C.white);});});
 txt(s,'Milestones describe the full frozen plan; they are not a completion claim.',48,635,1184,30,23,C.muted);
 note(s,20,'The current canonical checkpoint is M6–M8 active WIP. Present M0–M5 as foundation scope, not a blanket release-completion assertion. M9–M14 add asynchronous evidence, retrieval and recommendations. M15–M16 add history, preparedness and hardening. M17 is a stretch phase after core completion.');
}
{
 const s=slide(21,'','Current checkpoint and later capabilities','Human operators retain authority over consequential dispatch.',true);
 const sections=[['Current · M6–M8 active WIP','Local operational foundation; final visual acceptance and release remain open.',C.red],['Planned · M9–M14','n8n, separate evidence scores, external corroboration, VECTOR / RAG and model recommendations.',C.amber],['Later · M15–M16','Readiness / history analysis, after-action information, reconnect and demo hardening.',C.amber],['Stretch · M17','Graph, clustering, SMS, one-hop relay, optional official sensors, routing / heatmaps and controlled MCP.',C.amber],['Future scope','Multi-hop mesh, LoRa infrastructure, satellite links and production-scale deployment.',C.muted]];
 sections.forEach((v,i)=>{txt(s,v[0],48,220+i*86,331,38,23,v[2],true);txt(s,v[1],409,220+i*86,823,64,23,C.white);});
 note(s,21,'Use this appendix to distinguish current local WIP from planned, later, stretch and future-only capabilities. No autonomous dispatch, local LLM, local embedding model or production-readiness claim. The frozen master remains implementation authority.');
}

await fs.mkdir(RUN+'/previews',{recursive:true});await fs.mkdir(RUN+'/source',{recursive:true});
const candidate=RUN+'/source/ResQCity_Canva_Source_v3.pptx';
await(await PresentationFile.exportPptx(p)).save(candidate);
await fs.writeFile(RUN+'/build/authoring-manifest.json',JSON.stringify({font,slideCount:p.slides.items.length,assets:used,timing:timed,mainSpeakingSeconds:timed.slice(0,15).reduce((a,x)=>a+x.seconds,0),candidate},null,2));
console.log(JSON.stringify({stage:'exported',candidate,font,slides:p.slides.items.length}));
for(let i=0;i<p.slides.items.length;i++){const s=p.slides.items[i];const b=await p.export({slide:s,format:'png',scale:1});await fs.writeFile(RUN+'/previews/slide-'+String(i+1).padStart(2,'0')+'.png',new Uint8Array(await b.arrayBuffer()));const layout=await s.export({format:'layout'});await fs.writeFile(RUN+'/previews/slide-'+String(i+1).padStart(2,'0')+'.layout.json',await layout.text());console.log('Rendered '+(i+1));}
await fs.writeFile(RUN+'/build/presentation-inspect.ndjson',(await p.inspect({kind:'slide,textbox,shape,image,table,notes',maxChars:1000000})).ndjson);
console.log(JSON.stringify({stage:'rendered',slides:p.slides.items.length}));
