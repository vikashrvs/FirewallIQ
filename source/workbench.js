const tabs=["Firewall rules","Test packet","Traffic log","History"];
const label="Policy lab / inbound IPv4";
const limits="Local simulator · No operating system policies change";
const steps=[
 ["Reproduce the block","Open Test packet and evaluate the default trusted client. Inspect R10 and R20.","The first matching rule wins even when a later rule is more specific."],
 ["Narrow the exception","In Firewall rules move R20 above R10. Test the same packet and then another client in the subnet.","The exception should allow just the trusted client. The broader block still applies to its neighbors."],
 ["Verify and restore","Check Traffic log for both decisions, then use Undo in History.","Logs retain the decision and rule revision that applied at test time."]
];
let rules,history,tests,packet,seq;
function init(){
 rules=[{id:"R10",src:"192.0.2.0/24",port:"any",protocol:"tcp",action:"block",enabled:true},
 {id:"R20",src:scene.peer+"/32",port:String(scene.port),protocol:"tcp",action:"allow",enabled:true},
 {id:"R30",src:"0.0.0.0/0",port:"any",protocol:"tcp",action:"allow",enabled:true}];
 packet={src:scene.peer,port:String(scene.port),protocol:"tcp"};tests=[];history=[];seq=30;
}
function report(){return {rules,tests,history,default:"block"}}
function ipv4(s){
 const pieces=s.split(".");
 if(pieces.length!==4||pieces.some(n=>!/^\d{1,3}$/.test(n)||+n>255||String(+n)!==n))throw Error("Use a valid IPv4 address.");
 return pieces.reduce((acc,n)=>acc*256+Number(n),0);
}
function network(s){
 const [host,len,...rest]=s.split("/");
 if(rest.length||!/^([0-9]|[12][0-9]|3[0-2])$/.test(len))throw Error("Enter a source network with a /0 to /32 prefix.");
 const address=ipv4(host),size=2**(32-Number(len));
 if(address%size)throw Error("Use the network address, or /32 for one host.");
 return {address,size};
}
function portValid(p){if(!/^[1-9]\d{0,4}$/.test(p)||Number(p)>65535)throw Error("Port must be 1 to 65535.")}
function decide(p){
 const ip=ipv4(p.src);portValid(p.port);
 const trace=[];
 for(const r of rules){
  const {address,size}=network(r.src);
  const miss=!r.enabled?"Disabled":r.protocol!==p.protocol?"Protocol differs":ip<address||ip>=address+size?"Source outside range":r.port!=="any"&&r.port!==p.port?"Port differs":"Matched";
  trace.push([r.id,miss]);
  if(miss==="Matched")return {...p,action:r.action,rule:r.id,trace};
 }
 return {...p,action:"block",rule:"Default",trace};
}
function change(description,fn){
 history.push({description,before:structuredClone(rules)});if(history.length>50)history.shift();fn();render();
}
function edit(i){
 const r=rules[i]||{src:scene.peer+"/32",protocol:"tcp",port:"443",action:"allow",enabled:true};
 popup('<h2>'+(r.id?"Edit "+r.id:"New rule")+'</h2><p>Match inbound IPv4 traffic by source, protocol and destination port.</p><form id="edit"><label>Source CIDR '+input("cidr","Source CIDR",r.src)+'</label><p>Protocol <select id="proto">'+opts(["tcp","udp"],r.protocol)+'</select></p><label>Destination port '+input("service","Port or any",r.port)+'</label><p>Action <select id="action">'+opts(["allow","block"],r.action)+'</select></p><p id="invalid" role="alert"></p>'+btn("save","Save rule","primary")+'</form>');
 $("#edit").onsubmit=e=>{
  e.preventDefault();
  try{
   const src=$("#cidr").value.trim(),port=$("#service").value.trim();
   network(src);if(port!=="any")portValid(port);
   const updated={id:r.id||"R"+(++seq),src,port,protocol:$("#proto").value,action:$("#action").value,enabled:r.enabled};
   change("Saved "+updated.id,()=>{rules[i]=updated});$("#modal").close();
  }catch(err){$("#invalid").textContent=err.message}
 };
}
function render(){
 const app=$("#app");
 if(tab===0){
  app.innerHTML='<section class="banner line"><div><h2>Inbound · Lab interface</h2><p>First match wins. Unmatched traffic is blocked.</p></div>'+btn("add","＋ Add rule")+'</section>'+
  '<div class="box">'+heading("Ordered policy",rules.filter(r=>r.enabled).length+" enabled rules")+grid(["Order","Rule","Action","Protocol","Source","Dest. port","Tests hit","Controls"],rules.map((r,i)=>tr([btn("up"+i,"↑")+btn("down"+i,"↓"),r.id,pill(r.enabled?r.action:"disabled",!r.enabled?"":r.action==="allow"?"good":"bad"),r.protocol,r.src,r.port,count(tests,t=>t.rule===r.id),btn("edit"+i,"Edit")+" "+btn("toggle"+i,r.enabled?"Disable":"Enable")+" "+btn("del"+i,"Remove")])).join(""))+'</div><div class="line">'+btn("test","Test packet →","primary")+btn("undo","Undo last change")+'</div><p>Hit counts include earlier test revisions. Move new rules above a broad match if needed.</p>';
  $("#add").onclick=()=>edit(rules.length);$("#test").onclick=()=>openTab(1);
  rules.forEach((r,i)=>{
   for(const [name,step] of [["up",-1],["down",1]]){
    const b=$("#"+name+i);b.disabled=!rules[i+step];b.setAttribute("aria-label","Move "+r.id+" "+name);
    b.onclick=()=>change("Moved "+r.id+" "+name,()=>[rules[i],rules[i+step]]=[rules[i+step],rules[i]]);
   }
   $("#edit"+i).onclick=()=>edit(i);
   $("#toggle"+i).onclick=()=>change("Toggled "+r.id,()=>r.enabled=!r.enabled);
   $("#del"+i).onclick=()=>change("Removed "+r.id,()=>rules.splice(i,1));
  });
 }else if(tab===1){
  app.innerHTML='<div class="box pad"><h2>Packet simulator</h2><p>Trusted client '+scene.peer+' · Requested port '+scene.port+'</p><form id="packet" class="row">'+input("src","Client IPv4",packet.src)+'<select id="proto">'+opts(["tcp","udp"],packet.protocol)+'</select>'+input("port","Destination port",packet.port)+btn("evaluate","Evaluate","primary")+'</form></div><div id="decision" class="box pad">Evaluate this packet to see each rule decision.</div>';
  $("#packet").onsubmit=e=>{
   e.preventDefault();message();
   try{
    const p={src:$("#src").value.trim(),protocol:$("#proto").value,port:$("#port").value.trim()};
    const d=decide(p);packet=p;tests.unshift({...d,order:rules.map(r=>r.id),time:new Date().toISOString()});tests=tests.slice(0,200);
    $("#decision").innerHTML='<h2>'+pill(d.action.toUpperCase(),d.action==="allow"?"good":"bad")+' '+d.rule+'</h2>'+grid(["Rule","Evaluation"],d.trace.map(t=>tr(t)).join(""));
   }catch(err){message(err.message);tellDecision()}
  };
  function tellDecision(){$("#decision").textContent="Invalid input. No test recorded."}return;
 }else if(tab===2){
  app.innerHTML='<div class="box">'+heading("Simulated decisions","Latest 200 tests")+grid(["When","Source","Proto","Port","Rule","Decision","Rule order"],tests.map(r=>tr([r.time,r.src,r.protocol,r.port,r.rule,pill(r.action,r.action==="allow"?"good":"bad"),r.order.join(" → ")])).join(""))+'</div>';return;
 }else{
  app.innerHTML='<div class="box pad line"><h2>Last 50 local changes</h2>'+btn("undo","Undo last change")+'</div>'+grid(["Change","Before"],history.slice().reverse().map(h=>tr([h.description,h.before.map(r=>r.id).join(" → ")])).join(""));
 }
 $("#undo").disabled=!history.length;$("#undo").onclick=()=>{rules=history.pop().before;render()};
}
