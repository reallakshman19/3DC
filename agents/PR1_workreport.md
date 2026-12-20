# GEO-42 — native RVM receiving interoperability corrective workreport
PR: #1; branch: codex/geo42-native-rvm-receiver; baseline: a43765008863fa93cccb7186bfea3af24bde562f.
Owner explicitly authorized separate draft PR during GEO-41–45; never merge or deploy without separate approval.
## Design and root causes
The actual five source-derived binary RVMs and standalone Huldra raw native file reproduced the facet decode failure (undefined contour cap, arbitrary 400 polygons), generic CNTB names rejected by catalogue-word heuristics, and CADC nested NEW/END / := ATT syntax not recognized.
Use native bounded counts and typed counted CNTB names; preserve native float32 data; match generated review IDs exactly; no change to converter defaults or native geometry source. Retain distinct render quality, unsupported contour/primitive warnings, and diagnose independently.
## Evidence plan
Actual original-model RVM/ATT worker readback on desktop/mobile; independent original Huldra native reader; verify actual rendered facet objects and exact owner tags; byte mutations for malformed facet counts/nonfinite data, wrong owner, malformed pointers, nested scope, absent sidecar, generic names and large groups. Private source files are not checked into this public repo.
## Actual execution results
- Five original-source-derived RVM/ATT pairs: 55 total facet groups, 113,808 native triangles; desktop and mobile independently exercised the production worker and Three.js scene builder. 10/10 receiver journeys: exact owner source UID/body ID for every occurrence; native indexed mesh triangle counts equal decoded native counts, actual WebGL draw calls. WT01 two ghost-display groups still contain the full indexed triangles.
- Native Huldra original: 2,757 PRIM, 334 decoded facet groups and 3,209 polygons in each viewport; 2/2 receiver journeys. Native multi-contour/complex objects remain subject to existing wireframe/ghost/proxy policies, not certified full material rendering.
- Actual binary mutation probes: impossible polygon counts and nonfinite vertices rejected from decoded material in all five actual models; wrong generated owner never inherits another source's metadata. Independent external reader evaluated geometry separately in GEO-45. No private original models in Git.
- Additional root cause: worker compacted away valid ATT identity fields and pre-scanned stale inferred ATT keys took precedence over parsed sidecar. Preserve explicit ATT namespace and exact matched sidecar authority. Generic native counted names support owner identity independent of pipe catalogue labels.
