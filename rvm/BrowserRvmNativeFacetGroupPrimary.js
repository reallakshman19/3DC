import * as THREE from 'three';
import {triangulateNativeFacetPolygon} from './BrowserRvmFacetContourTriangulation.js';

export const BROWSER_RVM_NATIVE_FACET_GROUP_PRIMARY_SCHEMA = 'browser-rvm-native-facetgroup-primary/v4-verified-contours';

const FACET_GROUP_RENDER_QUALITY = 'native-facetgroup-primary';
export function hasDecodedNativeFacetGroup(instruction = {}) {
  const native = nativeFacetGroupSpecForInstruction(instruction);
  return Boolean(native?.params && native?.matrix3x4);
}

export function buildNativeFacetGroupObject(instruction = {}, material = null, context = null) {
  const native = nativeFacetGroupSpecForInstruction(instruction);
  if (!native) return null;

  // Valid decoded native contours own actual material geometry regardless of
  // civil/catalogue names. Rejected polygons remain explicit diagnostics, never
  // filled with a triangle fan or silently replaced by a bounding box.
  const {geometry,stats,outlines}=facetGroupGeometry(native.params);
  native.stats=stats;
  if(!geometry){
    const group=new THREE.Group();group.name='RVM_NATIVE_FACET_GROUP_REJECTED_CONTOURS';
    if(outlines.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(outlines,3));group.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xc88832})));}
    applyNativeMatrix(group,native);stampNativeFacetUserData(group,native,{policy:'rejected-native-contours',wireframeOnly:true,reason:'No polygon qualified for material triangulation',renderQuality:'native-facetgroup-rejected-contours-outline'});return group;
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  // Renderer normal matrix preserves native normals under the exact pose.
  // Keep local vertices to avoid baking large translated float32 coordinates.

  const policy={policy:stats.rejectedPolygonCount?'partial-validated-native-contours':'solid-validated-native-contours',wireframeOnly:false,ghosted:false,reason:stats.rejectedPolygonCount?'Some native polygons were rejected; only validated material is rendered':'',renderQuality:stats.rejectedPolygonCount?'native-facetgroup-partial-contours':FACET_GROUP_RENDER_QUALITY};
  if (context?.stats) context.stats.estimatedGeometryBytes += estimateGeometryBytes(geometry);

  const baseMaterial = material || new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.7, metalness: 0.08 });
  const facetMaterial = materialForNativeFacetGroup(baseMaterial);
  const mesh = new THREE.Mesh(geometry, facetMaterial);
  mesh.name = 'RVM_NATIVE_FACET_GROUP';

  if(!outlines.length){applyNativeMatrix(mesh,native);stampNativeFacetUserData(mesh,native,policy);return mesh;}
  const group=new THREE.Group();group.name='RVM_NATIVE_FACET_GROUP_PARTIAL';group.add(mesh);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(outlines,3));
  const lines=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0xc88832}));lines.name='RVM_REJECTED_CONTOUR_OUTLINES';lines.userData.pickable=false;group.add(lines);applyNativeMatrix(group,native);stampNativeFacetUserData(group,native,policy);return group;
}

function stampNativeFacetUserData(object, native, policy) {
  object.userData = {
    ...(object.userData || {}),
    schemaVersion: BROWSER_RVM_NATIVE_FACET_GROUP_PRIMARY_SCHEMA,
    browserRvmNativeFacetGroupPrimary: true,
    browserRvmNativeFacetGroupSchema: BROWSER_RVM_NATIVE_FACET_GROUP_PRIMARY_SCHEMA,
    browserRvmNativeFacetGroupPolygonCount: native.stats.polygonCount,
    browserRvmNativeFacetGroupTriangleCount: native.stats.triangleCount,
    browserRvmNativeFacetGroupContourHoleSkippedCount: native.stats.holeSkippedCount,
    browserRvmNativeFacetGroupContourHoleRenderedCount:native.stats.holeRenderedCount||0,
    browserRvmNativeFacetGroupRejectedPolygonCount:native.stats.rejectedPolygonCount||0,
    browserRvmNativeFacetGroupRejectionReasons:native.stats.rejectionReasons||{},
    browserRvmNativeFacetGroupGhosted: Boolean(policy.ghosted),
    browserRvmNativeFacetGroupWireframeOnly: Boolean(policy.wireframeOnly),
    browserRvmNativeFacetGroupRiskReason: policy.reason || '',
    browserRvmNativeFacetGroupDisplayPolicy: policy.policy,
    browserRvmRemainingPrimitiveUpgraded: true,
    effectiveRenderPrimitive: 'RVM_NATIVE_FACET_GROUP',
    renderQuality: policy.renderQuality || FACET_GROUP_RENDER_QUALITY,
    pickable: true,
  };
}

function materialForNativeFacetGroup(material) {
 const out=material?.clone?material.clone():new THREE.MeshStandardMaterial({color:0x4b5563,roughness:0.7,metalness:0.08});
 out.side=THREE.DoubleSide;return out;
}

function nativeFacetGroupSpecForInstruction(instruction = {}) {
  const attrs = instruction.attributes || {};
  const params = parseNativeParams(attrs.RVM_NATIVE_PRIMITIVE_PARAMS);
  const matrix3x4 = parseNumericArray(attrs.RVM_TRANSFORM_3X4, 12);
  if (!params || !matrix3x4) return null;
  const code = Number(params.kind || attrs.RVM_PRIMITIVE_CODE);
  if (code !== 11 || params.decoded !== true || params.facetGroup !== true) return null;
  const polygons = Array.isArray(params.polygons) ? params.polygons : [];
  if (!polygons.length) return null;
  return { params, matrix3x4, stats: {} };
}

export function facetGroupGeometry(params) {
 const positions=[],normals=[],indices=[],outlines=[],rejectionReasons={};
 const stats={polygonCount:0,triangleCount:0,holeSkippedCount:0,holeRenderedCount:0,rejectedPolygonCount:0,rejectionReasons};
 for(const polygon of params?.polygons||[]){
  stats.polygonCount++;const tri=triangulateNativeFacetPolygon(polygon);
  if(!tri.valid){stats.rejectedPolygonCount++;stats.holeSkippedCount+=Math.max(0,(polygon.contours?.length||1)-1);rejectionReasons[tri.reason]=(rejectionReasons[tri.reason]||0)+1;
   for(const c of polygon.contours||[]){const v=c.vertices;if(!Array.isArray(v)||!v.every(Number.isFinite)||v.length%3||v.length<6)continue;for(let i=0;i<v.length;i+=3){const j=(i+3)%v.length;outlines.push(...v.slice(i,i+3),...v.slice(j,j+3));}}continue;
  }
  const offset=positions.length/3;
  // Do not pass unbounded arrays as spread arguments to a single call.
  for(const v of tri.positions)positions.push(v);for(const n of tri.normals)normals.push(n);for(const i of tri.indices)indices.push(i+offset);
  stats.triangleCount+=tri.indices.length/3;stats.holeRenderedCount+=tri.holes;
 }
 if(!positions.length||!indices.length)return {geometry:null,stats,outlines};
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geometry.setIndex(indices);
 return {geometry,stats,outlines};
}

function applyNativeMatrix(object,native){object.matrix.copy(matrix4FromCppMat3x4(native.matrix3x4));object.matrixAutoUpdate=false;object.matrixWorldNeedsUpdate=true;}
function matrix4FromCppMat3x4(m) {
  return new THREE.Matrix4().set(
    m[0], m[3], m[6], m[9],
    m[1], m[4], m[7], m[10],
    m[2], m[5], m[8], m[11],
    0, 0, 0, 1
  );
}

function parseNativeParams(value) {
  if (!value) return null;
  try { return JSON.parse(String(value)); } catch (_) { return null; }
}

function parseNumericArray(value, expected) {
  let arr = null;
  try { arr = JSON.parse(String(value || '')); }
  catch (_) { arr = String(value || '').split(/[\s,]+/g).map(Number).filter(Number.isFinite); }
  if (!Array.isArray(arr) || arr.length < expected) return null;
  const out = arr.slice(0, expected).map(Number);
  return out.every(Number.isFinite) ? out : null;
}

function cachedGeometry(context, key, factory) {
  if (context?.renderOptions?.cacheGeometries !== false && context?.geometryCache) {
    if (context.geometryCache.has(key)) {
      context.stats.geometryCacheHits += 1;
      return context.geometryCache.get(key);
    }
    context.stats.geometryCacheMisses += 1;
    const geometry = factory();
    context.geometryCache.set(key, geometry);
    return geometry;
  }
  return factory();
}

function estimateGeometryBytes(geometry) {
  let total = 0;
  for (const attr of Object.values(geometry?.attributes || {})) if (attr?.array?.byteLength) total += attr.array.byteLength;
  if (geometry?.index?.array?.byteLength) total += geometry.index.array.byteLength;
  return total;
}

function finite(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
