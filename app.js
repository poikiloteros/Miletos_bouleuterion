import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { GLTFExporter } from './vendor/GLTFExporter.js';
import { mergeVertices } from './vendor/BufferGeometryUtils.js';
import { DATA } from './data/model-data.js';
import { buildArchitecture } from './geometry.js';
import { inscriptions, inscriptionAnchors } from './data/inscriptions.js';
import { makeEngravings } from './engraving.js';
import { loadMaterials, styleMaterial } from './materials.js';
import { createLighting, months, north, timeLabel } from './light.js';
import { WalkControls, walkKeys } from './walk.js';
import { readers } from './data/readings.js';
import { squeezeArchive } from './data/context-inscriptions.js';
import { makeHamburgPlan, hamburgLabels, mapCredits } from './context.js';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const colours={II:'#2c7fb8',III:'#41b6c4',IV:'#a1dab4',V:'#ffffcc',X:'#93978f'};
const grades={II:'Recorded for this monument',III:'Derived from the remains',IV:'Published or modelled restitution',V:'Conjectural'};
const state={tab:'explore',panel:'guide',style:'material',view:'cutaway',phase:'composite',roof:false,labels:false,timber:false,restoration:false,planOverlay:false,planOpacity:.65,section:17.5,sectionOn:false,measure:false,selected:null,inscription:null,epigraphy:false,lettering:true,context:false,contextMap:'hamburg',walk:false,lightMode:'solar',month:3,hour:10,rake:115,hidden:new Set()};
const layerNames={structure:'Foundations, floors & access',walls:'Lower hall walls',seats:'Seating & stairs',upper:'Upper storey & columns',detail:'Shields, entablature & cornice',court:'Courtyard & colonnades',propylon:'Entrance architecture',roofs:'Roofs & gables',timber:'Conjectural supports & timbers',monument:'Court monument foundation','monument-restoration':'Optional monument hypothesis'};
const cameras={overview:{pos:[68,51,60],target:[2,2,0]},hall:{pos:[18,30,30],target:[-14,3,0]},propylon:{pos:[56,13,22],target:[29,4,0]},cornice:{pos:[4,15.7,19],target:[-3.7,12.2,9.2]},interior:{pos:[-3.8,5,7],target:[-18,5,-1]},plan:{pos:[0,95,.001],target:[0,0,0]},context:{pos:[3,575,-18.999],target:[3,0,-19]},capital:{pos:[39.3,8.9,1.6],target:[32.42,7.48,-1.36]}};
let renderer,scene,camera,controls,architecture,planMesh,contextMesh,hamburgMesh,groundSurface,engravings,walker,materialMaps,setLighting,anchors;
let raycaster=new THREE.Raycaster(),markerRay=new THREE.Raycaster(),animation=null,framePending=false,lastPointer=null,panorama=null;
let measurementPoints=[],measurementObjects=[],ready=false,hoverAfter=0,hoverId=null;
let markerVisibility=new WeakMap();
let toastTimer,fullMode=false,contextReturn=null,readerRecord=null,readerLayout='parallel',labelledMap=null;
const viewport=$('#webgl'), stage=$('#stage');
const records=new Map(inscriptions.map(record=>[record.id,record]));
const sourceLink=(id,locator)=>{const s=DATA.sources.find(x=>x.id===id);return s?`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.id==='K1908'?'Knackfuss 1908':s.author.split(' / ')[0])}${locator?', '+esc(locator):''}</a>`:esc(id);};
const gradeTag=g=>`<span class="grade"><i style="--swatch:${colours[g]||colours.X}"></i>${esc(g)} · ${esc(grades[g]||'Context')}</span>`;
function toast(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,4200);}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);}
function pictureButton(id,small=false){const im=DATA.images.find(x=>x.id===id);return im?`<button class="${small?'image-entry':'source-preview'}" data-image="${id}">${small?`<img src="${im.file}" alt="" loading="lazy"><span><strong>${esc(im.title)}</strong><small>${esc(im.locator||im.author)} · ${esc(im.kind||im.rights)}</small></span>`:`<img src="${im.file}" alt="${esc(im.alt)}" loading="lazy"><figcaption>${esc(im.title)} · ${esc(im.locator||im.author)}</figcaption>`}</button>`:'';}

function renderGuide(){return `<h2>The bouleuterion</h2>
  <p class="intro">The complex comprises an assembly hall, a three-sided court and a Corinthian propylon. The two building dedications date to the reign of Antiochos IV, 175–164 BCE.</p>
  <p>The reconstruction is based on the measured remains, architectural fragments and restored drawings published in <i>Milet</i> I.2 (1908). The courtyard monument belongs to a later phase.</p>
  <div class="guide-list">
    <button class="guide-step" data-story="seats">Seating and access<span>Early plan and seat profiles</span></button>
    <button class="guide-step" data-story="entrance">Propylon and court<span>Corinthian entrance and Doric stoas</span></button>
    <button class="guide-step" data-story="detail">Upper order and cornice<span>Half-columns, frieze, dentils and sima</span></button>
    <button class="guide-step" data-panel="inscriptions">Inscriptions<span>Dedications, public documents and later finds</span></button>
    <button class="guide-step" data-story="monument">Courtyard monument<span>Foundation, relief fragments and proposed elevation</span></button>
    <button class="guide-step" data-story="evidence">Evidence grades<span>Architectural catalogue</span></button>
  </div>
  ${pictureButton('pl14_perspective')}
  <p class="source-note">${sourceLink('K1908','pls. I, IV–VII, XIV')} · ${sourceLink('HAMBURG','site description')}</p>`;}
function renderElements(){return `<h2>Architecture &amp; evidence</h2><p class="small">Select a part in the model or browse the catalogue. A grade describes the displayed reconstruction; individual facets may have stronger evidence.</p><label class="small" for="element-search">Find an architectural part</label><input class="search" id="element-search" type="search" placeholder="e.g. cornice, seats, propylon"><div class="element-list">${DATA.elements.map(el=>`<button data-select="${el.id}" data-search="${esc([el.id,el.title,el.description,el.locator].join(' ').toLowerCase())}"><span class="element-grade">${el.grade}</span><span>${esc(el.title)}</span><small>${esc(el.locator)}</small></button>`).join('')}</div><p id="no-elements" class="small" hidden>No matching parts. Try a broader term.</p>`;}
function renderSelected(){
  const e=DATA.elements.find(x=>x.id===state.selected);
  if(!e)return renderGuide();
  const pictures=e.images?.length?e.images:['fig53_complex'];
  const texts=inscriptions.filter(record=>record.element===e.id);
  return `<button class="back-button" data-panel="elements">All architectural parts</button><h2>${esc(e.title)}</h2>${gradeTag(e.grade)}
    <p class="intro">${esc(e.description)}</p><h3>Evidence and restoration</h3><p>${esc(e.limits)}</p><p class="small">${esc(e.facets)}</p>
    <div class="element-actions"><button id="focus-element">Focus part</button><button id="hide-element">${state.hidden.has(e.id)?'Show this part':'Hide this part'}</button></div>
    <p class="source-note">${sourceLink(e.source,e.locator)}</p>
    ${texts.length?`<h3>Inscriptions</h3>${texts.map(record=>`<button class="link-row" data-inscription="${record.id}">${esc(record.title)}</button>`).join('')}`:''}
    <h3>Source images</h3>${pictures.map(id=>pictureButton(id,true)).join('')}`;
}
function renderInscriptions(){
  const record=records.get(state.inscription);
  if(!record){
    const list=items=>items.map(r=>`<button data-inscription="${r.id}" data-search="${esc([r.number,r.title,r.locus,r.type,r.notes].join(' ').toLowerCase())}"><span class="element-grade">${r.number}</span><span>${esc(r.title)}</span><small>${esc(r.locus)}</small></button>`).join('');
    return `<h2>Inscriptions</h2><p class="intro">Carl Fredrich, <i>Milet</i> I.2, nos. 1–30. Each record contains the published text, an English translation and links to the relevant source material.</p>
      <label class="layer-row"><input type="checkbox" id="epigraphy" ${state.epigraphy?'checked':''}><span>Show inscription markers</span></label>
      <label class="layer-row"><input type="checkbox" id="lettering" ${state.lettering?'checked':''}><span>Show engraved dedications</span></label>
      <label class="small" for="inscription-search">Find an inscription</label>
      <input class="search" id="inscription-search" type="search" placeholder="Name, findspot or edition number">
      <section data-inscription-group><h3>Texts on the building</h3><p class="small">Solid markers identify the two restored dedications. Dashed markers indicate approximate locations.</p>
      <div class="element-list inscription-list">${list(inscriptions.filter(r=>r.element))}</div></section>
      <section data-inscription-group><h3>Reattribution to the theatre</h3>
      <div class="element-list inscription-list">${list(inscriptions.filter(r=>!r.element&&r.phase!=='context'))}</div></section>
      <section data-inscription-group><h3>Finds from the complex and its vicinity</h3>
      <div class="element-list inscription-list">${list(inscriptions.filter(r=>r.phase==='context'))}</div></section>
      <p id="no-inscriptions" class="small" role="status" hidden>No matching inscriptions.</p>`;
  }
  return `<button class="back-button" data-panel="inscriptions">All inscriptions</button><h2>${esc(record.title)}</h2>
    <span class="text-type"><i>Milet</i> I.2, ${record.number} · ${esc(record.type)}</span>
    <p class="intro">${esc(record.locus)}</p><p class="small">${esc(record.date)}${record.approximate?' · Approximate location':''}</p>
    ${record.element?`<div class="element-actions"><button id="locate-inscription">Locate in model</button><button data-select="${record.element}">Architectural part</button></div>`:''}
    <button id="read-inscription">Open full text and translation</button>
    <h3>Greek</h3><p class="small">${esc(record.reading)}</p><p class="greek-reading" lang="grc">${esc(record.greek)}</p>
    <h3>English</h3><p>${esc(record.translation)}</p><h3>Support and provenance</h3><p>${esc(record.notes)}</p>
    <h3>Edition and databases</h3><ul class="record-links"><li><a href="assets/Knackfuss_1908.pdf#page=${record.pdf}" target="_blank" rel="noopener">Fredrich, ${esc(record.locator)}</a></li>
    ${record.links.map(([name,url])=>`<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a></li>`).join('')}
    ${Number(record.number)>=3?`<li><a href="${squeezeArchive}#:~:text=${encodeURIComponent('Milet I 2, '+record.number)}" target="_blank" rel="noopener">Inscriptiones Graecae squeeze archive · Milet I.2, ${record.number}</a></li>`:''}</ul>
    ${record.images.length?`<h3>Source images</h3>${record.images.map(id=>pictureButton(id,true)).join('')}`:''}`;
}
function renderLayers(){return `<h2>Layers &amp; tools</h2><label for="phase">Historical combination</label><select class="phase-select" id="phase"><option value="composite" ${state.phase==='composite'?'selected':''}>Hall, court & monument foundation</option><option value="hellenistic" ${state.phase==='hellenistic'?'selected':''}>Hellenistic hall & court</option></select><p class="small">The composite view combines the Hellenistic building with the later court foundation.</p>
  ${Object.entries(layerNames).map(([id,title])=>{const on=id==='roofs'?state.roof:id==='timber'?state.timber:id==='monument-restoration'?state.restoration:!state.hidden.has('layer:'+id);return `<label class="layer-row"><input type="checkbox" data-layer="${id}" ${on?'checked':''}><span>${title}${id==='monument-restoration'?'<small>V · conjectural; off by default</small>':id==='timber'?'<small>Rear supports and timber framing: V</small>':''}</span></label>`;}).join('')}
  <h3>Archaeological context</h3><label class="layer-row"><input type="checkbox" id="context-layer" ${state.context?'checked':''}><span>Urban context</span></label>
  <label for="context-map">Context map</label>
  <select class="context-select" id="context-map">
    <option value="hamburg" ${state.contextMap==='hamburg'?'selected':''}>Miletus Excavation · Building Catalogue</option>
    <option value="historical" ${state.contextMap==='historical'?'selected':''}>Von Gerkan · 1924</option>
  </select>
  <p class="context-credit">${mapCreditText()}</p>
  <h3>Compare with the plan</h3><label class="layer-row"><input type="checkbox" id="plan-overlay" ${state.planOverlay?'checked':''}><span>Knackfuss’s restored plan<small>Rectified to the outer walls of the complex</small></span></label>
  <label class="range-label small">Plan opacity <input id="plan-opacity" type="range" min="0.1" max="1" step="0.05" value="${state.planOpacity}"></label>
  <h3>Inspect the geometry</h3><label class="layer-row"><input type="checkbox" id="labels" ${state.labels?'checked':''}><span>Building labels</span></label><label class="layer-row"><input type="checkbox" id="section-on" ${state.sectionOn?'checked':''}><span>Horizontal section<small>Clips the reconstruction at the selected height</small></span></label><label class="range-label small">Cut height <output id="section-value">${state.section.toFixed(1)} m</output><input id="section" type="range" min="0.5" max="17.5" step="0.1" value="${state.section}"></label>
  <div class="tool-group"><button id="measure-toggle" aria-pressed="${state.measure}">${state.measure?'Stop measuring':'Measure two points'}</button><button id="clear-measure">Clear measure</button></div><p class="small">Select any two model points. The measurement gives a straight-line distance, a plan distance and the height difference in metres.</p><h3>Export</h3><button id="export-glb">Download complete model (.glb)</button><p class="small">Includes roofs and upper walls, with source metadata. Conjectural timber framing is included with grade V metadata. The optional monument hypothesis follows your selection. The export uses the current lettering and courtyard-elevation settings.</p>`;}
function mapCreditText(map=state.contextMap){
  if(map==='historical')return 'Armin von Gerkan, 1924. Wellcome Collection M0009549. <a href="https://wellcomecollection.org/works/pyyr7fmz">Public Domain Mark</a>.';
  return `Lisa Steinmann and Paula Cardona Villamil, Miletus Excavation. <a href="${esc(mapCredits.source)}">Map of Miletus</a> · <a href="${esc(mapCredits.licenceUrl)}">${esc(mapCredits.licence)}</a>.`;
}
function renderSources(){return `<h2>Sources</h2>
  <h3>Primary publication</h3><p>H. Knackfuss, with C. Fredrich, T. Wiegand and H. Winnefeld, <i>Das Rathaus von Milet</i>, <i>Milet</i> I.2 (Berlin 1908).</p>
  <a class="download-btn" href="assets/Knackfuss_1908.pdf" download>Download the edition</a><p class="small">Internet Archive scan of the 1967 facsimile, including text and plates.</p>
  <h3>Maps and catalogues</h3>
  <p>${mapCreditText('hamburg')} Building footprints in UTM zone 35N are registered to the rectified frame of the model.</p>
  <p>${mapCreditText('historical')}</p>
  <p><a href="https://www.miletgrabung.uni-hamburg.de/en/material/karten.html">Miletus Excavation maps</a> · <a href="https://github.com/Miletus-Excavation/Miletus_Buildingcatalogue/tree/main/SHP">Building Catalogue dataset</a></p>
  <p><a href="https://www.miletgrabung.uni-hamburg.de/material/festpunkte.html">Survey reference point catalogue</a> · <a href="https://www.miletgrabung.uni-hamburg.de/en/material/inschriften-konkordanz.html">Supplementary inscription concordance</a> · <a href="${squeezeArchive}">Inscriptiones Graecae squeeze archive</a></p>
  <h3>Plans, sections and photographs</h3>${DATA.images.map(im=>pictureButton(im.id,true)).join('')}
  <h3>Bibliography</h3>${DATA.sources.map(source=>`<article class="source-entry"><h3>${esc(source.title)}</h3><p>${esc(source.citation)}</p><p>${esc(source.role)}</p><a href="${esc(source.url)}" target="_blank" rel="noopener">Publication record</a></article>`).join('')}
  <h3>Comparative material specimens</h3>${DATA.materials.map(m=>`<article class="source-entry"><h3>${esc(m.title)}</h3><p>${esc(m.author)} · ${esc(m.rights)}</p><p>${esc(m.use)}</p><a href="${esc(m.source)}" target="_blank" rel="noopener">Photograph and licence</a></article>`).join('')}`; }
function renderMethod(){return `<h2>Method and paradata</h2>
  <h3>Architectural reconstruction</h3><p>The primary reference is Knackfuss’s measured survey and restitution. Plan dimensions and architectural profiles govern the parametric geometry. The element catalogue records the source locator, evidence grade and assumptions for each part. The model uses metres in a rectified building frame.</p>
  <h3>Phases</h3><p>The early hall contains the eighteen rows proposed in the 1908 restitution. Nine rows and support for a tenth were recorded at excavation. Knackfuss also discusses a later, broader arrangement of the seating.</p>
  <p>The court foundation represents a later addition. The elevation switch presents a low socle, garland relief and cornice. Emme’s later examination revises the earlier attribution of a dedicatory block to the monument. The purpose and upper elevation remain disputed. ${sourceLink('EMME2021','p. 71 n. 280')}</p>
  <h3>Evidence grades</h3>${['II','III','IV','V'].map(g=>`<p>${gradeTag(g)}</p>`).join('')}
  <p>Grades apply to the displayed element. A recorded profile may form part of a restored elevation. The facet notes distinguish these levels of evidence.</p>
  <h3>Context and registration</h3><p>The excavation’s Building Catalogue layer shows 65 features around the city centre, with several periods represented. The Delphinion follows the second Hellenistic remodelling. UTM coordinates are registered by rotation and translation. The scale remains metric. Von Gerkan’s 1924 plan gives a historical comparison.</p>
  <h3>Inscriptions</h3><p>The catalogue follows the numbering of Fredrich’s edition. The two restored dedications occupy their respective architrave fasciae. The locations of later wall texts follow the edition’s architectural arguments and are marked as approximate. Findspots of portable supports are given in their records. The reader pairs the printed edition with English translations and identifies the fragments and proposed supplements on which they depend.</p>
  <h3>Surface and light</h3><p>Colour and surface relief come from credited photographs of comparative material specimens. Solar direction uses the latitude of Miletos, the orientation of the published plan and local solar time on a mid-month date. The study light has a fixed low elevation and a variable azimuth.</p>
  <h3>Parameters and files</h3><p>${esc(DATA.frame)}</p>
  <details><summary>Architectural parameters and source locators</summary><table class="parameters"><thead><tr><th scope="col">Parameter</th><th scope="col">Value</th><th scope="col">Source</th></tr></thead><tbody>${DATA.parameter_records.map(p=>`<tr><td>${esc(p.id.replaceAll('_',' '))}</td><td>${Number(Number(p.value).toFixed(4))} ${esc(p.unit)}</td><td>${esc(p.locator)}</td></tr>`).join('')}</tbody></table></details>
  <a class="download-btn" href="assets/Miletos_bouleuterion.glb" download>Textured model (.glb)</a>
  <a class="download-btn" href="data/model.json" download>Model and paradata (.json)</a>
  <a class="download-btn" href="data/parameters.csv" download>Parameters (.csv)</a>
  <a class="download-btn" href="data/elements.csv" download>Elements (.csv)</a>
  <a class="download-btn" href="geometry.js" download>Geometry source</a>
  <h3>Citation and reuse</h3><p class="citation">Miletos, Bouleuterion. Architectural reconstruction and catalogue. Release ${esc(DATA.version)}, 7 December 2026.</p>
  <p>Cite the release, element or inscription identifier, and source locator. The share link records the camera, lighting and layers.</p>
  <p><a href="LICENSE-CODE.txt">Code · MIT</a> · <a href="LICENSE-MODEL.txt">Model and paradata · CC BY 4.0</a> · <a href="CREDITS.md">Asset credits and licences</a></p>`;}
function renderPanel(){
  $('#explore-tabs').hidden=state.tab!=='explore';
  $$('[data-tab]').forEach(b=>b.dataset.tab===state.tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  $$('[data-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.panel===state.panel&&!state.selected)));
  const html=state.tab==='sources'?renderSources():state.tab==='method'?renderMethod():state.selected?renderSelected():state.panel==='elements'?renderElements():state.panel==='layers'?renderLayers():state.panel==='inscriptions'?renderInscriptions():renderGuide();
  $('#panel-content').innerHTML=html;$('#panel-content').scrollTop=0;
}

const historicalLabels=[['North Market',1603,1689],['South Market',1614,1986],['Delphinion',1709,1602],['Lion Harbour',1552,1552]];
function syncContextLabels(){
  if(labelledMap===state.contextMap)return;
  labelledMap=state.contextMap;
  const labels=state.contextMap==='hamburg'?hamburgLabels:historicalLabels.map(([label,px,py])=>({label,anchor:mapPosition(px,py)}));
  $('#context-labels').innerHTML=labels.map(x=>`<span class="context-label" data-anchor="${x.anchor.join(',')}">${esc(x.label)}</span>`).join('');
}
function imageURL(path){
  const inline=typeof __INLINE_TEXTURES__==='undefined'?{}:__INLINE_TEXTURES__;
  return location.protocol==='file:'?inline[path]:path;
}
function mapPosition(px,py){
  return [(px-1617)*DATA.params.complex_length_exact/76,-.011,(py-1818)*DATA.params.complex_width/46];
}
function makeContext(texture){
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const [x,y,z]=mapPosition(1625,1825);
  const geo=new THREE.PlaneGeometry(590*DATA.params.complex_length_exact/76,680*DATA.params.complex_width/46);
  geo.rotateX(-Math.PI/2);
  contextMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:.73,depthWrite:false}));
  contextMesh.position.set(x,y,z);contextMesh.name='Historical city plan';contextMesh.visible=state.context;
  scene.add(contextMesh);

}
function prepareMarkers(){
  anchors=inscriptionAnchors(architecture);
  $('#inscription-markers').innerHTML=inscriptions.filter(r=>anchors[r.id]).map(r=>
    `<button data-inscription="${r.id}" data-anchor="${anchors[r.id].point.join(',')}" ${r.approximate?'data-approximate':''}
      title="${esc(r.title)}" aria-label="${esc(r.title)}${r.approximate?', approximate location':''}" aria-pressed="false">${r.number}</button>`).join('');
}
function clearSightline(point,from){
  const direction=point.clone().sub(from), distance=direction.length();
  markerRay.set(from,direction.normalize());markerRay.far=distance-.055;
  return !markerRay.intersectObjects(architecture.children.filter(mesh=>mesh.visible),false)
    .some(hit=>!(hit.object.material.clippingPlanes||[]).some(p=>p.distanceToPoint(hit.point)<0));
}
function markerVisible(button){
  if(state.context&&state.view==='plan')return false;
  const r=records.get(button.dataset.inscription), a=anchors[r.id];
  if(r.phase==='later'&&state.phase==='hellenistic')return false;
  if(state.inscription&&state.view!=='plan'&&state.inscription!==r.id)return false;
  const point=new THREE.Vector3(...a.point);
  const hosts=architecture.children.filter(m=>m.userData.id===r.element&&m.visible);
  if(!hosts.some(m=>!(m.material.clippingPlanes||[]).some(p=>p.distanceToPoint(point)<0)))return false;
  const toward=camera.position.clone().sub(point);
  if(state.view==='plan')return true;
  if(new THREE.Vector3(...a.normal).dot(toward)<=0)return false;
  const now=performance.now(),last=markerVisibility.get(button);
  if(last&&now-last.at<170&&last.position.distanceToSquared(camera.position)<.20)return last.visible;
  const visible=clearSightline(point,camera.position);
  markerVisibility.set(button,{at:now,visible,position:camera.position.clone()});
  return visible;
}
function positionLabels(rect){
  for(const [selector,on] of [['#model-labels button',state.labels],['#inscription-markers button',state.epigraphy],['#context-labels span',state.context]]){
    if(!on)continue;
    for(const b of $$(selector)){
      const position=new THREE.Vector3(...b.dataset.anchor.split(',').map(Number)).project(camera);
      b.hidden=position.z>1||position.z< -1||Math.abs(position.x)>.96||Math.abs(position.y)>.95||
        (b.dataset.inscription&&!markerVisible(b));
      if(b.hidden)continue;
      b.style.left=((position.x+1)*rect.width/2)+'px';
      b.style.top=((-position.y+1)*rect.height/2)+'px';
    }
  }
}
function drawScale(rect){
  const distance=camera.position.distanceTo(controls.target);
  const pixels=rect.height/(2*distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  const goal=Math.min(112,rect.width*.25)/pixels;
  const power=10**Math.floor(Math.log10(goal));
  const length=([5,2,1].find(n=>n*power<=goal)||1)*power;
  const v=Number(length.toPrecision(3))+' m';
  $('#scale-value').textContent=v;$('#scale-bar').style.width=(length*pixels)+'px';
  const down=camera.getWorldDirection(new THREE.Vector3()).y<-.9998;
  $('#scale-reference').textContent=down?'Ground plan':'At view centre';
  const oriented=north.clone().applyQuaternion(camera.quaternion.clone().invert());
  $('#compass-needle').style.transform=`rotate(${Math.atan2(oriented.x,oriented.y)*180/Math.PI}deg)`;
}
function requestRender(){if(framePending||!renderer)return;framePending=true;requestAnimationFrame(render);}
function render(now){
  framePending=false;
  if(!renderer)return;
  let more=false;
  if(animation){
    const t=Math.min(1,(now-animation.start)/animation.duration),k=1-Math.pow(1-t,3);
    camera.position.lerpVectors(animation.from,animation.to,k);controls.target.lerpVectors(animation.targetFrom,animation.targetTo,k);
    if(t>=1)animation=null;else more=true;
  }
  const changed=state.walk?walker.update(now):controls.update();
  renderer.render(scene,camera);
  const rect=viewport.getBoundingClientRect();
  positionLabels(rect);drawScale(rect);
  if(changed||more)requestRender();
}
function resize(){if(!renderer)return;const r=viewport.getBoundingClientRect();if(!r.width||!r.height)return;camera.aspect=r.width/r.height;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(18))*Math.max(1,1.35/camera.aspect)));camera.updateProjectionMatrix();renderer.setSize(r.width,r.height,false);requestRender();}
function moveCamera(pos,target,immediate=false){if(!camera)return;stopWalk(false);const to=new THREE.Vector3(...pos),tt=new THREE.Vector3(...target);
  if(immediate||matchMedia('(prefers-reduced-motion: reduce)').matches){camera.position.copy(to);controls.target.copy(tt);animation=null;}else animation={from:camera.position.clone(),to,targetFrom:controls.target.clone(),targetTo:tt,start:performance.now(),duration:700};requestRender();}
function preset(name){const c=cameras[name]||cameras.overview;if(name==='capital'){state.view='exterior';state.hidden.delete('layer:propylon');state.hidden.delete('propylon-order');}
  if(name==='cornice'){state.view='exterior';state.roof=false;state.hidden.delete('layer:upper');state.hidden.delete('layer:detail');}if(name==='interior'){state.view='cutaway';state.roof=false;state.timber=true;}moveCamera(c.pos,c.target);applyState();}
function focusElement(){const meshes=architecture?.children.filter(m=>m.userData.id===state.selected);if(!meshes?.length)return;
  const box=new THREE.Box3();for(const m of meshes)box.expandByObject(m);const centre=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),max=Math.max(size.x,size.y,size.z);
  const dir=camera.position.clone().sub(controls.target).normalize();moveCamera(centre.clone().add(dir.multiplyScalar(Math.max(4,max*1.6))).toArray(),centre.toArray());
}
function selectElement(id){if(!DATA.elements.some(e=>e.id===id))return;state.tab='explore';state.inscription=null;state.selected=id;renderPanel();applyState();if(matchMedia('(max-width:850px)').matches)$('#reading-panel').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}
function enableEpigraphy(on){
  state.epigraphy=on;
  if(on&&state.view==='cutaway'){state.view='exterior';state.roof=false;}
}
function locateInscription(id){
  if(!anchors?.[id])return;
  const r=records.get(id), a=anchors[id];
  enableEpigraphy(true);state.view='exterior';state.sectionOn=false;
  if(r.phase==='later')state.phase='composite';
  const element=DATA.elements.find(e=>e.id===r.element);
  state.hidden.delete(r.element);state.hidden.delete('layer:'+element.layer);
  applyState();
  const point=new THREE.Vector3(...a.point),normal=new THREE.Vector3(...a.normal);
  const tangent=new THREE.Vector3(-normal.z,0,normal.x);
  const aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
  const faceWidth=architecture.userData.inscriptionSurfaces[id]?.[0].width??0;
  const widthFit=faceWidth*1.11/(2*aspect*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  const distance=Math.max(a.distance,widthFit);
  const angles=[a.oblique??0,0,-.37,.37,-.62,.62,-.95,.95];
  let first=null,clear=null;
  for(const height of [r.approximate?.8:.64,1.8,-.45]){
    for(const angle of angles){
      const candidate=point.clone().addScaledVector(normal,distance).addScaledVector(tangent,distance*angle);
      candidate.y+=height;
      first ||=candidate;
      if(clearSightline(point,candidate)){clear=candidate;break;}
    }
    if(clear)break;
  }
  markerVisibility=new WeakMap();
  moveCamera((clear??first).toArray(),point.toArray());
}
function selectInscription(id,focus=true){
  if(!records.has(id))return;
  state.tab='explore';state.panel='inscriptions';state.selected=null;state.inscription=id;
  if(focus)locateInscription(id);
  renderPanel();applyState();
  if(matchMedia('(max-width:850px)').matches&&!fullMode)$('#reading-panel').scrollIntoView({behavior:'smooth'});
}
function setContext(on,zoom=false){
  if(on&&zoom&&camera){
    contextReturn={view:state.view,roof:state.roof,pos:camera.position.toArray(),target:controls.target.toArray()};
    state.view='plan';state.roof=false;state.sectionOn=false;
    moveCamera(cameras.context.pos,cameras.context.target);
  }else if(!on&&zoom&&state.view==='plan'){
    const restore=contextReturn;
    if(restore){state.view=restore.view;state.roof=restore.roof;}
    moveCamera(restore?.pos??cameras.plan.pos,restore?.target??cameras.plan.target);
    contextReturn=null;
  }
  state.context=on;
}
function startWalk(location='street'){
  if(!walker)return;
  if(!state.walk)panorama={position:camera.position.toArray(),target:controls.target.toArray(),view:state.view,roof:state.roof};
  animation=null;hoverPreview();state.walk=true;state.measure=false;clearMeasure();
  if(state.view==='cutaway')state.roof=true;
  state.view='exterior';state.sectionOn=false;state.planOverlay=false;
  applyState();walker.start(location);
  viewport.focus({preventScroll:true});requestRender();
}
function stopWalk(restore=true){
  if(!state.walk)return;
  state.walk=false;walker?.stop();
  if(restore&&panorama){
    state.view=panorama.view;state.roof=panorama.roof;
    const saved=panorama;panorama=null;
    moveCamera(saved.position,saved.target,true);
  }
  panorama=null;
  applyState();
}
function syncLights(){
  $('#light-mode').value=state.lightMode;$('#light-month').value=state.month;
  $('#light-hour').value=state.hour;$('#hour-value').textContent=timeLabel(state.hour);
  $('#light-rake').value=state.rake;$('#rake-value').textContent=state.rake+'°';
  $('#solar-fields').hidden=state.lightMode!=='solar';$('#raking-fields').hidden=state.lightMode!=='raking';
  const sun=setLighting?.(state.lightMode,state.month,state.hour,state.rake);
  if(sun)$('#solar-info').textContent=state.lightMode==='solar'?
    `Solar altitude ${Math.round(sun.altitude)}°, azimuth ${Math.round(sun.azimuth)}°. Mid-month at Miletos.`:
    'Low-angle study light for reading carved surfaces.';
  if(renderer)renderer.shadowMap.needsUpdate=true;
  requestRender();
}
function alignLighting(){
  const r=$('#lighting').getBoundingClientRect(),pop=$('#light-popover');
  pop.style.left=Math.max(10,Math.min(innerWidth-315,r.right-305))+'px';
  pop.style.top=Math.max(8,Math.min(r.bottom+5,innerHeight-210))+'px';
}
function visibleMesh(m){const e=m.userData;
  if(state.hidden.has(e.id)||state.hidden.has('layer:'+e.layer))return false;
  if(e.layer==='roofs'&&!state.roof)return false;
  if(e.id==='roof'&&!state.roof)return false;
  if(e.layer==='timber'&&!state.timber)return false;
  if(e.layer==='monument-restoration'&&(!state.restoration||state.phase==='hellenistic'))return false;
  if(e.phase==='composite'&&state.phase==='hellenistic')return false;
  if(state.view==='cutaway'&&['upper-walls','doric-order','shields','hall-entablature','cornice'].includes(e.id))return false;
  return true;
}
function applyState(){
  if(architecture){for(const m of architecture.children){const e=m.userData;m.visible=visibleMesh(m);m.material.color.setHex(state.style==='clay'?0xd2cec2:state.style==='evidence'?Number.parseInt((colours[e.grade]||colours.X).slice(1),16):e.baseColor);m.material.emissive.setHex(e.id===state.selected?0x4a1c0b:0);m.material.emissiveIntensity=e.id===state.selected?.21:0;
    styleMaterial(m,materialMaps,state.style==='material');
    const planes=[];if(state.sectionOn)planes.push(new THREE.Plane(new THREE.Vector3(0,-1,0),state.section));
    if(state.view==='cutaway'&&['hall-lower','court-walls'].includes(e.id))planes.push(new THREE.Plane(new THREE.Vector3(0,-1,0),1.4));
    const old=m.material.clippingPlanes?.length||0;m.material.clippingPlanes=planes;m.material.clipShadows=planes.length>0;if(old!==planes.length)m.material.needsUpdate=true;
  }
  }
  if(engravings)for(const decal of engravings.children){
    const host=architecture.children.find(m=>m.userData.id===decal.userData.element&&m.visible);
    decal.visible=Boolean(host&&state.lettering&&state.style!=='evidence');
    const planes=host?.material.clippingPlanes||[];
    if(decal.material.clippingPlanes?.length!==planes.length)decal.material.needsUpdate=true;
    decal.material.clippingPlanes=planes;
  }
  if(planMesh){planMesh.visible=state.planOverlay;planMesh.material.opacity=state.planOpacity;}
  if(contextMesh)contextMesh.visible=state.context&&state.contextMap==='historical';
  if(hamburgMesh)hamburgMesh.visible=state.context&&state.contextMap==='hamburg';
  syncContextLabels();
  markerVisibility=new WeakMap();
  $('#context-labels').hidden=!state.context;$('#context-toggle').setAttribute('aria-pressed',String(state.context));
  $('#inscription-markers').hidden=!state.epigraphy;
  $$('#inscription-markers button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.inscription===state.inscription)));
  $('#walk-toggle').setAttribute('aria-pressed',String(state.walk));$('#walk-toggle').textContent=state.walk?'Exit walk':'Walk';
  $('#measure-main').setAttribute('aria-pressed',String(state.measure));
  $('#walk-stops').hidden=!state.walk;$('#walk-pad').hidden=!state.walk;
  stage.classList.toggle('is-measuring',state.measure);stage.classList.toggle('is-walking',state.walk);
  if(renderer)renderer.shadowMap.needsUpdate=true;
  $('#roof-toggle').textContent=state.roof?'Hide roofs':'Show roofs';$('#roof-toggle').setAttribute('aria-pressed',String(state.roof));
  $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===state.view)));
  $('#style').value=state.style;$('#evidence-legend').hidden=state.style!=='evidence';$('#model-labels').hidden=!state.labels;
  $('#view-caption').textContent=state.walk?'Eye-level walkthrough':state.view==='plan'?(state.context?'Urban context':'Restored plan'):state.view==='cutaway'?'Reconstruction · walls cut for visibility':state.roof?'Exterior reconstruction · roofs restored':'Exterior architecture · roofs removed';
  $('#phase-caption').textContent=state.context?(state.contextMap==='hamburg'?'Miletus Excavation · Building Catalogue · composite plan':'Von Gerkan (1924) · historical plan'):state.phase==='hellenistic'?'Hellenistic hall and court, 175–164 BCE':state.restoration?'Hall and court · optional monument elevation':'Hall and court, with the monument foundation';
  $('#interaction-help').textContent=state.measure?'Select two points to measure':state.walk?((matchMedia('(pointer:coarse)').matches||(innerWidth<=850&&navigator.maxTouchPoints>0))?'Drag to look · use the direction buttons':'WASD to move · drag or use arrows to look'):'Drag to orbit · scroll to zoom · select a part';
  requestRender();
}
function hitFromEvent(event,withPlan=false){
  if(!architecture||!camera)return null;
  const r=viewport.getBoundingClientRect(),p=new THREE.Vector2((event.clientX-r.left)/r.width*2-1,-(event.clientY-r.top)/r.height*2+1);
  raycaster.setFromCamera(p,camera);
  const candidates=architecture.children.filter(m=>m.visible);
  if(withPlan&&state.context){if(contextMesh?.visible)candidates.push(contextMesh);else if(groundSurface)candidates.push(groundSurface);}
  return raycaster.intersectObjects(candidates,false).find(h=>!(h.object.material.clippingPlanes||[]).some(p=>p.distanceToPoint(h.point)<0));
}
function hoverPreview(e){
  const tip=$('#hover-photo');
  if(!e||state.measure||state.walk||e.pointerType!=='mouse'||e.buttons||e.altKey){
    tip.hidden=true;hoverId=null;return;
  }
  const now=performance.now();
  if(now>=hoverAfter){
    hoverAfter=now+150;
    const hit=hitFromEvent(e),ids=hit?.object.userData.images??[];
    const image=ids.map(id=>DATA.images.find(im=>im.id===id)).find(im=>im?.kind==='Excavation photograph');
    if(image?.id!==hoverId){
      hoverId=image?.id;
      tip.hidden=!image;
      if(image){
        tip.querySelector('img').src=image.file;
        tip.querySelector('span').textContent=image.title+' · '+image.locator;
      }
    }
  }
  if(!tip.hidden){
    const r=stage.getBoundingClientRect();
    tip.style.left=Math.max(6,Math.min(r.width-194,e.clientX-r.left+16))+'px';
    tip.style.top=Math.max(6,Math.min(r.height-135,e.clientY-r.top+18))+'px';
  }
}
function clearMeasure(){
  for(const o of measurementObjects){scene?.remove(o);o.geometry?.dispose();o.material?.dispose();}
  measurementObjects=[];measurementPoints=[];
  $('#measure-result').hidden=true;requestRender();
}
function toggleMeasure(){
  if(!ready)return;
  if(state.walk)stopWalk(false);
  state.measure=!state.measure;hoverPreview();clearMeasure();applyState();
  if(state.measure)viewport.focus({preventScroll:true});
  if(state.panel==='layers')renderPanel();
}
function measurePoint(p){
  if(measurementPoints.length===2)clearMeasure();
  measurementPoints.push(p.clone());
  const size=Math.max(.055,Math.min(.19,camera.position.distanceTo(p)/240));
  const dot=new THREE.Mesh(new THREE.SphereGeometry(size,12,8),new THREE.MeshBasicMaterial({color:0xa5352c,depthTest:false}));
  dot.position.copy(p);dot.renderOrder=20;scene.add(dot);measurementObjects.push(dot);
  $('#measure-result').hidden=false;$('#clear-measure-stage').hidden=false;
  if(measurementPoints.length===1)$('#measure-text').textContent='Point A set. Select point B.';
  else {
    const [a,b]=measurementPoints, delta=b.clone().sub(a);
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color:0xa5352c,depthTest:false}));
    line.renderOrder=20;scene.add(line);measurementObjects.push(line);
    $('#measure-text').textContent=`${delta.length().toFixed(2)} m straight-line · ${Math.hypot(delta.x,delta.z).toFixed(2)} m in plan · ${Math.abs(delta.y).toFixed(2)} m height difference`;
  }
  requestRender();
}
function viewHash(){const p=new URLSearchParams({view:state.view,style:state.style,roof:state.roof?'1':'0',phase:state.phase,timber:state.timber?'1':'0',monument:state.restoration?'1':'0',labels:state.labels?'1':'0',plan:state.planOverlay?'1':'0',opacity:String(state.planOpacity),section:state.sectionOn?String(state.section):'off',inscriptions:state.epigraphy?'1':'0',letters:state.lettering?'1':'0',context:state.context?'1':'0',contextMap:state.contextMap,light:state.lightMode,month:String(state.month+1),hour:String(state.hour),rake:String(state.rake)});
  if(camera){p.set('camera',camera.position.toArray().map(x=>x.toFixed(3)).join(','));p.set('target',controls.target.toArray().map(x=>x.toFixed(3)).join(','));}if(state.selected)p.set('el',state.selected);if(state.inscription)p.set('inscription',state.inscription);if(state.hidden.size)p.set('hide',[...state.hidden].join(','));return '#'+p;
}
async function copyText(txt,msg){try{await navigator.clipboard.writeText(txt);toast(msg);}catch{const box=document.createElement('textarea');box.value=txt;box.style.position='fixed';box.style.opacity='0';document.body.append(box);box.select();let ok=false;try{ok=document.execCommand('copy');}catch{}box.remove();if(ok)toast(msg);else{download(new Blob([txt],{type:'text/plain'}),'Miletos-view.txt');toast('Saved the view information as a text file.');}}}
function restoreHash(){const p=new URLSearchParams(location.hash.slice(1));for(const key of['view','style','phase'])if(p.has(key)&&({view:['cutaway','exterior','plan'],style:['material','evidence','clay'],phase:['composite','hellenistic']}[key].includes(p.get(key))))state[key]=p.get(key);
  for(const[key,field]of[['roof','roof'],['timber','timber'],['monument','restoration'],['labels','labels'],['plan','planOverlay'],['inscriptions','epigraphy'],['letters','lettering'],['context','context']])if(p.has(key))state[field]=p.get(key)==='1';
  if(p.has('opacity')&&Number.isFinite(+p.get('opacity')))state.planOpacity=THREE.MathUtils.clamp(+p.get('opacity'),.1,1);
  if(p.has('section')&&p.get('section')!=='off'&&Number.isFinite(+p.get('section'))){state.sectionOn=true;state.section=THREE.MathUtils.clamp(+p.get('section'),.5,17.5);}
  if(p.has('el')&&DATA.elements.some(e=>e.id===p.get('el')))state.selected=p.get('el');
  if(records.has(p.get('inscription'))){state.panel='inscriptions';state.inscription=p.get('inscription');}
  if(p.get('contextMap')==='historical')state.contextMap='historical';
  if(p.get('light')==='raking')state.lightMode='raking';
  for(const [key,low,high,shift] of [['month',0,11,1],['hour',0,23.75,0],['rake',0,359,0]]){
    const value=Number(p.get(key));
    if(p.has(key)&&Number.isFinite(value))state[key]=THREE.MathUtils.clamp(value-shift,low,high);
  }
  state.month=Math.round(state.month);
  if(p.has('hide'))state.hidden=new Set(p.get('hide').split(',').filter(x=>DATA.elements.some(e=>e.id===x)||x.startsWith('layer:')));
  const vec=k=>{const a=p.get(k)?.split(',').map(Number);return a?.length===3&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<1000)?a:null;};return {camera:vec('camera'),target:vec('target')};
}
async function exportGLB(){if(!architecture)return;const b=$('#export-glb');if(b)b.disabled=true;toast('Preparing the full architectural model…');try{
  const group=new THREE.Group();group.name=architecture.name;group.userData={...architecture.userData,release:DATA.version,sourceRecord:'data/model.json',licence:'CC BY 4.0 for model geometry. Embedded material maps carry individual terms.',materials:DATA.materials,declaration:'Architectural reconstruction from Knackfuss 1908. The element records give source locators and evidence grades.'};
  for(const mesh of architecture.children){const e=mesh.userData;if(e.phase==='composite'&&state.phase==='hellenistic')continue;if(e.layer==='monument-restoration'&&!state.restoration)continue;const m=mesh.clone();m.geometry=mergeVertices(mesh.geometry,1e-5);m.visible=true;m.material=mesh.material.clone();m.material.clippingPlanes=[];m.material.color.setHex(e.baseColor);m.material.emissive.setHex(0);styleMaterial(m,materialMaps,true);group.add(m);}
  if(state.lettering)for(const decal of engravings.children){
    const clone=decal.clone();
    clone.geometry=decal.geometry.clone();
    clone.material=decal.material.clone();clone.material.clippingPlanes=[];
    clone.visible=true;group.add(clone);
  }
  const result=await new GLTFExporter().parseAsync(group,{binary:true,onlyVisible:true});download(new Blob([result],{type:'model/gltf-binary'}),'Miletos_bouleuterion_'+DATA.version+'.glb');for(const m of group.children){m.geometry.dispose();m.material.dispose();}toast('Model exported with per-element evidence metadata.');
  }catch(e){console.error(e);toast('The export failed. The geometry source and evidence JSON are available in Method & reuse.');}finally{if(b)b.disabled=false;}}
function showImage(id){const im=DATA.images.find(x=>x.id===id);if(!im)return;$('#dialog-title').textContent=im.title;$('#dialog-image').src=im.file;$('#dialog-image').alt=im.alt;$('#dialog-caption').textContent=im.caption;$('#dialog-source').href=im.pdfPage?'assets/Knackfuss_1908.pdf#page='+im.pdfPage:im.source;
  $('#dialog-source').textContent=im.pdfPage?'Open the original page in Knackfuss':'Original and rights record';
  $('#image-dialog').showModal();}
function openReader(id){
  readerRecord=records.get(id);
  if(!readerRecord)return;
  $('#reader-ref').textContent='Milet I.2, '+readerRecord.number+' · '+readerRecord.type;
  $('#reader-title').textContent=readerRecord.title;
  $('#reader-links').innerHTML=`<a href="assets/Knackfuss_1908.pdf#page=${readerRecord.pdf}" target="_blank" rel="noopener">Printed edition</a>`+
    readerRecord.links.map(([title,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener">${esc(title.replace('PHI Greek Inscriptions · ','PHI · '))}</a>`).join('');
  const layout=innerWidth<850?'translation':'parallel';
  renderReader(layout);
  $('#text-reader').showModal();
}
function renderReader(layout){
  if(!readerRecord)return;
  readerLayout=layout;
  const r=readerRecord, full=readers[r.id]??r;
  const target=$('#reader-content');
  target.dataset.layout=readerLayout;
  $$('[data-reader-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.readerView===readerLayout)));
  const pages=full.pages.map(([n,label])=>`<figure class="reader-page"><a href="assets/Knackfuss_1908.pdf#page=${n}" target="_blank" rel="noopener">Fredrich, ${esc(label)}</a>
    <img src="assets/edition/${n}.webp" alt="${esc('Fredrich’s Greek edition, '+label)}" loading="lazy"></figure>`).join('');
  const translations=(full.sections??[[r.reading,[r.translation]]]).map(([section,paragraphs])=>`<section><h4>${esc(section)}</h4>${paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}</section>`).join('');
  target.innerHTML=(readerLayout!=='translation'?`<section class="reader-column"><h3>Greek edition</h3>${pages}</section>`:'')+
    (readerLayout!=='edition'?`<section class="reader-column"><h3>English translation</h3><p class="reader-note">Brackets enclose supplements. Ellipses mark losses. Where only names, figures or isolated words survive, translations follow the preserved fragments.</p>${translations}<h4>Support and provenance</h4><p>${esc(r.notes)}</p></section>`:'');
  target.scrollTop=0;
}
function story(id){state.selected=null;state.inscription=null;state.tab='explore';stopWalk(false);
  if(id==='seats'){state.view='cutaway';state.roof=false;state.selected='seats-upper';preset('hall');}
  if(id==='entrance'){state.view='exterior';state.roof=false;state.selected='propylon-order';preset('propylon');}
  if(id==='detail'){state.selected='cornice';preset('cornice');}
  if(id==='monument'){state.view='cutaway';state.selected='monument-foundation';moveCamera([28,22,22],[8,1,0]);}
  if(id==='evidence'){state.style='evidence';state.view='exterior';state.roof=false;state.panel='elements';preset('overview');}
  renderPanel();applyState();
}

document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.tab){state.tab=b.dataset.tab;renderPanel();if(matchMedia('(max-width:850px)').matches)$('#reading-panel').scrollIntoView({behavior:'smooth'});return;}
  if(b.dataset.panel){
    state.panel=b.dataset.panel;state.selected=null;state.inscription=null;
    if(state.panel==='inscriptions')enableEpigraphy(true);
    renderPanel();applyState();return;
  }
  if(b.dataset.inscription){selectInscription(b.dataset.inscription);return;}
  if(b.dataset.walkStop){startWalk(b.dataset.walkStop);return;}
  if(b.dataset.readerView){renderReader(b.dataset.readerView);return;}
  if(b.dataset.hour){state.hour=Number(b.dataset.hour);syncLights();return;}
  if(b.dataset.select){selectElement(b.dataset.select);return;}
  if(b.dataset.camera){state.tab='explore';state.inscription=null;state.selected=({hall:'seats-lower',propylon:'propylon-order',cornice:'cornice',capital:'propylon-order',interior:'timber'})[b.dataset.camera]||null;preset(b.dataset.camera);renderPanel();return;}
  if(b.dataset.story){story(b.dataset.story);return;}
  if(b.dataset.image){showImage(b.dataset.image);return;}
  if(b.dataset.view){stopWalk(false);state.view=b.dataset.view;if(state.view==='exterior')state.roof=true;if(state.view==='cutaway')state.roof=false;state.sectionOn=false;if(state.view==='plan'){state.roof=false;moveCamera(cameras.plan.pos,cameras.plan.target);}else preset('overview');applyState();if(state.panel==='layers')renderPanel();return;}
  switch(b.id){
    case 'roof-toggle':state.roof=!state.roof;if(state.roof&&state.view==='cutaway')state.view='exterior';applyState();if(state.panel==='layers')renderPanel();break;
    case 'reset':
      stopWalk(false);state.view='cutaway';state.roof=false;state.timber=false;state.style='material';
      state.sectionOn=false;state.hidden.clear();state.selected=null;state.inscription=null;state.epigraphy=false;state.lettering=true;
      state.restoration=false;state.planOverlay=false;state.measure=false;state.context=false;state.contextMap='hamburg';contextReturn=null;
      state.lightMode='solar';state.month=3;state.hour=10;state.rake=115;syncLights();
      clearMeasure();preset('overview');renderPanel();break;
    case 'context-toggle':setContext(!state.context,true);applyState();if(state.panel==='layers')renderPanel();break;
    case 'walk-toggle':state.walk?stopWalk():startWalk();break;
    case 'measure-main':toggleMeasure();break;
    case 'locate-inscription':locateInscription(state.inscription);applyState();break;
    case 'read-inscription':openReader(state.inscription);break;
    case 'close-reader':$('#text-reader').close();break;
    case 'share':history.replaceState(null,'',viewHash());copyText(location.href,'View link copied, including camera and layers.');break;
    case 'focus-element':focusElement();break;
    case 'hide-element':state.hidden.has(state.selected)?state.hidden.delete(state.selected):state.hidden.add(state.selected);applyState();renderPanel();break;
    case 'measure-toggle':toggleMeasure();break;
    case 'clear-measure':
    case 'clear-measure-stage':clearMeasure();break;
    case 'export-glb':exportGLB();break;
    case 'snapshot':if(!renderer){toast('The 3D view is unavailable.');break;}renderer.render(scene,camera);renderer.domElement.toBlob(blob=>{if(blob)download(blob,'Miletos_bouleuterion_view.png');},'image/png');break;
    case 'fullscreen':fullMode=!fullMode;$('.viewer').classList.toggle('is-fullscreen',fullMode);$('#fullscreen').textContent=fullMode?'Exit full screen':'Full screen';resize();break;
    case 'close-image':$('#image-dialog').close();break;
  }
});
document.addEventListener('change',e=>{
  const t=e.target;if(t.id==='style')state.style=t.value;
  if(t.id==='phase')state.phase=t.value;
  if(t.id==='light-month'){state.month=Number(t.value);syncLights();return;}
  if(t.id==='light-mode'){state.lightMode=t.value;syncLights();return;}
  if(t.id==='context-layer')setContext(t.checked,true);
  if(t.id==='context-map'){
    state.contextMap=t.value;
    if(!state.context)setContext(true,true);
    renderPanel();
  }
  if(t.id==='epigraphy')enableEpigraphy(t.checked);
  if(t.id==='lettering')state.lettering=t.checked;
  if(t.dataset.layer){const l=t.dataset.layer;if(l==='roofs'){state.roof=t.checked;if(t.checked&&state.view==='cutaway')state.view='exterior';}else if(l==='timber')state.timber=t.checked;else if(l==='monument-restoration'){state.restoration=t.checked;if(t.checked)state.phase='composite';}else t.checked?state.hidden.delete('layer:'+l):state.hidden.add('layer:'+l);}
  if(t.id==='labels')state.labels=t.checked;if(t.id==='plan-overlay')state.planOverlay=t.checked;if(t.id==='section-on')state.sectionOn=t.checked;applyState();
});
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='element-search'){let n=0;$$('.element-list button').forEach(b=>{b.hidden=!b.dataset.search.includes(t.value.toLowerCase());if(!b.hidden)n++;});$('#no-elements').hidden=n>0;}
  if(t.id==='inscription-search'){
    const query=t.value.trim().toLowerCase();
    let matches=0;
    for(const group of $$('[data-inscription-group]')){
      let groupMatches=0;
      for(const button of group.querySelectorAll('[data-search]')){
        const found=/^\d+$/.test(query)?button.querySelector('.element-grade').textContent===query:button.dataset.search.includes(query);
        button.hidden=!found;
        if(found)groupMatches++;
      }
      group.hidden=groupMatches===0;
      matches+=groupMatches;
    }
    $('#no-inscriptions').hidden=matches>0;
  }
  if(t.id==='plan-opacity'){state.planOpacity=+t.value;applyState();}
  if(t.id==='section'){state.section=+t.value;state.sectionOn=true;$('#section-value').textContent=state.section.toFixed(1)+' m';$('#section-on').checked=true;applyState();}
  if(t.id==='light-hour'){state.hour=Number(t.value);syncLights();}
  if(t.id==='light-rake'){state.rake=Number(t.value);syncLights();}
});
viewport.addEventListener('pointerdown',e=>{
  lastPointer={x:e.clientX,y:e.clientY,button:e.button};
  if(state.walk&&e.button===0){viewport.setPointerCapture(e.pointerId);e.preventDefault();}
});
viewport.addEventListener('pointermove',e=>{
  if(state.walk&&lastPointer?.button===0&&viewport.hasPointerCapture(e.pointerId)){
    walker.turn(e.clientX-lastPointer.x,e.clientY-lastPointer.y);
    lastPointer.x=e.clientX;lastPointer.y=e.clientY;requestRender();
  }else hoverPreview(e);
});
viewport.addEventListener('pointerleave',()=>hoverPreview());
viewport.addEventListener('pointercancel',()=>{lastPointer=null;});
viewport.addEventListener('pointerup',e=>{
  const press=lastPointer;lastPointer=null;
  if(state.walk||!press||press.button!==0||Math.hypot(press.x-e.clientX,press.y-e.clientY)>5)return;
  const hit=hitFromEvent(e,state.measure);
  if(!hit)return;
  if(state.measure)measurePoint(hit.point);else selectElement(hit.object.userData.id);
});
viewport.addEventListener('keydown',e=>{
  if(!camera)return;
  if(state.walk){if(walkKeys.has(e.code)){walker.keys.add(e.code);e.preventDefault();requestRender();}return;}
  const delta=camera.position.clone().sub(controls.target),r=delta.length(),sph=new THREE.Spherical().setFromVector3(delta);
  let handled=true;
  if(e.key==='ArrowLeft')sph.theta-=.12;
  else if(e.key==='ArrowRight')sph.theta+=.12;
  else if(e.key==='ArrowUp')sph.phi=Math.max(.005,sph.phi-.1);
  else if(e.key==='ArrowDown')sph.phi=Math.min(Math.PI*.48,sph.phi+.1);
  else if(['+','='].includes(e.key))sph.radius=r*.9;
  else if(e.key==='-')sph.radius=r*1.1;
  else if(e.key.toLowerCase()==='h')$('#reset').click();
  else if(e.key.toLowerCase()==='r')$('#roof-toggle').click();
  else if(e.key.toLowerCase()==='e'){state.style=state.style==='evidence'?'material':'evidence';applyState();}
  else handled=false;
  if(handled){
    e.preventDefault();
    if(e.key.startsWith('Arrow')||['+','=','-'].includes(e.key)){
      animation=null;camera.position.copy(new THREE.Vector3().setFromSpherical(sph).add(controls.target));requestRender();
    }
  }
});
document.addEventListener('keyup',e=>{if(walker?.keys.delete(e.code))requestRender();});
viewport.addEventListener('blur',()=>walker?.keys.clear());
window.addEventListener('blur',()=>walker?.keys.clear());
for(const button of $$('[data-walk-key]')){
  const key=button.dataset.walkKey;
  button.addEventListener('pointerdown',e=>{
    if(!state.walk)return;
    e.preventDefault();button.setPointerCapture(e.pointerId);walker.keys.add(key);requestRender();
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>walker?.keys.delete(key));
}
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||$('#image-dialog').open||$('#text-reader').open||$('#light-popover').matches(':popover-open'))return;
  if(state.walk){stopWalk();e.preventDefault();}
  else if(state.measure){toggleMeasure();e.preventDefault();}
  else if(fullMode)$('#fullscreen').click();
});
$('#light-month').innerHTML=months.map((month,i)=>`<option value="${i}">${month}</option>`).join('');
$('#light-popover').addEventListener('beforetoggle',e=>{if(e.newState==='open')alignLighting();});
window.addEventListener('resize',()=>{if($('#light-popover').matches(':popover-open'))alignLighting();});

async function init(){
  const saved=restoreHash();renderPanel();$('#version').textContent=DATA.version;
  try{
    renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.localClippingEnabled=true;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
    renderer.domElement.setAttribute('aria-hidden','true');viewport.append(renderer.domElement);
    scene=new THREE.Scene();scene.background=new THREE.Color(0xe0e5e2);
    camera=new THREE.PerspectiveCamera(36,1,.055,1250);camera.position.set(...cameras.overview.pos);
    controls=new OrbitControls(camera,renderer.domElement);controls.target.set(...cameras.overview.target);controls.enableDamping=true;controls.dampingFactor=.09;controls.minDistance=.85;controls.maxDistance=680;controls.maxPolarAngle=Math.PI*.49;controls.addEventListener('change',requestRender);controls.addEventListener('start',()=>animation=null);
    setLighting=createLighting(scene,innerWidth<850?2048:4096);
    syncLights();
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(1700,1700),new THREE.MeshStandardMaterial({color:0xd7dbd0,roughness:1}));
    ground.rotation.x=-Math.PI/2;ground.position.y=-.016;ground.receiveShadow=true;scene.add(ground);groundSurface=ground;
    // Allow the loading state to paint before constructing thousands of members.
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const start=performance.now();architecture=buildArchitecture(DATA);scene.add(architecture);
    engravings=makeEngravings(architecture);scene.add(engravings);
    walker=new WalkControls(camera,controls,architecture.children);prepareMarkers();
    hamburgMesh=makeHamburgPlan();scene.add(hamburgMesh);
    const loader=new THREE.TextureLoader();
    const [surfaces,context,plan]=await Promise.allSettled([
      loadMaterials(renderer),
      loader.loadAsync(imageURL('assets/city-plan-registered.webp')),
      loader.loadAsync(imageURL('assets/plan_registered.webp')),
    ]);
    if(surfaces.status==='fulfilled')materialMaps=surfaces.value;
    else console.warn('Photographic material images unavailable.',surfaces.reason);
    if(context.status==='fulfilled')makeContext(context.value);
    else console.warn('City plan image unavailable.',context.reason);
    if(plan.status==='fulfilled'){
      const texture=plan.value;texture.colorSpace=THREE.SRGBColorSpace;
      const geo=new THREE.PlaneGeometry(DATA.params.complex_width,DATA.params.complex_length_exact);
      geo.rotateX(-Math.PI/2);geo.rotateY(Math.PI/2);
      planMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:state.planOpacity,
        side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
      planMesh.position.y=.27;planMesh.renderOrder=5;scene.add(planMesh);
    }else console.warn('Registered building plan image unavailable.',plan.reason);
    if(saved.camera&&saved.target)moveCamera(saved.camera,saved.target,true);
    else if(state.view==='plan'){const view=state.context?cameras.context:cameras.plan;moveCamera(view.pos,view.target,true);}
    applyState();resize();new ResizeObserver(resize).observe(viewport);
    ready=true;$('#loading').hidden=true;$('#map-scale').hidden=false;
    for(const id of ['walk-toggle','context-toggle','lighting','measure-main'])document.getElementById(id).disabled=false;
    
    const stat={...architecture.userData.architecture,meshCount:architecture.children.length,
      buildMilliseconds:Math.round(performance.now()-start),threeVersion:THREE.REVISION};
    window.MILETOS={data:DATA,inscriptions,stats:stat,
      assets:{materials:materialMaps?Object.keys(materialMaps):[],context:context.status==='fulfilled',
        plan:plan.status==='fulfilled',hamburg:hamburgLabels.length,engravings:engravings.children.length},
      get state(){return {...state,hidden:[...state.hidden]};},
      get camera(){return {position:camera.position.toArray(),target:controls.target.toArray()};},
      get rendererInfo(){return renderer.info.render;},ready:true,select:selectElement,preset,exportGLB,
      shareHash:viewHash,sightline:id=>anchors[id]?clearSightline(new THREE.Vector3(...anchors[id].point),camera.position):null,measurePoint:(x,y,z)=>measurePoint(new THREE.Vector3(x,y,z))};
    console.info('Miletos reconstruction ready',stat);requestRender();
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('#webgl-error').hidden=false;$('#error-detail').textContent='The graphics context was lost. Reload the page to restore the 3D view. The source text remains available.';});
  }catch(error){console.error(error);$('#loading').hidden=true;$('#webgl-error').hidden=false;$('#error-detail').textContent='The 3D view could not start. Try enabling hardware acceleration or opening this page in a current browser. The source drawings and text remain available.';window.MILETOS={ready:false,error:String(error),data:DATA};}
}
init();
