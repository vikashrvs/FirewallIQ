"use strict";
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[k]));
const count=(list,f)=>list.filter(f).length;
const pill=(s,color="")=>'<span class="pill '+color+'">'+esc(s)+'</span>';
const line=(...fields)=>'<div class="row">'+fields.join("")+'</div>';
const cards=items=>'<div class="cards">'+items.map(([name,value,desc])=>'<article class="box"><small>'+esc(name)+'</small><strong>'+esc(value)+'</strong><span>'+esc(desc)+'</span></article>').join("")+'</div>';
const grid=(cols,html)=>'<div class="scroll"><table><thead><tr>'+cols.map(c=>'<th>'+esc(c)+'</th>').join("")+'</tr></thead><tbody>'+ (html||'<tr><td colspan="'+cols.length+'">No matches. Adjust your filters.</td></tr>')+'</tbody></table></div>';
const tr=(cells,attr="")=>'<tr '+attr+'>'+cells.map(c=>'<td>'+c+'</td>').join("")+'</tr>';
const btn=(id,text,cls="")=>'<button id="'+id+'" class="'+cls+'">'+esc(text)+'</button>';
const opts=(items,chosen)=>items.map(x=>'<option '+(String(x)===String(chosen)?"selected":"")+'>'+esc(x)+'</option>').join("");
const heading=(title,desc="")=>'<div class="line pad"><h2>'+esc(title)+'</h2><small>'+esc(desc)+'</small></div>';
const input=(id,text,value="")=>'<input autocomplete="off" id="'+id+'" aria-label="'+esc(text)+'" placeholder="'+esc(text)+'" value="'+esc(value)+'">';
const pair=(label,value)=>'<div class="pair"><small>'+esc(label)+'</small><code>'+esc(value)+'</code></div>';
let scene,tab,step=0,provenance;
function theme(dark){
 document.body.classList.toggle("dark",dark);
 $("#theme").textContent=dark?"☼":"☾";
}
let initialDark=true;
try{initialDark=localStorage.getItem(project+"-theme")!=="light"}catch{}
theme(initialDark);
$("#theme").onclick=()=>{
 const dark=!document.body.classList.contains("dark");
 theme(dark);
 try{localStorage.setItem(project+"-theme",dark?"dark":"light")}catch{}
};
function message(s=""){$("#alert").hidden=!s;$("#alert").textContent=s}
function popup(body){$("#inside").innerHTML=body;if(!$("#modal").open)$("#modal").showModal()}
$("#close").onclick=()=>$("#modal").close();
function guide(){
 const [title,action,explain]=steps[step];
 $("#guide").innerHTML='<div><small>DEMO '+(step+1)+' / '+steps.length+'</small><h2>'+esc(title)+'</h2><p>'+esc(action)+'</p><p><b>Explain</b> · '+esc(explain)+'</p></div>'+line(btn("back","‹"),btn("forward",step===steps.length-1?"Done":"Next →","primary"));
 $("#back").disabled=step===0;
 $("#back").onclick=()=>{step--;guide()};
 $("#forward").onclick=()=>{if(++step===steps.length){step=0;$("#guide").hidden=true}guide()};
}
$("#walk").onclick=()=>{$("#guide").hidden=!$("#guide").hidden;guide()};
function openTab(i){
 tab=i;message();
 $("#title").textContent=tabs[i];
 $("#nav").innerHTML=tabs.map((label,j)=>btn("tab"+j,label,j===i?"active":"")).join("");
 $$("#nav button").forEach((b,j)=>b.onclick=()=>openTab(j));
 render();
}
function start(){
 scene=structuredClone(sets[$("#os").value]);
 provenance="Synthetic";$("#tag").textContent=provenance;
 $("#label").textContent=label;$("#limits").textContent=limits;step=0;guide();
 init();openTab(0);
}
$("#os").onchange=start;
$("#reset").onclick=start;
$("#download").onclick=()=>{
 const a=document.createElement("a");
 a.download=project+"-review.json";
 a.href=URL.createObjectURL(new Blob([JSON.stringify({project,source:provenance,host:provenance==="Synthetic"?$("#os").value:null,exported:new Date().toISOString(),...report()},null,2)],{type:"application/json"}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
if(location.protocol==="http:"||location.protocol==="https:"){
 $("#monitor").href="/monitor";$("#monitor").target="_blank";$("#monitor").rel="noopener";$("#exam").href="/assessment";
}else{
 $("#monitor").onclick=e=>{e.preventDefault();popup("<h2>Live Windows monitor</h2><p>Open Start-"+project+".cmd in this folder, then choose Monitor and select an adapter. The standalone HTML runs offline and only shows local examples or manually imported reports.</p>")};
}
function bindRows(selector,fn){
 $$(selector).forEach(el=>{
  el.tabIndex=0;el.onclick=()=>fn(el.dataset.id);
  el.onkeydown=e=>{if(e.target===el&&e.key==="Enter")fn(el.dataset.id)};
 });
}
function loadFile(field,parse){
 field.onchange=async()=>{
  const file=field.files[0];
  if(!file)return;
  try{
   if(file.size>1048576)throw Error("File exceeds 1 MiB.");
   parse(await file.text());
  }catch(e){message("Import failed. "+e.message)}
  field.value="";
 };
}
