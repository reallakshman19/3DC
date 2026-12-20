// Native AVEVA local geometry, then the exact decoded column-major 3x4 matrix.
// Geometry is created from records, never from a guessed catalogue or AABB.
import * as THREE from 'three';
const finite=xs=>xs.every(Number.isFinite),positive=xs=>finite(xs)&&xs.every(x=>x>0);
const names={1:'PYRAMID',2:'BOX',3:'RECTANGULAR_TORUS',8:'CYLINDER',10:'LINE'};
function decode(i){try{const a=i.attributes||{},p=JSON.parse(a.RVM_NATIVE_PRIMITIVE_PARAMS||'null'),m=JSON.parse(a.RVM_TRANSFORM_3X4||'null'),code=Number(a.RVM_PRIMITIVE_CODE);return p?.decoded&&Array.isArray(m)&&m.length===12&&finite(m)?{p,m,code}:null;}catch{return null;}}
export function nativeAnalyticKind(i){
 const n=decode(i);if(!n||!names[n.code])return null;
 return 'RVM_NATIVE_'+names[n.code];
}
function matrix(m){return new THREE.Matrix4().set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1);}
function meshFrom(pts,faces){
 const pos=[],idx=[];
 for(const f of faces)for(let j=1;j<f.length-1;j++){
  const [a,b,c]=[pts[f[0]],pts[f[j]],pts[f[j+1]]],u=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)),v=new THREE.Vector3().fromArray(c).sub(new THREE.Vector3().fromArray(a));
  if(u.cross(v).lengthSq()===0)continue;
  for(const q of [a,b,c]){idx.push(pos.length/3);pos.push(...q);}
 }
 if(!idx.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function pyramid(p){
 if(!finite([p.bottomX,p.bottomY,p.topX,p.topY,p.offsetX,p.offsetY,p.height])||p.height<=0||[p.bottomX,p.bottomY,p.topX,p.topY].some(x=>x<0))return null;
 const a=(x,y,z,dx,dy)=>[[-x/2+dx,-y/2+dy,z],[x/2+dx,-y/2+dy,z],[x/2+dx,y/2+dy,z],[-x/2+dx,y/2+dy,z]];
 const pts=[...a(p.bottomX,p.bottomY,-p.height/2,-p.offsetX/2,-p.offsetY/2),...a(p.topX,p.topY,p.height/2,p.offsetX/2,p.offsetY/2)];
 return meshFrom(pts,[[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]);
}
function rectangularTorus(p,n){
 if(!positive([p.outerRadius,p.height,Math.abs(p.angle)])||!Number.isFinite(p.innerRadius)||p.innerRadius<0||p.innerRadius>=p.outerRadius||Math.abs(p.angle)>2*Math.PI+1e-5)return null;
 const full=Math.abs(Math.abs(p.angle)-2*Math.PI)<1e-5,count=full?n:n+1,pts=[],faces=[];
 for(let i=0;i<count;i++){
  const a=p.angle*i/n,c=Math.cos(a),s=Math.sin(a),h=p.height/2;
  for(const [r,z] of [[p.outerRadius,-h],[p.outerRadius,h],[p.innerRadius,h],[p.innerRadius,-h]])pts.push([r*c,r*s,z]);
 }
 for(let i=0;i<n;i++){const j=(i+1)%count;for(let k=0;k<4;k++){const h=(k+1)%4;faces.push([4*i+k,4*j+k,4*j+h,4*i+h]);}}
 if(!full){faces.push([0,1,2,3],[4*n+3,4*n+2,4*n+1,4*n]);}
 if(p.angle<0)faces.forEach(f=>f.reverse());
 return meshFrom(pts,faces);
}
export function buildNativeAnalyticObject(i,material,options={}){
 const n=decode(i);if(!n||!names[n.code])return null;
 const {p,m,code}=n,M=matrix(m),maxScale=Math.max(...[0,3,6].map(k=>Math.hypot(...m.slice(k,k+3)))),radial=Number.isInteger(options.nativeCurveSegments)&&options.nativeCurveSegments>=8&&options.nativeCurveSegments<=256?options.nativeCurveSegments:64;
 let g=null,object=null,approx=null;
 if(code===10){
  if(!finite([p.a,p.b]))return null;
  g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.a,0,0),new THREE.Vector3(p.b,0,0)]);
  object=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:material?.color??0x657083}));
 }else{
  if(code===1)g=pyramid(p);
  if(code===2&&positive([p.lengthX,p.lengthY,p.lengthZ]))g=new THREE.BoxGeometry(p.lengthX,p.lengthY,p.lengthZ);
  if(code===3){const segments=Math.max(2,Math.ceil(radial*Math.abs(p.angle)/(2*Math.PI)));g=rectangularTorus(p,segments);approx={segments,worldChordErrorBound:p.outerRadius*(1-Math.cos(Math.abs(p.angle)/(2*segments)))*maxScale};}
  if(code===8&&positive([p.radius,p.height])){g=new THREE.CylinderGeometry(p.radius,p.radius,p.height,radial);g.rotateX(Math.PI/2);approx={segments:radial,worldChordErrorBound:p.radius*(1-Math.cos(Math.PI/radial))*maxScale};}
  if(!g)return null;
  g.computeBoundingBox();g.computeBoundingSphere();
  const mat=material?.clone?material.clone():new THREE.MeshStandardMaterial({color:0x657083});mat.side=THREE.DoubleSide;object=new THREE.Mesh(g,mat);
 }
 object.name='RVM_NATIVE_'+names[code];
 // Keep local Float32 vertex data and a double-precision object transform;
 // baking translated world coordinates into float32 erases thin features.
 object.matrix.copy(M);object.matrixAutoUpdate=false;object.matrixWorldNeedsUpdate=true;
 object.userData={browserRvmNativeAnalyticPrimary:true,browserRvmNativePrimitiveCode:code,effectiveRenderPrimitive:object.name,renderQuality:approx?'native-parametric-tessellated':code===10?'native-line-exact':'native-parametric-planar',nativeCurveApproximation:approx,nativeCoordinateTransform:'decoded-column-major-3x4'};
 return object;
}
