(() => {
"use strict";
const DB_NAME="emergence-permanent-world";
const STORE="worlds";
const WORLD_KEY="world-001";
const MAP_URL="./world/first_island.json";
const statusEl=document.getElementById("save-status");
const detailEl=document.getElementById("save-detail");
const stateEl=document.getElementById("world-state");
const canvas=document.getElementById("map");
const ctx=canvas.getContext("2d");
let world=null, db=null, saveTimer=null;
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function readSave(){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readonly");const req=tx.objectStore(STORE).get(WORLD_KEY);req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error)})}
function writeSave(value){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(value,WORLD_KEY);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}
async function loadWorld(){
 db=await openDB();
 const saved=await readSave();
 if(saved && saved.map && saved.map.format==="emergence.tilemap.v1"){
   world=saved; statusEl.textContent="Loaded your saved island";stateEl.textContent="Continuing saved world";detailEl.textContent="Your island and local world state were restored from this device.";
 }else{
   const response=await fetch(MAP_URL,{cache:"no-store"});if(!response.ok)throw new Error("Could not load the permanent island map.");const map=await response.json();
   world={schema:"emergence.local-save.v1",worldId:WORLD_KEY,map,simulation:{createdAt:new Date().toISOString(),lastSavedAt:new Date().toISOString(),day:1,elapsedSeconds:0,inhabitants:[],buildings:[],events:[]}};
   await writeSave(world);statusEl.textContent="Permanent island saved to this device";stateEl.textContent="First save created";detailEl.textContent="The original island has been saved locally. Next time, this exact world will load instead of being regenerated.";
 }
 render();updateMapInfo();
}
function updateMapInfo(){document.getElementById("map-size").textContent=world.map.width+" × "+world.map.height+" tiles · "+(world.map.width*world.map.tile_size_px)+" px";document.getElementById("town-info").textContent="Reserved town meadow · capacity target "+world.map.town_site.capacity_target}
function render(){
 const m=world.map,w=m.width,h=m.height,t=m.tile_size_px;canvas.width=w*t;canvas.height=h*t;
 const palette={water:"#28617a",grass:"#71934c",dirt:"#9a7049",sand:"#d4bd7d",stone:"#777c78",mountain:"#77766c",snow:"#e2e8e4",mud:"#6c5944"};
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const type=m.terrain[y][x];ctx.fillStyle=palette[type]||"#777";ctx.fillRect(x*t,y*t,t,t);const v=m.variation?.[y]?.[x]||1;const shade=(v%4)*.035;ctx.fillStyle="rgba(0,0,0,"+shade+")";ctx.fillRect(x*t,y*t,t,t)}
 // Load tile artwork over the terrain colour map.
 const imageCache=new Map();
 const drawImages=async()=>{const needed=new Set(m.terrain.flat().filter(x=>x!=="water"));for(const type of needed){const path="./assets/terrain/"+type+"/"+type+"_01.png";try{let img=imageCache.get(path);if(!img){img=new Image();img.src=path;await img.decode();imageCache.set(path,img)}for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(m.terrain[y][x]===type)ctx.drawImage(img,x*t,y*t,t,t)}catch(e){/* Keep readable terrain colours if a tile image cannot load. */}}};
 drawImages().then(()=>{if(world.map.town_site){const a=world.map.town_site;ctx.strokeStyle="#f3e6a1";ctx.lineWidth=3;ctx.setLineDash([10,7]);ctx.strokeRect(a.x*t,a.y*t,a.width*t,a.height*t);ctx.setLineDash([])}});
}
function scheduleSave(){clearTimeout(saveTimer);saveTimer=setTimeout(async()=>{if(!world)return;world.simulation.lastSavedAt=new Date().toISOString();try{await writeSave(world);statusEl.textContent="All changes saved on this device"}catch(e){statusEl.textContent="Local save unavailable";detailEl.textContent="Your browser may be blocking local storage. Do not clear this site's data.";console.error(e)}},250)}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")scheduleSave()});
window.addEventListener("pagehide",()=>{if(world){world.simulation.lastSavedAt=new Date().toISOString();writeSave(world).catch(()=>{})}});
loadWorld().catch(err=>{statusEl.textContent="Could not open the island";stateEl.textContent="World load error";detailEl.textContent=err.message;console.error(err)});
})();