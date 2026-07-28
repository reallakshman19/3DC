// Shared synthetic fixtures for the independent zone-package (Phases 1-7) test suites.

// A single quad, four control points, one four-vertex polygon: a valid, minimal
// selected geometry that exercises the full buffer pipeline without needing a
// real parsed FBX source.
export function quadGeometry(geometryId, occurrenceId, sourceObjectId, offsetX = 0) {
  return {
    geometryId, occurrenceId, sourceObjectId,
    controlPointsMm: [
      0 + offsetX, 0, 0,
      10 + offsetX, 0, 0,
      10 + offsetX, 10, 0,
      0 + offsetX, 10, 0,
    ],
    polygonOffsets: [0, 4],
    polygonVertexIndices: [0, 1, 2, 3],
  };
}

// A closed tetrahedron: four triangular faces, every edge shared by exactly
// two polygons, one connected shell, zero boundary edges.
export function tetrahedronGeometry(geometryId, occurrenceId, sourceObjectId) {
  return {
    geometryId, occurrenceId, sourceObjectId,
    controlPointsMm: [0, 0, 0, 10, 0, 0, 5, 10, 0, 5, 5, 10],
    polygonOffsets: [0, 3, 6, 9, 12],
    polygonVertexIndices: [0, 1, 2, 0, 1, 3, 1, 2, 3, 2, 0, 3],
  };
}

// Two disjoint triangles: a valid multi-shell case (two connected components,
// each individually closed-boundary-free is not possible for a single
// triangle, so each shell instead contributes one open boundary loop).
export function twoTrianglesGeometry(geometryId, occurrenceId, sourceObjectId) {
  return {
    geometryId, occurrenceId, sourceObjectId,
    controlPointsMm: [0, 0, 0, 10, 0, 0, 5, 10, 0, 100, 0, 0, 110, 0, 0, 105, 10, 0],
    polygonOffsets: [0, 3, 6],
    polygonVertexIndices: [0, 1, 2, 3, 4, 5],
  };
}

export function sourceIdentityFixture() {
  return { sha256: 'a'.repeat(64), byteLength: 1024, fbxVersion: 7500 };
}

export const COMPLETE_SOURCE_GRAPH_SHA256 = 'b'.repeat(64);
