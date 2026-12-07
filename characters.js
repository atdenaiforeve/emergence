/* EMERGENCE character sprite library. Body sprites remain separate from clothing layers. */
(() => {
"use strict";
const manifestUrl="./assets/characters/manifest.json";
let manifestPromise=null;
const images=new Map();
async function manifest(){if(!manifestPromise)manifestPromise=fetch(manifestUrl).then(r=>{if(!r.ok)throw new Error("Character manifest could not be loaded");return r.json()});return manifestPromise}
async function load(id){const data=await manifest(),person=data.characters.find(c=>c.id===id);if(!person)throw new Error("Unknown character: "+id);if(!images.has(id)){const img=new Image();images.set(id,new Promise((resolve,reject)=>{img.onload=()=>resolve(img);img.onerror=reject;img.src=person.bodySprite}))}return {person,image:await images.get(id),manifest:data}}
async function preload(){const data=await manifest();await Promise.all(data.characters.map(p=>load(p.id)));return data}
function drawLoaded(ctx,id,direction,frame,x,y,scale=1){const personImage=images.get(id);if(!personImage)return false;const imgReady=personImage;return imgReady.then(img=>{const dirs=["south","west","east","north"],row=Math.max(0,dirs.indexOf(direction)),col=((frame%4)+4)%4;ctx.imageSmoothingEnabled=false;ctx.drawImage(img,col*32,row*48,32,48,x,y,32*scale,48*scale);return true})}
function frameAt(animation,elapsedMs){const frames=animation==="walk"?[0,1,2,3]:[0,2];const fps=animation==="walk"?8:2;return frames[Math.floor(elapsedMs/1000*fps)%frames.length]}
window.EmergenceCharacters={manifest,load,preload,drawLoaded,frameAt};
})();