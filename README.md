# Miletos bouleuterion

Open **index.html** in a current browser. The delivered folder works directly from disk, without a server or internet connection. For a local HTTP preview, run `python3 -m http.server 8000` in this folder and open http://localhost:8000/.

A prebuilt model is available as **assets/Miletos_bouleuterion.glb**, with evidence metadata, material maps and three engraved fasciae. It shows the conjectural timber framing and the recorded courtyard foundation.

The browser generates the model from architectural parameters using the bundled Three.js r169 engine. The complete primary edition is available as a PDF.

## Explore

Drag to orbit, scroll or pinch to zoom, right-drag / two-finger drag to pan. Select a part for its description, source and evidence grade. The Elements tab provides the same catalogue without needing to hit small geometry.

- **Cutaway, Exterior and Plan** give the three main architectural views. Plan can also show Knackfuss’s restored plan at building scale.
- **Context** opens the registered Miletus Excavation Building Catalogue. The Layers tab offers von Gerkan’s historical plan for comparison.
- **Elements** links the model to the excavation photographs and drawings. Hover over a photographed part for a preview. Open its catalogue entry for the larger images and source references.
- **Inscriptions** covers Fredrich’s nos. 1–30, including inscriptions on the building and finds from the vicinity. The full-screen reader pairs the published Greek with English translations. Records link to photographs, drawings and online editions where available. Engraved dedications have their own visibility switch. Dashed markers identify approximate locations.
- **Lighting** selects a month and local solar time or a low-angle study light. Local solar noon is 12:00.
- **Walk** lets you move with WASD or the touch controls, and look by dragging or using the arrow keys. The route through the propylon leads into the court, along either stoa and through the hall doors. Escape returns to orbit.
- **Measure** lets you click or tap two visible points. It reports the straight-line distance, plan distance and height difference in metres. The view’s scale bar refers to the plane through its centre.
- **Layers** controls the historical combination, architectural parts, optional court-monument elevation, source plans and section height.
- **Share view** records the camera, lighting and layers in the URL. **Save image** downloads the 3D canvas.
- **Download complete model** exports a textured GLB. It carries the evidence metadata and uses the standard glTF instancing extension for repeated members. The reconstruction layers and engraved lettering follow the export controls described in Layers.

The textual catalogue, source plans and downloads remain accessible if WebGL cannot start. The view supports keyboard orbit, +/− zoom, H for reset, R for roofs and E for evidence colours.

## Publish with GitHub Pages

This folder is the deployable site. Upload its **contents**, preserving the relative asset paths, to a repository branch. Enable GitHub Pages for that branch and its root directory. See the [official Pages instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). `.nojekyll` is included. It also works under a repository subpath; no domain-root paths are used.

Alternatively, the parent project has a Pages Actions workflow that uploads its `site/` folder. Enable Pages with GitHub Actions after pushing the parent project. 

Use this directory as the publishable release. The dataset and material credits are in CREDITS.md.

## Review and reuse

Start in Method & paradata. `data/model.json` contains the element catalogue and numerical provenance; CSV versions are adjacent. `geometry.js` is readable procedural source. `app.js` contains the interface; `app.bundle.js` is the ready-to-run bundle. Vendor files and font licences are retained.

See `CREDITS.md`, `LICENSE-CODE.txt` and `LICENSE-MODEL.txt` for attribution and asset-specific rights. The bibliography, evidence grades and parameter records accompany the reconstruction.

The element catalogue distinguishes recorded remains from restitution. The courtyard entry discusses Emme’s 2021 revision and presents the recorded foundation alongside an optional partial elevation.
