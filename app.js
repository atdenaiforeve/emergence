(() => {
"use strict";
const DB_NAME="emergence-permanent-world",STORE="worlds",WORLD_KEY="world-001",MAP_URL="./world/first_island.json";
const statusEl=document.getElementById("save-status"),detailEl=document.getElementById("save-detail"),stateEl=document.getElementById("world-state");
const canvas=document.getElementById("map"),ctx=canvas.getContext("2d"),actorCanvas=document.getElementById("actors"),actorCtx=actorCanvas.getContext("2d"),lightingCanvas=document.getElementById("lighting"),lightingCtx=lightingCanvas.getContext("2d"),wrap=document.getElementById("map-wrap"),stage=document.getElementById("map-stage");
const zoomLabel=document.getElementById("zoom-level");
let world=null,db=null,saveTimer=null,zoom=1,baseWidth=850,pointers=new Map(),drag=null,pinchStart=null,clockTimer=null,lastClockTick=0,lastClockSave=0;
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function readSave(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readonly"),req=tx.objectStore(STORE).get(WORLD_KEY);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)})}
function writeSave(value){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(value,WORLD_KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function loadWorld(){db=await openDB();const saved=await readSave();if(saved&&saved.map&&saved.map.format==="emergence.tilemap.v1"){world=saved;statusEl.textContent="Loaded your saved island";stateEl.textContent="Continuing saved world";detailEl.textContent="Your island and local world state were restored from this device."}else{const response=await fetch(MAP_URL,{cache:"no-store"});if(!response.ok)throw new Error("Could not load the permanent island map.");const map=await response.json();world={schema:"emergence.local-save.v1",worldId:WORLD_KEY,map,simulation:{createdAt:new Date().toISOString(),lastSavedAt:new Date().toISOString(),day:1,elapsedSeconds:0,inhabitants:[],buildings:[],events:[]}};await writeSave(world);statusEl.textContent="Permanent island saved to this device";stateEl.textContent="First save created";detailEl.textContent="The original island has been saved locally. Next time, this exact world will load instead of being regenerated."}if(!Array.isArray(world.trees)){const response=await fetch("./world/trees.json",{cache:"no-store"});if(!response.ok)throw new Error("Could not load the island trees.");const data=await response.json();world.trees=data.trees.map(t=>({...t}));await writeSave(world)}if(!world.wildlife){const response=await fetch("./world/wildlife.json",{cache:"no-store"});if(!response.ok)throw new Error("Could not load island wildlife.");world.wildlife=await response.json();await writeSave(world)}await ensureInhabitants();if(window.EmergenceConstruction.ensure(world))await writeSave(world);ensureWorldClock();await window.EmergenceEcology.preload();render();updateMapInfo();fitMap();startCharacterAnimation();startWorldClock();if(window.EmergenceSimulation)window.EmergenceSimulation.attach(world);window.EmergenceWorld=world;window.dispatchEvent(new Event("emergence:world-ready"))}
async function ensureInhabitants(){
 const data=await window.EmergenceCharacters.manifest();
 world.simulation.inhabitants=Array.isArray(world.simulation.inhabitants)?world.simulation.inhabitants:[];
 let changed=false;
 for(const [id,name,gender,x,y,age] of [["inhabitant_01","Mara","woman",38,44,24],["inhabitant_02","Elise","woman",41,45,31],["inhabitant_03","Nia","woman",44,44,27],["inhabitant_04","Tess","woman",55,44,35],["inhabitant_05","Rowan","man",39,56,29],["inhabitant_06","Cal","man",43,57,33],["inhabitant_07","Jules","man",53,57,26],["inhabitant_08","Amir","man",55,56,38]]){
  let person=world.simulation.inhabitants.find(p=>p.id===id);
  if(!person){const def=data.characters.find(c=>c.id===id);person={id,name,gender,spriteId:id,sprite:def.bodySprite,x,y,direction:"south",state:"idle",animation:"idle",clothingLayers:[],inventory:{berries:0,meat:0},ageYears:age,health:100,isSick:false,hunger:100,thirst:100,createdAt:new Date().toISOString()};world.simulation.inhabitants.push(person);changed=true}
  else{if(!person.spriteId){person.spriteId=id;changed=true}if(!person.name){person.name=name;changed=true}if(!person.gender){person.gender=gender;changed=true}if(typeof person.x!=="number"){person.x=x;changed=true}if(typeof person.y!=="number"){person.y=y;changed=true}if(!person.direction){person.direction="south";changed=true}if(!person.animation){person.animation="idle";changed=true}if(!Array.isArray(person.clothingLayers)){person.clothingLayers=[];changed=true}if(!person.inventory){person.inventory={berries:0,meat:0};changed=true}if(typeof person.ageYears!=="number"){person.ageYears=age;changed=true}if(typeof person.health!=="number"){person.health=100;changed=true}if(typeof person.isSick!=="boolean"){person.isSick=false;changed=true}if(typeof person.hunger!=="number"){person.hunger=100;changed=true}if(typeof person.thirst!=="number"){person.thirst=100;changed=true}}
 }
 for(const p of world.simulation.inhabitants){if(typeof p.energy!=="number"){p.energy=75;changed=true}if(!Array.isArray(p.traits)){p.traits=[];changed=true}if(!Array.isArray(p.memories)){p.memories=[];changed=true}if(typeof p.personality!=="string"){p.personality="Developing through experiences";changed=true}if(typeof p.paused!=="boolean"){p.paused=false;changed=true}}if(changed)await writeSave(world);
 await window.EmergenceCharacters.preload();
}
function startCharacterAnimation(){
 actorCanvas.width=canvas.width;actorCanvas.height=canvas.height;lightingCanvas.width=canvas.width;lightingCanvas.height=canvas.height;
 actorCanvas.style.width=canvas.style.width||baseWidth+"px";
 actorCanvas.style.height=canvas.style.height||"auto";lightingCanvas.style.width=canvas.style.width||baseWidth+"px";lightingCanvas.style.height=canvas.style.height||"auto";
 let last=0;
 function tick(now){
  if(now-last>65){
   actorCtx.clearRect(0,0,actorCanvas.width,actorCanvas.height);
   const t=world.map.tile_size_px;
   const people=[...(world.simulation.inhabitants||[])].sort((a,b)=>a.y-b.y);
   if(window.EmergenceEcology)window.EmergenceEcology.drawDeer(actorCtx,world.wildlife?.deer,t,now);
   for(const p of people){
    const frame=window.EmergenceCharacters.frameAt(p.animation||"idle",now+(p.id.charCodeAt(p.id.length-1)*173));
    const idleBob=(p.animation||"idle")==="idle"?Math.sin(now/420+p.id.charCodeAt(p.id.length-1))*.65:0;const x=(p.x+.5)*t-16,y=(p.y+.5)*t-48+idleBob;
    window.EmergenceCharacters.drawLoaded(actorCtx,p.spriteId||p.id,p.direction||"south",frame,x,y,1);
    actorCtx.font="bold 8px system-ui";
    const label=p.name||p.id,w=actorCtx.measureText(label).width+8;
    actorCtx.fillStyle="rgba(15,25,20,.82)";actorCtx.fillRect(x+16-w/2,y-10,w,9);
    actorCtx.fillStyle="#f1f0d9";actorCtx.textAlign="center";actorCtx.textBaseline="middle";actorCtx.fillText(label,x+16,y-5.5);
   }
   last=now;
  }
  requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}
function updateMapInfo(){document.getElementById("map-size").textContent=world.map.width+" × "+world.map.height+" tiles · "+(world.map.width*world.map.tile_size_px)+" px";document.getElementById("town-info").textContent="Reserved town meadow · capacity target "+world.map.town_site.capacity_target;const peopleInfo=document.getElementById("people-info");if(peopleInfo)peopleInfo.textContent=(world.simulation.inhabitants||[]).length+" inhabitants";const treeInfo=document.getElementById("tree-info");if(treeInfo)treeInfo.textContent=(world.trees||[]).filter(t=>t.state==="standing").length+" standing trees · "+(world.trees||[]).filter(t=>t.state==="stump").length+" stumps";const foodInfo=document.getElementById("food-info");if(foodInfo)foodInfo.textContent=(world.wildlife?.deer||[]).filter(d=>d.state==="alive").length+" deer · "+(world.wildlife?.bushes||[]).filter(b=>b.berries>0).length+" berry bushes with fruit";const resourceInfo=document.getElementById("resource-info");if(resourceInfo)resourceInfo.textContent="Wood "+(world.simulation.resources?.wood||0)+" · Stone "+(world.simulation.resources?.stone||0)+" · "+(world.simulation.buildings||[]).length+" buildings"}
function fitMap(){baseWidth=Math.max(240,Math.min(wrap.clientWidth-24,850));applyZoom(1)}
function applyZoom(next,anchorX=null,anchorY=null){const oldW=parseFloat(canvas.style.width)||baseWidth,oldH=parseFloat(canvas.style.height)||oldW*(canvas.height/canvas.width);zoom=Math.max(.5,Math.min(4,next));const newW=baseWidth*zoom,newH=newW*(canvas.height/canvas.width);const ax=anchorX??wrap.clientWidth/2,ay=anchorY??wrap.clientHeight/2;const contentX=wrap.scrollLeft+ax,contentY=wrap.scrollTop+ay;canvas.style.width=newW+"px";canvas.style.height=newH+"px";actorCanvas.style.width=newW+"px";actorCanvas.style.height=newH+"px";lightingCanvas.style.width=newW+"px";lightingCanvas.style.height=newH+"px";stage.style.width=Math.max(wrap.clientWidth-24,newW)+"px";stage.style.height=newH+"px";wrap.scrollLeft=(contentX*(newW/oldW))-ax;wrap.scrollTop=(contentY*(newH/oldH))-ay;zoomLabel.textContent=Math.round(zoom*100)+"%"}
function render(){const m=world.map,w=m.width,h=m.height,t=m.tile_size_px;canvas.width=w*t;canvas.height=h*t;const palette={water:"#28617a",grass:"#71934c",dirt:"#9a7049",sand:"#d4bd7d",stone:"#777c78",mountain:"#77766c",snow:"#e2e8e4",mud:"#6c5944"};for(let y=0;y<h;y++)for(let x=0;x<w;x++){const type=m.terrain[y][x];ctx.fillStyle=palette[type]||"#777";ctx.fillRect(x*t,y*t,t,t);const v=m.variation?.[y]?.[x]||1;ctx.fillStyle="rgba(0,0,0,"+((v%4)*.035)+")";ctx.fillRect(x*t,y*t,t,t)}
const needed=new Set(m.terrain.flat().filter(x=>x!=="water"));Promise.all([...needed].map(async type=>{try{const img=new Image();img.src="./assets/terrain/"+type+"/"+type+"_01.png";await img.decode();for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m.terrain[y][x]===type)ctx.drawImage(img,x*t,y*t,t,t)}catch(e){}})).then(()=>{if(m.town_site){const a=m.town_site;ctx.strokeStyle="#f3e6a1";ctx.lineWidth=3;ctx.setLineDash([10,7]);ctx.strokeRect(a.x*t,a.y*t,a.width*t,a.height*t);ctx.setLineDash([])}if(window.EmergenceTrees)window.EmergenceTrees.draw(ctx,world.trees,m.tile_size_px);if(window.EmergenceEcology)window.EmergenceEcology.drawBushes(ctx,world.wildlife?.bushes,m.tile_size_px);if(window.EmergenceConstruction)window.EmergenceConstruction.draw(ctx,world,m.tile_size_px)})}


function ensureWorldClock(){
 const sim=world.simulation;
 if(!sim.worldClock||typeof sim.worldClock.elapsedMinutes!=="number")sim.worldClock={elapsedMinutes:Math.max(0,(sim.day-1)*1440),paused:false};
 if(typeof sim.worldClock.paused!=="boolean")sim.worldClock.paused=false;
 sim.day=Math.floor(sim.worldClock.elapsedMinutes/1440)+1;
}
function updateDayNightLighting(){
 const minute=((world.simulation.worldClock.elapsedMinutes%1440)+1440)%1440;
 const hour=minute/60;
 const daylight=Math.max(0,Math.sin(((hour-6)/12)*Math.PI));
 const darkness=0.62*(1-daylight);
 lightingCtx.clearRect(0,0,lightingCanvas.width,lightingCanvas.height);
 if(darkness>0.005){
  lightingCtx.fillStyle="rgba(9,18,43,"+darkness.toFixed(3)+")";
  lightingCtx.fillRect(0,0,lightingCanvas.width,lightingCanvas.height);
 }
 const dawn=Math.max(0,1-Math.abs(hour-6)/1.8);
 const dusk=Math.max(0,1-Math.abs(hour-18)/1.8);
 const warm=Math.max(dawn,dusk)*0.12;
 if(warm>0.005){
  lightingCtx.fillStyle="rgba(224,126,65,"+warm.toFixed(3)+")";
  lightingCtx.fillRect(0,0,lightingCanvas.width,lightingCanvas.height);
 }
}
function updateWorldClockDisplay(){
 const clock=world.simulation.worldClock,minutes=Math.floor(clock.elapsedMinutes)%1440;
 const hours=Math.floor(minutes/60),mins=minutes%60;
 document.getElementById("world-clock-time").textContent="Day "+(Math.floor(clock.elapsedMinutes/1440)+1)+" · "+String(hours).padStart(2,"0")+":"+String(mins).padStart(2,"0");
 document.getElementById("world-clock-state").textContent=clock.paused?"Paused":"Running";
 const button=document.getElementById("world-clock-toggle");
 button.textContent=clock.paused?"Start":"Pause";
 button.setAttribute("aria-pressed",clock.paused?"true":"false");
}
function startWorldClock(){
 const button=document.getElementById("world-clock-toggle");
 button.addEventListener("click",()=>{
  world.simulation.worldClock.paused=!world.simulation.worldClock.paused;
  lastClockTick=performance.now();updateWorldClockDisplay();scheduleSave();
 });
 updateWorldClockDisplay();updateDayNightLighting();
 lastClockTick=performance.now();
 if(clockTimer)clearInterval(clockTimer);
 clockTimer=setInterval(()=>{
  if(!world)return;
  const now=performance.now(),delta=Math.min(Math.max(0,(now-lastClockTick)/1000),2);
  lastClockTick=now;
  const clock=world.simulation.worldClock;
  if(clock.paused)return;
  const oldDay=world.simulation.day||1;
  clock.elapsedMinutes+=delta;
  world.simulation.day=Math.floor(clock.elapsedMinutes/1440)+1;
  updateWorldClockDisplay();updateDayNightLighting();
  if(world.simulation.day!==oldDay&&window.EmergenceEcology)window.EmergenceEcology.updateDay(world);
  if(now-lastClockSave>5000){lastClockSave=now;scheduleSave()}
 },250);
}

function closePersonPanel(){const panel=document.getElementById("person-panel");if(panel)panel.hidden=true}
function showPersonPanel(person){
 const panel=document.getElementById("person-panel");if(!panel)return;
 document.getElementById("person-name").textContent=person.name||"Unknown inhabitant";
 document.getElementById("person-age").textContent=(person.ageYears??"—")+" years";
 document.getElementById("person-health").textContent=Math.round(person.health??100)+" / 100";
 document.getElementById("person-condition").textContent=person.isSick?"Sick":"Healthy";
 document.getElementById("person-hunger").textContent=Math.round(person.hunger??100)+" / 100";
 document.getElementById("person-thirst").textContent=Math.round(person.thirst??100)+" / 100";
 panel.hidden=false;
}
canvas.addEventListener("click",e=>{
 if(!world)return;
 const rect=canvas.getBoundingClientRect(),px=(e.clientX-rect.left)*(canvas.width/rect.width),py=(e.clientY-rect.top)*(canvas.height/rect.height),tile=world.map.tile_size_px;
 const people=[...(world.simulation.inhabitants||[])].sort((a,b)=>b.y-a.y);
 const selected=people.find(p=>{const left=(p.x+.5)*tile-16,top=(p.y+.5)*tile-48;return px>=left&&px<=left+32&&py>=top&&py<=top+48});
 if(selected)showPersonPanel(selected);else closePersonPanel();
});
document.getElementById("person-close").addEventListener("click",closePersonPanel);

function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(async()=>{if(!world)return;world.simulation.lastSavedAt=new Date().toISOString();try{await writeSave(world);statusEl.textContent="All changes saved on this device"}catch(e){statusEl.textContent="Local save unavailable";detailEl.textContent="Your browser may be blocking local storage.";console.error(e)}},250)}
document.getElementById("zoom-in").addEventListener("click",()=>applyZoom(zoom*1.25));document.getElementById("zoom-out").addEventListener("click",()=>applyZoom(zoom/1.25));document.getElementById("zoom-reset").addEventListener("click",()=>{fitMap();wrap.scrollTo({left:0,top:0,behavior:"smooth"})});
wrap.addEventListener("pointerdown",e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:wrap.scrollLeft,top:wrap.scrollTop};wrap.classList.add("dragging")}else if(pointers.size===2){const p=[...pointers.values()];pinchStart={distance:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),zoom};drag=null;wrap.classList.remove("dragging")}});
wrap.addEventListener("pointermove",e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2&&pinchStart){const p=[...pointers.values()],d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),midX=(p[0].x+p[1].x)/2,midY=(p[0].y+p[1].y)/2,r=wrap.getBoundingClientRect();applyZoom(pinchStart.zoom*d/pinchStart.distance,midX-r.left,midY-r.top);e.preventDefault()}else if(drag&&drag.id===e.pointerId){wrap.scrollLeft=drag.left-(e.clientX-drag.x);wrap.scrollTop=drag.top-(e.clientY-drag.y);e.preventDefault()}});
function endPointer(e){pointers.delete(e.pointerId);if(pointers.size<2)pinchStart=null;if(pointers.size===0){drag=null;wrap.classList.remove("dragging")}}
wrap.addEventListener("pointerup",endPointer);wrap.addEventListener("pointercancel",endPointer);wrap.addEventListener("wheel",e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();const r=wrap.getBoundingClientRect();applyZoom(zoom*(e.deltaY<0?1.12:.89),e.clientX-r.left,e.clientY-r.top)}},{passive:false});
window.addEventListener("resize",()=>{const old=baseWidth;fitMap();if(old>0&&zoom!==1)applyZoom(zoom)});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")scheduleSave()});window.addEventListener("pagehide",()=>{if(world){world.simulation.lastSavedAt=new Date().toISOString();writeSave(world).catch(()=>{})}});
window.addEventListener("emergence:trees-changed",()=>{render();scheduleSave();updateMapInfo()});
window.addEventListener("emergence:ecology-changed",()=>{render();scheduleSave();updateMapInfo()});
window.addEventListener("emergence:construction-changed",()=>{render();scheduleSave();updateMapInfo()});
window.addEventListener("emergence:simulation-changed",()=>{render();scheduleSave();updateMapInfo()});
loadWorld().catch(err=>{statusEl.textContent="Could not open the island";stateEl.textContent="World load error";detailEl.textContent=err.message;console.error(err)});
})();