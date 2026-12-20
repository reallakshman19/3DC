// Actual Huldra native reference: node tests/geo48-native-analytic.test.mjs /path/to/native.rvm
import fs from 'node:fs';import * as THREE from 'three';
import {parseRvmArrayBuffer} from '../rvm/BrowserRvmHierarchyTransformParser.js';
import {collectBrowserRvmRenderInstructions} from '../rvm/BrowserRvmRenderContractAdapter.js';
import {buildBrowserRvmRenderSceneFromInstructions} from '../rvm/BrowserRvmRenderSceneBuilder.js';
import {buildNativeAnalyticObject} from '../rvm/BrowserRvmNativeAnalyticPrimary.js';
const b=fs.readFileSync(process.argv[2]),parsed=await parseRvmArrayBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),{fileName:'native.rvm'}),ins=collectBrowserRvmRenderInstructions(parsed.hierarchy).instructions;
const r=buildBrowserRvmRenderSceneFromInstructions(ins),mat=new THREE.MeshStandardMaterial();
let lineCount=0,endpointMax=0,wrong=[],total=0,curveMax=0,byType={},volumes=[];
for(const i of ins){
 const a=i.attributes,k=Number(a.RVM_PRIMITIVE_CODE);if(![1,2,3,8,10].includes(k))continue;
 const p=JSON.parse(a.RVM_NATIVE_PRIMITIVE_PARAMS),m=JSON.parse(a.RVM_TRANSFORM_3X4),o=buildNativeAnalyticObject(i,mat);if(!o){wrong.push({k,p});continue;}total++;byType[k]=(byType[k]||0)+1;
 if(k===10){if(!o.isLineSegments)wrong.push({k,p,reason:'not line'});lineCount++;const actual=o.geometry.attributes.position;for(const [n,x] of [[0,p.a],[1,p.b]]){const v=new THREE.Vector3().fromBufferAttribute(actual,n).applyMatrix4(o.matrix).toArray();for(let j=0;j<3;j++)endpointMax=Math.max(endpointMax,Math.abs(v[j]-(m[j]*x+m[9+j])));}}
 if(k!==10){
 const q=o.geometry.attributes.position,idx=o.geometry.index?.array||Array.from({length:q.count},(_,j)=>j),origin=new THREE.Vector3().fromBufferAttribute(q,0).applyMatrix4(o.matrix),pt=j=>new THREE.Vector3().fromBufferAttribute(q,j).applyMatrix4(o.matrix).sub(origin).toArray();let vol=0;
 for(let j=0;j<idx.length;j+=3){const [u,v,w]=[pt(idx[j]),pt(idx[j+1]),pt(idx[j+2])];vol+=(u[0]*(v[1]*w[2]-v[2]*w[1])+u[1]*(v[2]*w[0]-v[0]*w[2])+u[2]*(v[0]*w[1]-v[1]*w[0]))/6;}
 const det=Math.abs(m[0]*(m[4]*m[8]-m[5]*m[7])-m[3]*(m[1]*m[8]-m[2]*m[7])+m[6]*(m[1]*m[5]-m[2]*m[4]));
 const ex=det*(k===1?p.height*(p.bottomX*p.bottomY+(p.bottomX*(p.topY-p.bottomY)+p.bottomY*(p.topX-p.bottomX))/2+(p.topX-p.bottomX)*(p.topY-p.bottomY)/3):k===2?p.lengthX*p.lengthY*p.lengthZ:k===3?(p.outerRadius**2-p.innerRadius**2)*Math.abs(p.angle)*p.height/2:Math.PI*p.radius**2*p.height);
 volumes.push({code:k,expected:ex,actual:Math.abs(vol),relative:Math.abs(Math.abs(vol)-ex)/ex});
 }
 curveMax=Math.max(curveMax,o.userData.nativeCurveApproximation?.worldChordErrorBound||0);
}
const d={total,lineCount,endpointMax,curveMax,byType,wrong,volumes,diagnostics:r.diagnostics,bounds:r.bounds};if(total!==2423||lineCount!==129||wrong.length||endpointMax>1e-8||r.diagnostics.nativeFacetGroupHoleRenderedCount!==18||volumes.some(x=>x.relative>0.002))throw Error('Actual native analytic or facet mismatch');console.log(JSON.stringify({total,lineCount,endpointMax,curveMax,byType,wrong:wrong.slice(0,3),wrongCount:wrong.length,maxVolumeError:Object.fromEntries([1,2,3,8].map(k=>[k,Math.max(...volumes.filter(v=>v.code===k).map(v=>v.relative))])),bounds:r.bounds,quality:r.diagnostics.renderQualityCounts},null,2));
