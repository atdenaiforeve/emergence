/* Persistent tree resources and human-operated forestry rules for EMERGENCE. */
(() => {
"use strict";
const assetBase="./assets/trees/";
const images={};
function image(name){if(!images[name]){const img=new Image();img.src=assetBase+name+".svg";images[name]=img}return images[name]}
function draw(ctx,trees,tileSize){
 if(!Array.isArray(trees))return;
 const sorted=[...trees].filter(t=>t.state!=="removed").sort((a,b)=>a.y-b.y);
 for(const tree of sorted){const img=image(tree.state==="standing"?tree.species:"stump");if(!img.complete||!img.naturalWidth){img.onload=()=>draw(ctx,trees,tileSize);continue}
 const x=tree.x*tileSize+tileSize/2-32,y=tree.y*tileSize+tileSize/2-64;
 ctx.drawImage(img,x,y,64,80);
 if(tree.state==="standing"&&tree.chopProgress>0){ctx.fillStyle="#20251f";ctx.fillRect(x+13,y-7,38,4);ctx.fillStyle="#d5b66c";ctx.fillRect(x+13,y-7,38*(tree.chopProgress/tree.maxHealth),4)}
 }
}
function getWorkTarget(world){return (world.trees||[]).find(t=>t.state==="standing")||null}
function chop(world,treeId,workerId,effort=1){
 const worker=(world.simulation?.inhabitants||[]).find(h=>h.id===workerId);
 if(!worker)throw new Error("Only a registered human inhabitant can chop trees.");
 const tree=(world.trees||[]).find(t=>t.id===treeId);
 if(!tree||tree.state!=="standing")return {ok:false,reason:"tree_unavailable"};
 const amount=Math.max(0.1,Math.min(1,Number(effort)||1));
 tree.chopProgress=Math.min(tree.maxHealth,tree.chopProgress+amount);
 if(tree.chopProgress>=tree.maxHealth){
  tree.state="stump";
  const resources=world.simulation.resources||(world.simulation.resources={});
  resources.wood=(resources.wood||0)+tree.woodYield;
  world.simulation.events=world.simulation.events||[];world.simulation.events.push({type:"tree_felled",treeId:tree.id,workerId,wood:tree.woodYield,at:new Date().toISOString()});
  window.dispatchEvent(new Event("emergence:trees-changed"));
  return {ok:true,felled:true,wood:tree.woodYield};
 }
 window.dispatchEvent(new Event("emergence:trees-changed"));
 return {ok:true,felled:false,remaining:tree.maxHealth-tree.chopProgress};
}
window.EmergenceTrees={draw,getWorkTarget,chop};
})();