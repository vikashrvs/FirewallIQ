const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('node:fs'),assert=require('node:assert/strict');
const issues=[];
function exercise(name,system){
 const downloads=[],vc=new VirtualConsole();
 vc.on("jsdomError",e=>issues.push(String(e)));
 const {window:w}=new JSDOM(fs.readFileSync(__dirname+'/workbench.html','utf8'),{
    runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
     w.structuredClone=structuredClone;
     w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
     w.HTMLDialogElement.prototype.close=function(){this.open=false};
     w.URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:test'};
     w.HTMLAnchorElement.prototype.click=()=>{};
     w.Blob=Blob;
    }});
 const q=s=>w.document.querySelector(s),ev=x=>w.eval(x),click=s=>{assert(q(s),name+' '+s+issues);q(s).click()};
 q("#os").value=system;q("#os").onchange();
 click("#theme");click("#theme");
 click("#walk");click("#forward");click("#back");
 for(const b of [...w.document.querySelectorAll("nav button")])click("#"+b.id);
 click("#reset");

  click("#test");click("#evaluate");assert.equal(ev("tests[0].action"),"block");
  click("#tab0");click("#up1");click("#test");click("#evaluate");assert.equal(ev("tests[0].action"),"allow");
  q("#src").value="192.0.2.210";click("#evaluate");assert.equal(ev("tests[0].action"),"block");
  click("#tab0");click("#undo");assert.equal(ev("rules[0].id"),"R10");
  click("#add");q("#cidr").value="192.0.2.12/24";click("#save");assert(q("#invalid").textContent);
  q("#cidr").value="192.0.2.12/32";click("#save");assert.equal(ev("rules.length"),4);
  click("#del3");click("#toggle0");assert(!ev("rules[0].enabled"));
  click("#download");assert.equal(downloads.length,1);click("#reset");
 assert.equal(ev("tab"),0);w.close();
 console.log(name,system,"OK");
}
const name='FirewallIQ';for(const os of ['Windows','Linux'])exercise(name,os);
assert.deepEqual(issues,[]);
