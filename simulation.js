/* EMERGENCE autonomous inhabitants: local world actions + Cloudflare AI decisions. */
(() => {
"use strict";
const AI_ENDPOINT="https://emergence-core.pagey101212.workers.dev/api/sim/decision";
let world=null,timer=null,busy=false,turn=0,delay=7000,log=[];
const $=id=>document.getElementById(id);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const people=()=>world?.simulation?.inhabitants||[];
const terrain=(x,y)=>world.map.terrain[y]?.[x]||"water";
const walkable=(x,y)=>x>=0&&y>=0&&x<world.map.width&&y<world.map.height&&!["water","mountain","snow"].includes(terrain(x,y));
function nearest(list,p){return [...(list||[])].filter(v=>Number.isFinite(v.x)&&Number.isFinite(v.y)).sort((a,b)=>distance(p,a)-distance(p,b))[0]||null}
function pathTo(start,target){
 const sx=Math.round(start.x),sy=Math.round(start.y),tx=Math.round(target.x),ty=Math.round(target.y);
 if(sx===tx&&sy===ty)return [];
 const key=(x,y)=>x+","+y,queue=[[sx,sy]],came=new Map([[key(sx,sy),null]]);let found=false;
 for(let i=0;i<queue.length&&i<5000;i++){const [x,y]=queue[i];if(x===tx&&y===ty){found=true;break}
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){const nx=x+dx,ny=y+dy,k=key(nx,ny);if(!walkable(nx,ny)||came.has(k))continue;came.set(k,key(x,y));queue.push([nx,ny])}
 }
 if(!found)return null;const route=[];let k=key(tx,ty);while(k&&k!==key(sx,sy)){const [x,y]=k.split(",").map(Number);route.push({x,y});k=came.get(k)}return route.reverse();
}
function moveToward(p,target){
 if(!target||!Number.isFinite(target.x)||!Number.isFinite(target.y))return false;
 const route=pathTo(p,target);if(!route||!route.length)return false;
 const next=route[0],dx=next.x-p.x,dy=next.y-p.y;
 p.direction=Math.abs(dx)>Math.abs(dy)?(dx>0?"east":"west"):(dy>0?"south":"north");
 p.x=next.x;p.y=next.y;p.animation="walk";p.state="walking";
 setTimeout(()=>{if(p.animation==="walk"){p.animation="idle";p.state="idle"}},650);
 return true;
}
function nearestShore(p){
 const options=[];for(let y=Math.max(1,p.y-14);y<Math.min(world.map.height-1,p.y+15);y++)for(let x=Math.max(1,p.x-14);x<Math.min(world.map.width-1,p.x+15);x++){
  if(!walkable(x,y))continue;let shore=false;for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]])if(terrain(x+dx,y+dy)==="water")shore=true;if(shore)options.push({x,y});
 }return nearest(options,p);
}
function stoneTargets(p){
 const out=[];for(let y=Math.max(0,p.y-10);y<=Math.min(world.map.height-1,p.y+10);y++)for(let x=Math.max(0,p.x-10);x<=Math.min(world.map.width-1,p.x+10);x++)if(terrain(x,y)==="stone")out.push({id:"stone_"+x+"_"+y,x,y});return out.sort((a,b)=>distance(p,a)-distance(p,b)).slice(0,6);
}
function findBuildSite(p,type){
 const area=world.map.town_site;if(!area)return null;
 const size=window.EmergenceConstruction.sizes[type];if(!size)return null;
 for(let y=area.y;y<=area.y+area.height-size.height;y++)for(let x=area.x;x<=area.x+area.width-size.width;x++){const c=window.EmergenceConstruction.canPlace(world,type,p.id,x,y);if(c.ok)return {x,y,type}}
 return null;
}
function nearbyFor(p){
 const within=(arr,r=12)=>[...(arr||[])].filter(v=>distance(p,v)<=r).sort((a,b)=>distance(p,a)-distance(p,b)).slice(0,6).map(v=>({id:v.id,x:v.x,y:v.y,kind:v.kind||v.species,berries:v.berries,state:v.state}));
 const hall=(world.simulation.buildings||[]).some(b=>b.type==="town_hall"&&b.status==="complete");
 const ownsHouse=[...(world.simulation.buildings||[]),...(world.simulation.blueprints||[])].some(b=>b.type==="house"&&b.ownerId===p.id);
 const buildType=!hall?"town_hall":!ownsHouse?"house":null;
 const blueprints=(world.simulation.blueprints||[]).map(b=>({id:b.id,type:b.type,ownerId:b.ownerId,x:b.x,y:b.y,progress:b.progress,status:b.status,materialsPaid:!!b.materialsPaid}));
 return {berries:within(world.wildlife?.bushes),trees:within((world.trees||[]).filter(t=>t.state==="standing")),deer:within((world.wildlife?.deer||[]).filter(d=>d.state==="alive")),people:people().filter(q=>q.id!==p.id&&distance(p,q)<=12).map(q=>({id:q.id,name:q.name,x:q.x,y:q.y})),stone:stoneTargets(p),water:nearestShore(p),resources:world.simulation.resources||{wood:0,stone:0},blueprints,buildingSite:buildType?findBuildSite(p,buildType):null,hasTownHall:hall};
}
async function askAI(p,nearby){
 const clock=world.simulation.worldClock||{elapsedMinutes:0};const hour=Math.floor((clock.elapsedMinutes%1440)/60);
 const body={day:world.simulation.day||1,time:hour<5?"night":hour<11?"morning":hour<17?"afternoon":"evening",person:{...p,ageYears:p.ageYears},nearby,memories:(p.memories||[]).slice(-8)};
 const response=await fetch(AI_ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 if(!response.ok)throw new Error("AI service returned "+response.status);
 const data=await response.json();if(!data.decision)throw new Error("AI did not return a decision");return data.decision;
}
function fallback(p,n){
 if((p.thirst??100)<55&&n.water)return {action:"drink",thought:"I need to find fresh water."};
 if((p.hunger??100)<45&&((p.inventory?.berries||0)+(p.inventory?.meat||0)>0))return {action:"eat",food:(p.inventory?.berries||0)>0?"berries":"meat",thought:"I should eat before I get weaker."};
 if((p.hunger??100)<72&&n.berries.length)return {action:"forage",targetId:n.berries[0].id,thought:"I should look for something to eat."};
 if((n.resources?.wood||0)<30&&n.trees.length)return {action:"chop",targetId:n.trees[0].id,thought:"Wood could be useful for shelter."};
 if((n.resources?.stone||0)<20&&n.stone.length)return {action:"mine",targetId:n.stone[0].id,thought:"Stone may be useful for the settlement."};
 if(n.buildingSite&&((n.resources?.wood||0)>=(n.buildingSite.type==="town_hall"?30:15))&&((n.resources?.stone||0)>=(n.buildingSite.type==="town_hall"?20:5)))return {action:"build",thought:"I think it is time to build a shared place."};
 if(n.people.length)return {action:"talk",otherId:n.people[0].id,thought:"I could speak with someone nearby."};
 return {action:"explore",targetX:Math.min(world.map.width-2,Math.max(1,p.x+(Math.random()>.5?3:-3))),targetY:Math.min(world.map.height-2,Math.max(1,p.y+(Math.random()>.5?3:-3))),thought:"I want to explore this island."};
}
function record(p,decision){
 p.memories=Array.isArray(p.memories)?p.memories:[];p.memories.push({day:world.simulation.day||1,turn:world.simulation.autonomy.turn,text:String(decision.memory||decision.thought||"I considered what to do next.").slice(0,220)});p.memories=p.memories.slice(-30);
 if(decision.trait){p.traits=Array.isArray(p.traits)?p.traits:[];const trait=String(decision.trait).slice(0,60);if(!p.traits.includes(trait))p.traits.push(trait);p.traits=p.traits.slice(0,8);p.personality="Emerging traits: "+p.traits.join(", ")}
 world.simulation.events=world.simulation.events||[];world.simulation.events.push({type:"inhabitant_decision",inhabitantId:p.id,action:decision.action,thought:decision.thought||"",day:world.simulation.day||1,turn:world.simulation.autonomy.turn});
}
function doAction(p,d,n){
 const action=d.action||"explore",msg=String(d.thought||"").slice(0,180);let result="";
 if(action==="eat"){
  const food=["berries","meat"].includes(d.food)?d.food:((p.inventory?.berries||0)>0?"berries":"meat");
  const r=window.EmergenceEcology.eat(world,p.id,food,1);result=r.ok?"ate "+food:r.reason;
 }else if(action==="forage"){
  const target=(world.wildlife?.bushes||[]).find(x=>x.id===d.targetId&&x.berries>0)||nearest((world.wildlife?.bushes||[]).filter(x=>x.berries>0),p);
  if(!target)result="no ripe berries nearby";else if(distance(p,target)>1.5){moveToward(p,target);result="walking to berry bush"}else{const r=window.EmergenceEcology.forage(world,target.id,p.id,2);result=r.ok?"gathered "+r.berries+" berries":r.reason}
 }else if(action==="drink"){
  const target=n.water;if(!target)result="could not find a safe water access";else if(distance(p,target)>1.5){moveToward(p,target);result="walking to fresh water"}else{p.thirst=Math.min(100,(p.thirst??100)+42);result="drank fresh water"}
 }else if(action==="chop"){
  const target=(world.trees||[]).find(x=>x.id===d.targetId&&x.state==="standing")||nearest((world.trees||[]).filter(x=>x.state==="standing"),p);
  if(!target)result="no standing trees found";else if(distance(p,target)>1.5){moveToward(p,target);result="walking to a tree"}else{const r=window.EmergenceTrees.chop(world,target.id,p.id,1);result=r.felled?"felled a tree and collected "+r.wood+" wood": "chopped a tree"}
 }else if(action==="mine"){
  const target=n.stone.find(x=>x.id===d.targetId)||n.stone[0];if(!target)result="no stone nearby";else if(distance(p,target)>1.5){moveToward(p,target);result="walking to stone"}else{const r=window.EmergenceConstruction.mineStone(world,p.id,target.x,target.y);result=r.ok?"collected stone":"could not mine stone"}
 }else if(action==="talk"){
  const target=people().find(x=>x.id===d.otherId&&x.id!==p.id)||nearest(people().filter(x=>x.id!==p.id),p);
  if(!target)result="no one nearby to talk to";else if(distance(p,target)>1.5){moveToward(p,target);result="walking over to "+target.name}else{target.memories=Array.isArray(target.memories)?target.memories:[];target.memories.push({day:world.simulation.day||1,text:p.name+" spoke with me: "+msg});target.memories=target.memories.slice(-30);world.simulation.events.push({type:"conversation",from:p.id,to:target.id,text:msg,day:world.simulation.day||1});result="spoke with "+target.name}
 }else if(action==="rest"){
  p.energy=Math.min(100,(p.energy??70)+28);p.animation="idle";p.state="resting";result="rested";
 }else if(action==="build"){
  let bp=(world.simulation.blueprints||[]).find(v=>v.ownerId===p.id)||(world.simulation.blueprints||[])[0];
  if(bp){const r=window.EmergenceConstruction.workOnBlueprint(world,bp.id,p.id,10);result=r.ok?(r.complete?"completed "+bp.type:"worked on "+bp.type+" ("+Math.round(r.progress)+"%)"):r.reason}
  else if(!n.buildingSite)result="no legal building plot is available";
  else{const r=window.EmergenceConstruction.placeBlueprint(world,{type:n.buildingSite.type,ownerId:p.id,x:n.buildingSite.x,y:n.buildingSite.y});if(r.ok){const work=window.EmergenceConstruction.workOnBlueprint(world,r.blueprint.id,p.id,10);result=work.ok?"claimed and started "+n.buildingSite.type:work.reason}else result=r.reason}
 }else{
  let target={x:Number.isFinite(d.targetX)?d.targetX:p.x+(Math.random()>.5?4:-4),y:Number.isFinite(d.targetY)?d.targetY:p.y+(Math.random()>.5?4:-4)};
  target.x=Math.max(1,Math.min(world.map.width-2,target.x));target.y=Math.max(1,Math.min(world.map.height-2,target.y));
  if(!walkable(target.x,target.y)){const options=[];for(let y=Math.max(1,target.y-4);y<=Math.min(world.map.height-2,target.y+4);y++)for(let x=Math.max(1,target.x-4);x<=Math.min(world.map.width-2,target.x+4);x++)if(walkable(x,y))options.push({x,y});target=nearest(options,p)||p}
  if(distance(p,target)<1)result="looked around";else{moveToward(p,target);result="explored the island"}
 }
 return {action,result,thought:msg};
}
async function oneTurn(){
 if(!world||busy)return;
 const active=people().filter(p=>!p.paused);
 if(!active.length){setStatus("All inhabitants are paused.");return}
 busy=true;
 try{
  const sim=world.simulation;sim.autonomy=sim.autonomy||{running:false,turn:0};
  const p=active[turn%active.length];turn++;sim.autonomy.turn=(sim.autonomy.turn||0)+1;
  p.hunger=Math.max(0,(p.hunger??100)-.22);p.thirst=Math.max(0,(p.thirst??100)-.32);p.energy=Math.max(0,(p.energy??75)-.12);
  const nearby=nearbyFor(p);let decision,source="Cloudflare AI";
  try{decision=await askAI(p,nearby)}catch(e){console.warn("EMERGENCE AI fallback:",e);decision=fallback(p,nearby);source="local fallback"}
  record(p,decision);const outcome=doAction(p,decision,nearby);const line=p.name+": "+(outcome.thought||"")+" ["+outcome.result+"]";
  addLog(line,source);window.dispatchEvent(new Event("emergence:simulation-changed"));
  updateStatus((timer?"Running":"Paused")+" · turn "+sim.autonomy.turn+" · "+source);
 }catch(e){console.error("EMERGENCE simulation turn failed:",e);addLog("Simulation turn failed: "+String(e.message||e),"local error");if(timer){clearInterval(timer);timer=null}if(world?.simulation?.autonomy)world.simulation.autonomy.running=false;setStatus("Simulation paused after an error.")}
 finally{busy=false}
}
function addLog(line,source){log.unshift({line,source});log=log.slice(0,10);const box=$("simulation-log");if(!box)return;box.replaceChildren();for(const item of log){const row=document.createElement("div");row.className="simulation-log-entry";const main=document.createElement("span");main.textContent=item.line;const tag=document.createElement("small");tag.textContent=item.source;row.append(main,tag);box.append(row)}}
function setStatus(value){const el=$("simulation-status");if(el)el.textContent=value}
function updateStatus(value){setStatus(value+" · Day "+(world?.simulation?.day||1))}
function start(){if(timer||!world)return;world.simulation.autonomy=world.simulation.autonomy||{turn:0};world.simulation.autonomy.running=true;oneTurn();timer=setInterval(oneTurn,delay);setStatus("Running · one inhabitant turn every "+(delay/1000)+"s");window.dispatchEvent(new Event("emergence:simulation-changed"))}
function pause(){if(timer){clearInterval(timer);timer=null}if(world?.simulation?.autonomy)world.simulation.autonomy.running=false;setStatus("Paused · Day "+(world?.simulation?.day||1));window.dispatchEvent(new Event("emergence:simulation-changed"))}
function setSpeed(value){delay=Math.max(2500,Math.min(20000,Number(value)||7000));if(timer){pause();start()}}
function attach(target){world=target;world.simulation.autonomy=world.simulation.autonomy||{running:false,turn:0};turn=world.simulation.autonomy.turn||0;world.simulation.autonomy.running=false;const startBtn=$("simulation-start"),pauseBtn=$("simulation-pause"),stepBtn=$("simulation-step"),speed=$("simulation-speed");if(startBtn)startBtn.addEventListener("click",start);if(pauseBtn)pauseBtn.addEventListener("click",pause);if(stepBtn)stepBtn.addEventListener("click",oneTurn);if(speed)speed.addEventListener("change",()=>setSpeed(speed.value));setStatus("Paused · ready to begin · Day "+(world.simulation.day||1))}
window.EmergenceSimulation={attach,start,pause,step:oneTurn};
})();