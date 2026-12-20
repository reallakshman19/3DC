# GEO-42 — native RVM receiving interoperability corrective workreport
PR: PENDING; branch: codex/geo42-native-rvm-receiver; baseline: a43765008863fa93cccb7186bfea3af24bde562f.
Owner explicitly authorized separate draft PR during GEO-41–45; never merge or deploy without separate approval.
## Design and root causes
The actual five source-derived binary RVMs and standalone Huldra raw native file reproduced the facet decode failure (undefined contour cap, arbitrary 400 polygons), generic CNTB names rejected by catalogue-word heuristics, and CADC nested NEW/END / := ATT syntax not recognized.
Use native bounded counts and typed counted CNTB names; preserve native float32 data; match generated review IDs exactly; no change to converter defaults or native geometry source. Retain distinct render quality, unsupported contour/primitive warnings, and diagnose independently.
## Evidence plan
Actual original-model RVM/ATT worker readback on desktop/mobile; independent original Huldra native reader; verify actual rendered facet objects and exact owner tags; byte mutations for malformed facet counts/nonfinite data, wrong owner, malformed pointers, nested scope, absent sidecar, generic names and large groups. Private source files are not checked into this public repo.
