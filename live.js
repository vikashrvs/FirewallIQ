"use strict";
const $=s=>document.querySelector(s);
let paused=false, active=false, crossings=0, threshold=100, lastStatus="";
let generation=0, source="",device="", frames=[],step=0,timer,latest=null;
const simulation=()=>source==="Windows"||source==="Linux";
const samples=[];
const fmt=n=>n==null?"—":(n/1024).toLocaleString("en-US",{maximumFractionDigits:2});
const log=(message,warn=false)=>{
  const row=document.createElement("li");
  row.textContent=new Date().toLocaleTimeString()+"  ·  "+message;
  if(warn)row.className="warn";
  $("#log").prepend(row);
  if($("#log").children.length>30)$("#log").lastChild.remove();
};
function draw(){
  const canvas=$("#plot"), dpr=window.devicePixelRatio||1;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  canvas.width=w*dpr;canvas.height=h*dpr;
  const ctx=canvas.getContext("2d");
  ctx.scale(dpr,dpr);
  const peak=Math.max(1024,...samples.map(s=>Math.max(s.rx,s.tx)));
  $("#scale").textContent="Scale 0–"+fmt(peak)+" KiB/s";
  ctx.strokeStyle="#293e4f";ctx.lineWidth=1;
  for(let i=0;i<=12;i++){
    ctx.beginPath();ctx.moveTo(i*w/12,8);ctx.lineTo(i*w/12,h-8);ctx.stroke();
    if(i%3===0){const y=8+i*(h-16)/12;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
  }
  for(const key of ["rx","tx"]){
    ctx.strokeStyle=key==="rx"?"#57efbd":"#67dafa";
    ctx.lineWidth=2;ctx.setLineDash(key==="tx"?[6,5]:[]);
    let prior=null;
    ctx.beginPath();
    for(const s of samples){
      if(s[key]==null){prior=null;continue}
      const x=simulation()?w*s.index/7:w*(1-(samples.at(-1).t-s.t)/120000),y=h-8-(h-16)*s[key]/peak;
      if(!prior||s.t-prior>6000)ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
      prior=s.t;
    }
    ctx.stroke();
  }
}
function present(data){
  const {rx,tx,status,count,rows}=data;
  $("#adapter").textContent=data.adapter+" · "+status;
  $("#updated").textContent=data.time?"Sampled "+new Date(data.time).toLocaleTimeString():"No current sample";
  $("#rx").textContent=fmt(rx);$("#tx").textContent=fmt(tx);
  $("#count").textContent=count??"—";
  latest=data;
  renderRows();
  const t=Date.now();
  samples.push({t,rx,tx,index:step-1});
  while(!simulation() && samples.length && t-samples[0].t>120000)samples.shift();
  draw();
  if(!simulation() && lastStatus!==status){log("Adapter "+status,status!=="up");lastStatus=status}
  const rate=rx==null||tx==null?null:(rx+tx)/1024;
  $("#notice").textContent=status!=="up"?"No live data. Check the local monitor and adapter.":rate==null?"Waiting for two valid counter readings.":rate===0?"No traffic counted this interval. This does not establish that the VMs are idle.":"Adapter totals include all protocols. They are not per-application bandwidth.";
  if(rate!=null){
    if(rate>=threshold&&!active){crossings++;log("Threshold reached · "+rate.toFixed(2)+" KiB/s at limit "+threshold,true)}
    if(rate<threshold&&active)log("Rate below threshold");
    active=rate>=threshold;
  }
  $("#events").textContent=crossings;
  $("#rule").classList.toggle("warn",active||rate==null);
  $("#rule").textContent=threshold+" KiB/s · "+(rate==null?"Waiting for data":active?"Threshold reached":"Below threshold");
}
function renderRows(){
  if(!latest)return;
  const {rows,count,synthetic}=latest;
  const body=$("#records tbody");
  body.replaceChildren();
  const term=$("#find").value.trim().toLowerCase();
  const keys=["app","protocol","local","peer","remote","state"];
  for(const item of rows){
    if(!keys.some(k=>String(item[k]).toLowerCase().includes(term)))continue;
    const tr=body.insertRow();
    for(const k of keys)tr.insertCell().textContent=item[k];
  }
  if(!body.rows.length){
    const cell=body.insertRow().insertCell();cell.colSpan=6;
    cell.textContent=count===null?"Connection table unavailable.":rows.length?"No matches.":"No connected peers observed.";
  }
  $("#visibility").textContent=synthetic?"Illustrative host flow. No packets sent.":(count>100?"Showing the first 100 rows. ":"")+"Host connections with recorded peers only. Short connections, unconnected UDP and direct VM traffic may be missing.";
}
$("#find").oninput=renderRows;
async function get(path){
  const response=await fetch(path,{headers:{"X-NetSentinel":"local"},cache:"no-store",signal:AbortSignal.timeout(4500)});
  if(!response.ok)throw Error();
  return response.json();
}
async function devices(){
  try{
    const data=await get("/adapters");
    const menu=$("#device");
    menu.replaceChildren();
    for(const name of data.names)menu.add(new Option(name,name));
    if(data.names.includes("Wi-Fi"))menu.value="Wi-Fi";
    if(!data.names.length)menu.add(new Option("No active adapter",""));
    $("#capture").disabled=!menu.value;
  }catch{
    $("#device").replaceChildren(new Option("Unavailable",""));
    $("#capture").disabled=true;
  }
}
function begin(mode){
  clearTimeout(timer);generation++;
  source=mode;paused=false;active=false;crossings=0;lastStatus="";step=0;frames=[];latest=null;
  samples.length=0;draw();
  $("#find").value="";$("#records tbody").replaceChildren();$("#log").replaceChildren();
  for(const id of ["rx","tx","count","adapter","updated"])$("#"+id).textContent="—";
  for(const id of ["visibility","notice","rule"])$("#"+id).textContent="";
  $("#events").textContent="0";$("#pause").disabled=false;$("#pause").textContent="Pause";
  $("#mode").textContent=simulation()?source+" · Synthetic":"Live · Host";
  $("#message").textContent="Loading…";
  $(".matrix .caps").textContent=simulation()?"8 steps":"Last 2 min";
  $(".matrix > .caps span:first-child").textContent=simulation()?"Step 1":"−120 s";
  $(".matrix > .caps span:nth-child(2)").textContent=simulation()?"":"−60 s";
  $(".matrix > .caps span:last-child").textContent=simulation()?"Step 8":"Latest";
  poll(generation);
}
async function poll(id){
  if(paused||id!==generation)return;
  try{
    if(simulation()){
      if(!frames.length){
        const result=await get("/simulation?os="+source);
        if(id!==generation||paused)return;
        frames=result;
      }
      const data=frames[step++];
      present(data);
      $("#updated").textContent="Step "+step+" of "+frames.length;
      $("#message").textContent=data.event;
      $("#notice").textContent="Synthetic rates and example connections. No changes to your machine.";
      log(source+" · "+data.event);
      if(step===frames.length){
        $("#updated").textContent="Complete · "+step+" steps";
        $("#pause").disabled=true;
        return;
      }
    }else{
      const data=await get("/sample?adapter="+encodeURIComponent(device));
      if(id!==generation||paused)return;
      present(data);
      $("#message").textContent=data.system+" · "+device+" · Local connection metadata only. No packet contents.";
    }
  }catch{
    if(id!==generation||paused)return;
    if(simulation()){
      $("#message").textContent="Simulation unavailable. Restart the local launcher and try again.";
      $("#pause").disabled=true;return;
    }
    present({adapter:device,status:"unavailable",rx:null,tx:null,count:null,rows:[]});
    $("#message").textContent="Live source unavailable. Retrying…";
  }
  timer=setTimeout(()=>poll(id),simulation()?1600:2100);
}
$("#run").onclick=()=>begin($("#os").value);
$("#capture").onclick=()=>{device=$("#device").value;if(device)begin("live")};
$("#device").onchange=()=>{if(source==="live")$("#capture").click()};
$("#apply").onclick=()=>{
  const field=$("#limit");
  if(!field.reportValidity())return;
  if(threshold===field.valueAsNumber)return;
  threshold=field.valueAsNumber;active=false;
  $("#rule").textContent=threshold+" KiB/s · Waiting for next sample";
  log("Rule updated · "+threshold+" KiB/s");
};
$("#pause").onclick=()=>{
  paused=!paused;clearTimeout(timer);generation++;
  $("#pause").textContent=paused?"Resume":"Pause";
  if(paused)$("#updated").textContent="Paused · showing last sample";
  log(paused?"Monitoring paused":"Monitoring resumed");
  if(!paused&&source)poll(generation);
};
$("#reset").onclick=()=>{$("#log").replaceChildren();crossings=0;$("#events").textContent="0"};
addEventListener("resize",draw);
devices();draw();
