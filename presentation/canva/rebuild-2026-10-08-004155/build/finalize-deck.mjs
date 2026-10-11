import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const run='C:/Users/Papa/Desktop/Knowledgebase/Projects/ResQCity/presentation/canva/rebuild-2026-10-08-004155';
const skill='C:/Users/Papa/.codex/plugins/cache/openai-primary-runtime/presentations/26.915.20218/skills/presentations';
const {finalizePresentation}=await import(pathToFileURL(skill+'/container_tools/artifact_tool_utils.mjs'));
await fs.mkdir(run+'/import-source',{recursive:true});
await fs.mkdir(run+'/validation',{recursive:true});
const result=await finalizePresentation({
 workspaceDir:run,
 candidatePath:run+'/source/ResQCity_Canva_Source_v3.pptx',
 finalPath:run+'/import-source/ResQCity_Canva_Import_Polished.pptx',
 pythonExecutable:'C:/Users/Papa/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe',
 integrityValidatorPath:skill+'/container_tools/inspect_presentation_package_integrity.py',
 layoutValidatorPath:skill+'/container_tools/inspect_presentation_layout_geometry.py',
 layoutArgs:['--expected-slide-size-emu','12192000,6858000','--validate-bullet-geometry','--validate-heading-fit','--require-native-table-slide','19'],
 explicitTotalSlideCount:21,requiredNativeTableOwnerSlides:[19],requiredNativeChartOwnerSlides:[],
 fontPolicy:{basis:'design',families:['Arial']},verifyArtifactToolImport:true,
 receiptPath:run+'/validation/finalizer-polished-receipt.json'
});
console.log(JSON.stringify(result));
