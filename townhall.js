/* EMERGENCE Town Hall: named, persistent text conversations. */
(() => {
"use strict";
const ENDPOINT="https://emergence-core.pageyn101212.workers.dev/api/sim/chat";
const $=id=>document.getElementById(id);let world=null,selected=null,busy=false;
const status=value=>{const el=$("townhall-status");if(el)el.textContent=value};
function showMessages(messages){const box=$("townhall-messages");box.replaceChildren();if(!messages.length){const p=document.createElement("p");p.className="ecology-note";p.textContent="No messages yet. Start the conversation below.";box.append(p);return}
 for(const m of messages){const row=document.createElement("div");row.className="townhall-message"+(m.speaker==="Creator"?" creator":"");const head=document.createElement("strong");head.textContent=(m.speaker||"Inhabitant")+"  →  "+(m.directedTo|| (m.speaker==="Creator"?"Inhabitant":"You"));const body=document.createElement("p");body.textContent=m.text||"";row.append(head,body);box.append(row)}box.scrollTop=box.scrollHeight}
async function request(url,options){const r=await fetch(url,options);let d={};try{d=await r.json()}catch(e){}if(!r.ok)throw Error(d.error||"Town Hall connection failed.");return d}
async function loadConversation(){if(!selected)return;status("Loading conversation…");try{const d=await request(ENDPOINT+"?id="+encodeURIComponent(selected));showMessages(d.messages||[]);status("Connected · conversation saved")}catch(e){status(e.message)}}
function attach(target){world=target;const select=$("townhall-person"),input=$("townhall-input"),send=$("townhall-send");if(!select||select.dataset.ready)return;select.dataset.ready="1";select.replaceChildren();for(const p of world.simulation.inhabitants||[]){const o=document.createElement("option");o.value=p.id;o.textContent=p.name||p.id;select.append(o)}if(!select.options.length){status("No inhabitants found");return}
 selected=select.value;select.disabled=false;input.disabled=false;send.disabled=false;const route=$("townhall-route");const updateRoute=()=>{const p=(world.simulation.inhabitants||[]).find(x=>x.id===selected);if(route)route.textContent="From: You  ·  To: "+(p?.name||"—")};updateRoute();
 select.addEventListener("change",()=>{selected=select.value;updateRoute();loadConversation()});
 $("townhall-form").addEventListener("submit",async e=>{e.preventDefault();if(busy||!selected)return;const message=input.value.trim();if(!message)return;const p=(world.simulation.inhabitants||[]).find(x=>x.id===selected);busy=true;send.disabled=true;input.disabled=true;status("Waiting for "+(p?.name||"inhabitant")+"…");try{await request(ENDPOINT,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:selected,name:p?.name||"Resident",message})});input.value="";await loadConversation()}catch(err){status(err.message)}finally{busy=false;send.disabled=false;input.disabled=false;input.focus()}});
 loadConversation()}
window.addEventListener("emergence:world-ready",()=>{if(window.EmergenceWorld)attach(window.EmergenceWorld)});if(window.EmergenceWorld)attach(window.EmergenceWorld);
})();