// Actual-source regression; supply the owner-private source-derived RVM/ATT
// directory (and optional independent native reference) without committing source files.
// Usage: node tests/geo42-native-receiver.test.mjs <directory> [native.rvm]
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseRvmArrayBuffer} from '../rvm/BrowserRvmHierarchyTransformParser.js';
import {parseBrowserRvmAttText,matchBrowserRvmAttAttributes} from '../rvm/BrowserRvmAttParser.js';
import {enrichBrowserRvmHierarchyWithAtt} from '../rvm/BrowserRvmAttEnricher.js';
import {collectBrowserRvmRenderInstructions} from '../rvm/BrowserRvmRenderContractAdapter.js';
const dir=process.argv[2];assert.ok(dir,'Supply actual source-derived RVM/ATT directory');
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.uxml.rvm'));assert.ok(files.length>=5,'Expected five actual source-model native exports');
const ab=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
function primitives(b){const result=[];let o=0;while(o+24<=b.length){const tag=String.fromCharCode(...[0,4,8,12].map(i=>b.readUInt32BE(o+i))),next=b.readUInt32BE(o+16);if(tag==='PRIM')result.push(o);if(tag==='END:')break;assert.ok(next>=o+24&&next<=b.length);o=next;}return result;}
const read=async(b,name,att='')=>{const parsed=await parseRvmArrayBuffer(ab(b),{fileName:name});const enriched=enrichBrowserRvmHierarchyWithAtt(parsed.hierarchy,att);return {parsed,enriched,instructions:collectBrowserRvmRenderInstructions(enriched.hierarchy).instructions};};
let total=0;
for(const f of files){
 const data=fs.readFileSync(path.join(dir,f)),att=fs.readFileSync(path.join(dir,f.replace(/\.rvm$/,'.att')),'utf8'),native=primitives(data),parsedAtt=parseBrowserRvmAttText(att),r=await read(data,f,att);
 assert.equal(r.parsed.diagnostics.rvmFacetGroupDecodedCount,native.length);assert.equal(r.instructions.length,native.length);
 const sidecarOwners=new Map(parsedAtt.owners.filter(x=>x.attributes.SOURCE_UID).map(x=>[x.name,x.attributes]));assert.equal(sidecarOwners.size,native.length);
 for(const i of r.instructions){const attrs=i.attributes,expected=sidecarOwners.get(attrs.RVM_OWNER_NAME);assert.ok(expected,'Exact native counted owner name required');assert.equal(attrs.ATT_SOURCE_UID,expected.SOURCE_UID);assert.equal(attrs.ATT_BODY_ID,expected.BODY_ID);}
 // Corrupt one actual facet count and one vertex float; do not turn either into decoded geometry.
 const off=native[0],badCount=Buffer.from(data),badFloat=Buffer.from(data);
 badCount.writeUInt32BE(0xffffffff,off+104);badFloat.writeUInt32BE(0x7fc00000,off+116);
 for(const corrupt of [badCount,badFloat]){const bad=await read(corrupt,f,att);assert.equal(bad.parsed.diagnostics.rvmFacetGroupDecodedCount,native.length-1);}
 // Wrong generated identity must never fuzzily inherit another source's ATT.
 const wrong='G_'+'0'.repeat(32);assert.equal(matchBrowserRvmAttAttributes(parsedAtt,wrong).ATT_SOURCE_UID,undefined);
 total+=native.length;
}
assert.ok(total>=55);if(process.argv[3]){const data=fs.readFileSync(process.argv[3]),native=primitives(data),r=await read(data,'independent-native.rvm');assert.equal(r.instructions.length,native.length);assert.equal(r.parsed.diagnostics.rvmFacetGroupDecodeSkippedCount,0);console.log('Independent native primitive readback',native.length,r.parsed.diagnostics.rvmFacetGroupDecodedCount);}
console.log('Actual source-derived facets, raw corrupted facet controls, exact owner attributes:',total);
