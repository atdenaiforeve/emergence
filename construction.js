/* EMERGENCE construction permits, reserved building plots and resource costs. */
(() => {
"use strict";
const SIZES={town_hall:{width:7,height:6},house:{width:4,height:4}};
const COSTS={town_hall:{wood:30,stone:20},house:{wood:15,stone:5}};
const ART={};
function buildingArt(type){if(!ART[type]){const img=new Image();img.src="./assets/buildings/"+type+".png";ART[type]=img;}return ART[type];}
function ensure(world){
 const sim=world.simulation;let changed=false;
 if(!sim.resources){sim.resources={wood:0,stone:0};changed=true}
 for(const key of ["wood","stone"])if(typeof sim.resources[key]!=="number"){sim.resources[key]=0;changed=true}
 if(!Array.isArray(sim.blueprints)){sim.blueprints=[];changed=true}
 if(!Array.isArray(sim.buildings)){sim.buildings=[];changed=true}
 if(!sim.buildingPermits){sim.buildingPermits={town_hall:{approved:true},house:{approved:true}};changed=true}
 for(const type of ["town_hall","house"])if(!sim.buildingPermits[type]){sim.buildingPermits[type]={approved:true};changed=true}
 return changed;
}
function people(world){return world.simulation.inhabitants||[]}
function sites(world){return [...(world.simulation.blueprints||[]),...(world.simulation.buildings||[])];}
function overlaps(a,b){return a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y}
function canPlace(world,type,ownerId,x,y){
 ensure(world);
 if(!SIZES[type])return {ok:false,reason:"unknown_building_type"};
 if(!people(world).some(p=>p.id===ownerId))return {ok:false,reason:"unknown_inhabitant"};
 if(!world.simulation.buildingPermits[type]?.approved)return {ok:false,reason:"permit_not_approved"};
 const existing=sites(world);
 if(type==="town_hall"&&existing.some(s=>s.type==="town_hall"))return {ok:false,reason:"town_hall_already_exists"};
 if(type==="house"&&existing.some(s=>s.type==="house"&&s.ownerId===ownerId))return {ok:false,reason:"inhabitant_already_has_house"};
 if(type==="house"&&!existing.some(s=>s.type==="town_hall"&&s.status==="complete"))return {ok:false,reason:"town_hall_required_first"};
 const {width,height}=SIZES[type],map=world.map;
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+width>map.width||y+height>map.height)return {ok:false,reason:"outside_map"};
 const plot={x,y,width,height};
 if(type==="town_hall"){const area=map.town_site;if(x<area.x||y<area.y||x+width>area.x+area.width||y+height>area.y+area.height)return {ok:false,reason:"town_hall_must_be_in_town_site"}}
 for(let ty=y;ty<y+height;ty++)for(let tx=x;tx<x+width;tx++)if(!["grass","dirt","sand"].includes(map.terrain[ty][tx]))return {ok:false,reason:"unsuitable_terrain"};
 if(existing.some(s=>overlaps(plot,s)))return {ok:false,reason:"plot_already_claimed"};
 for(const tree of world.trees||[])if(tree.state==="standing"&&tree.x>=x&&tree.x<x+width&&tree.y>=y&&tree.y<y+height)return {ok:false,reason:"trees_on_plot"};
 for(const bush of world.wildlife?.bushes||[])if(bush.x>=x&&bush.x<x+width&&bush.y>=y&&bush.y<y+height)return {ok:false,reason:"food_bush_on_plot"};
 return {ok:true,width,height,cost:{...COSTS[type]}};
}
function placeBlueprint(world,{type,ownerId,x,y}){
 const check=canPlace(world,type,ownerId,x,y);if(!check.ok)return check;
 const person=people(world).find(p=>p.id===ownerId);
 const bp={id:"blueprint_"+Date.now().toString(36)+"_"+ownerId,type,ownerId,ownerName:person.name||ownerId,x,y,width:check.width,height:check.height,status:"claimed",progress:0,cost:check.cost,createdAt:new Date().toISOString()};
 world.simulation.blueprints.push(bp);world.simulation.events=world.simulation.events||[];
 world.simulation.events.push({type:"building_plot_claimed",blueprintId:bp.id,buildingType:type,ownerId,x,y});
 window.dispatchEvent(new Event("emergence:construction-changed"));return {ok:true,blueprint:bp};
}
function workOnBlueprint(world,blueprintId,workerId,effort=1){
 if(!people(world).some(p=>p.id===workerId))return {ok:false,reason:"unknown_inhabitant"};
 const bp=(world.simulation.blueprints||[]).find(v=>v.id===blueprintId);if(!bp)return {ok:false,reason:"blueprint_missing"};
 if(!bp.materialsPaid){const r=world.simulation.resources,c=bp.cost;if(r.wood<c.wood||r.stone<c.stone)return {ok:false,reason:"not_enough_resources",required:{...c},available:{wood:r.wood,stone:r.stone}};r.wood-=c.wood;r.stone-=c.stone;bp.materialsPaid=true;bp.status="building"}
 bp.progress=Math.min(100,(bp.progress||0)+Math.max(.1,Math.min(10,Number(effort)||1)));
 if(bp.progress>=100){bp.status="complete";world.simulation.buildings.push({...bp,id:"building_"+bp.id.replace("blueprint_",""),status:"complete",completedAt:new Date().toISOString()});world.simulation.blueprints=world.simulation.blueprints.filter(v=>v.id!==blueprintId);world.simulation.events=world.simulation.events||[];world.simulation.events.push({type:"building_completed",buildingType:bp.type,ownerId:bp.ownerId,workerId})}
 window.dispatchEvent(new Event("emergence:construction-changed"));return {ok:true,progress:bp.progress,complete:bp.progress>=100};
}
function mineStone(world,workerId,x,y){
 if(!people(world).some(p=>p.id===workerId))return {ok:false,reason:"unknown_inhabitant"};
 if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=world.map.width||y>=world.map.height)return {ok:false,reason:"invalid_tile"};
 if(!["stone","mountain"].includes(world.map.terrain[y][x]))return {ok:false,reason:"no_stone_here"};
 world.simulation.resources.stone+=1;world.simulation.events=world.simulation.events||[];world.simulation.events.push({type:"stone_gathered",workerId,x,y,amount:1});window.dispatchEvent(new Event("emergence:construction-changed"));return {ok:true,stone:world.simulation.resources.stone};
}
function draw(ctx,world,tile){
 for(const s of sites(world)){
  const x=s.x*tile,y=s.y*tile,w=s.width*tile,h=s.height*tile;
  ctx.save();
  if(s.status==="complete"){
   const img=buildingArt(s.type);
   if(img.complete&&img.naturalWidth){
    const pad=2;
    ctx.drawImage(img,x+pad,y+pad,w-pad*2,h-pad*2);
   }else{
    ctx.fillStyle="rgba(65,150,104,.18)";ctx.fillRect(x,y,w,h);
    ctx.strokeStyle="#83c99b";ctx.lineWidth=2;ctx.strokeRect(x+1,y+1,w-2,h-2);
   }
   ctx.font="bold 10px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
   const label=s.type==="town_hall"?"TOWN HALL": "HOUSE";
   const tw=ctx.measureText(label).width+10;
   ctx.fillStyle="rgba(13,25,20,.88)";ctx.fillRect(x+w/2-tw/2,y+h-17,tw,14);
   ctx.fillStyle="#f5efd8";ctx.fillText(label,x+w/2,y+h-10);
  }else{
   ctx.fillStyle="rgba(225,194,103,.12)";ctx.fillRect(x,y,w,h);
   ctx.strokeStyle="#f0d27c";ctx.lineWidth=2;ctx.setLineDash([8,5]);ctx.strokeRect(x+1,y+1,w-2,h-2);ctx.setLineDash([]);
   ctx.font="bold 11px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
   const label=(s.type==="town_hall"?"TOWN HALL":"HOUSE")+" · "+(s.ownerName||s.ownerId),tw=ctx.measureText(label).width+10;
   ctx.fillStyle="rgba(13,25,20,.88)";ctx.fillRect(x+w/2-tw/2,y+h/2-8,tw,16);
   ctx.fillStyle="#f5efd8";ctx.fillText(label,x+w/2,y+h/2);
   if(s.progress>0){ctx.fillStyle="#15221c";ctx.fillRect(x+5,y+h-9,w-10,4);ctx.fillStyle="#d8bd72";ctx.fillRect(x+5,y+h-9,(w-10)*s.progress/100)}
  }
  ctx.restore();
 }
}
window.EmergenceConstruction={ensure,canPlace,placeBlueprint,workOnBlueprint,mineStone,draw,sizes:SIZES,costs:COSTS};
})();