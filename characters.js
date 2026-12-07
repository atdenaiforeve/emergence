/* EMERGENCE character sprite library. Body sprites are independent from clothing. */
(() => {
"use strict";
const manifestUrl="./assets/characters/manifest.json";
let manifestPromise=null;
const images=new Map();
async function manifest(){if(!manifestPromise)manifestPromise=fetch(manifestUrl).then(r=>{if(!r.ok)throw new Error("Character manifest could not be loaded");return r.json()});return manifestPromise}
async function load(id){const data=await manifest(),person=data.characters.find(c=>c.id===id);if(!person)throw new Error("Unknown character: "+id);if(!images.has(id)){const img=new Image();img.src=person.bodySprite;images.set(id,new Promise((resolve,reject)=>{img.onload=()=>resolve(img);img.onerror=reject}))}return {person,image:await images.get(id),manifest:data}}
async function draw(ctx,id,direction,frame,x,y,scale=1){const {image,manifest}=await load(id);const dirs=manifest.directions;const row=Math.max(0,dirs.indexOf(direction));const col=((frame%manifest.framesPerDirection)+manifest.framesPerDirection)%manifest.framesPerDirection;ctx.imageSmoothingEnabled=false;ctx.drawImage(image,col*manifest.frameWidth,row*manifest.frameHeight,manifest.frameWidth,manifest.frameHeight,x,y,manifest.frameWidth*scale,manifest.frameHeight*scale)}
function frameAt(animation,elapsedMs){const frames=animation==="walk"?[0,1,2,3]:[0,2];const fps=animation==="walk"?8:2;return frames[Math.floor(elapsedMs/1000*fps)%frames.length]}
window.EmergenceCharacters={manifest,load,draw,frameAt};
})();