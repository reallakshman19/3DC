// General native RVM polygon triangulation: retain explicit outer/inner loops,
// validate planarity/topology, and triangulate in the actual local plane.
// No triangle fan that could fill a concavity or a hole.
import * as THREE from 'three';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=v=>Math.hypot(...v);
const area2=l=>l.reduce((s,p,i)=>{const q=l[(i+1)%l.length];return s+p[0]*q[1]-q[0]*p[1];},0);
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const on=(a,b,p)=>orient(a,b,p)===0&&[0,1].every(k=>p[k]>=Math.min(a[k],b[k])&&p[k]<=Math.max(a[k],b[k]));
const intersects=(a,b,c,d)=>on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)||(Math.sign(orient(a,b,c))*Math.sign(orient(a,b,d))<0&&Math.sign(orient(c,d,a))*Math.sign(orient(c,d,b))<0);
function inside(p,l){let ok=false;for(let i=0,j=l.length-1;i<l.length;j=i++){const a=l[i],b=l[j];if(on(a,b,p))return false;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])ok=!ok;}return ok;}
function invalid(reason){return {valid:false,reason};}
export function triangulateNativeFacetPolygon(polygon){
 const contours=polygon?.contours;
 if(!Array.isArray(contours)||!contours.length)return invalid('missing-contours');
 const loops=[],normals=[];
 for(const c of contours){
  if(!Array.isArray(c.vertices)||c.vertices.length<9||c.vertices.length%3||!c.vertices.every(Number.isFinite))return invalid('invalid-vertex-record');
  const p=[];for(let i=0;i<c.vertices.length;i+=3)p.push(c.vertices.slice(i,i+3));
  let n=Array.isArray(c.normals)&&c.normals.length===c.vertices.length&&c.normals.every(Number.isFinite)?p.map((_,i)=>c.normals.slice(i*3,i*3+3)):null;
  // Remove only exact duplicate closing or consecutive vertices, not measured
  // distinct positions; otherwise the triangulation indices cannot be unique.
  const same=(a,b)=>a.every((v,i)=>v===b[i]),clean=[],nn=[];
  for(let i=0;i<p.length;i++){if(clean.length&&same(p[i],clean.at(-1)))continue;clean.push(p[i]);if(n)nn.push(n[i]);}
  if(clean.length>1&&same(clean[0],clean.at(-1))){clean.pop();nn.pop();}
  if(clean.length<3)return invalid('degenerate-contour');loops.push(clean);normals.push(n?nn:null);
 }
 const origin=loops[0][0],pointSets=loops.map(l=>l.map(v=>sub(v,origin))),outer=pointSets[0];
 // Newell vector from original winding; stable after translating to first vertex.
 const N=outer.reduce((a,p,i)=>{const c=cross(p,outer[(i+1)%outer.length]);return a.map((v,k)=>v+c[k]);},[0,0,0]),L=norm(N);
 if(!(L>0))return invalid('zero-area-outer-contour');
 const unit=N.map(v=>v/L),all=pointSets.flat(),extent=all.reduce((m,v)=>Math.max(m,norm(v)),0),maxCoordinate=loops.reduce((m,l)=>l.reduce((n,v)=>Math.max(n,...v.map(Math.abs)),m),extent);
 // Source positions are IEEE float32. Limit numerical noise to eight ULP-scale
 // terms, not a fabricated engineering flatness tolerance.
 const planarityLimit=Math.max(1e-12,8*2**-23*maxCoordinate),deviation=all.reduce((m,v)=>Math.max(m,Math.abs(dot(v,unit))),0);
 if(deviation>planarityLimit)return invalid('nonplanar-contour');
 const ax=[0,1,2].reduce((a,b)=>Math.abs(unit[b])>Math.abs(unit[a])?b:a,0),axes=[0,1,2].filter(k=>k!==ax);
 const projected=pointSets.map(l=>l.map(p=>axes.map(k=>p[k]))),signed=projected.map(area2);
 if(signed.some(a=>a===0||!Number.isFinite(a)))return invalid('zero-area-projected-contour');
 for(let k=0;k<projected.length;k++){
  const a=projected[k];
  for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(j!==i+1&&!(i===0&&j===a.length-1)&&intersects(a[i],a[(i+1)%a.length],a[j],a[(j+1)%a.length]))return invalid('self-intersecting-contour');
  if(k&&!inside(a[0],projected[0]))return invalid('hole-outside-contour');
  for(let j=0;j<k;j++){const b=projected[j];if(j&&(inside(a[0],b)||inside(b[0],a)))return invalid('nested-or-overlapping-hole');for(let u=0;u<a.length;u++)for(let v=0;v<b.length;v++)if(intersects(a[u],a[(u+1)%a.length],b[v],b[(v+1)%b.length]))return invalid('intersecting-contours');}
 }
 const expected=Math.abs(signed[0])-signed.slice(1).reduce((s,a)=>s+Math.abs(a),0);if(!(expected>0))return invalid('nonpositive-material-area');
 const v2=projected.map(l=>l.map(v=>new THREE.Vector2(...v))),triangles=THREE.ShapeUtils.triangulateShape(v2[0],v2.slice(1)),pts=loops.flat(),flat=projected.flat(),indices=[];
 let sum=0;
 for(const tri of triangles){let [a,b,c]=tri;const A=orient(flat[a],flat[b],flat[c]);if(A===0)continue;sum+=Math.abs(A);if(dot(cross(sub(pts[b],pts[a]),sub(pts[c],pts[a])),unit)<0)[b,c]=[c,b];indices.push(a,b,c);}
 if(!indices.length||Math.abs(sum-expected)>1e-8*Math.max(1e-16,expected))return invalid('triangulated-area-mismatch');
 // Normals from native source are retained when usable, never invented
 // positions. Missing/zero source normals use the actual contour plane.
 const ns=loops.flatMap((l,i)=>l.map((_,j)=>{const n=normals[i]?.[j];return n&&norm(n)>1e-12?n.map(v=>v/norm(n)):unit;}));
 return {valid:true,positions:pts.flat(),normals:ns.flat(),indices,holes:loops.length-1,projectedArea:expected/2,triangleArea:sum/2,planarityDeviation:deviation,planarityLimit};
}
