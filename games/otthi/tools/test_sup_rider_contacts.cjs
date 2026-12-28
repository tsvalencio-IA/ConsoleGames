const fs=require('fs'),vm=require('vm'),assert=require('assert');process.chdir(require('path').resolve(__dirname,'..'));const THREE=require(process.cwd()+'/assets/vendor/three-r128.min.js');
global.window={};global.THREE=THREE;
vm.runInThisContext(fs.readFileSync('family-mascots.js','utf8'));
const {Vector3:V,Group,Bone}=THREE;
const s=fs.readFileSync('src/modules/41-family-adventure.js','utf8');vm.runInThisContext(s.slice(s.indexOf('  function familyMatrices()'),s.indexOf('  function familyCreateActor(')));
const m=fs.readFileSync('src/modules/92-rio-waterfront.js','utf8');vm.runInThisContext(m.slice(m.indexOf('  function rioRiderAim('),m.indexOf('  function rioBoatRiderPose(')));
global.clamp=(x,a,b)=>Math.min(b,Math.max(a,x));global.lerp=(a,b,t)=>a+(b-a)*t;
global.input={z:0,mobilityAccelerate:false,mobilityBrake:false};
global.mobilityThrottleIntent=(a,v)=>({throttle:input.z});
const studio=window.createMascotStudio({createBuffer:data=>({data,count:data.length/9}),drawColored:()=>{},contactShadow:()=>{}},familyMatrices());
let deckCross=0,deckCase=null,tipClearMin=Infinity,clearWorst=Infinity;let total=0,worst=0,footWorst=0,worstCase=null,failed=0,bladeMin=Infinity,bladeMax=-Infinity,driveMin=Infinity,driveMax=-Infinity; 
for(const id of ['thiago','thamis']){
 const r=studio.rigs[id];
 for(const heading of [-2.8,0,1.7])for(const roll of [-.12,0,.12])for(const pitch of [-.08,0,.08])for(const throttle of [-1,0,1])for(const side of [-1,1])for(let phase=0;phase<Math.PI*2;phase+=.2){
  const scene=new Group(),hull=new Group();scene.add(hull);hull.position.set(7,.15,9);hull.scale.set(1.22,1.12,1.36);hull.rotation.set(pitch,heading,roll);
  global.playerGroup=new Group();playerGroup.position.set(7,.274,9);playerGroup.rotation.y=heading;scene.add(playerGroup);
  global.playerModel=new Group();playerGroup.add(playerModel);
  const paddle=new Group();playerGroup.add(paddle);
  const group=new Group(),byName={};group.scale.setScalar(.64*r.scale);group.position.y=-.31528;playerModel.add(group);
  function branch(joint,parent){const b=new Bone();byName[joint.name]=b;b.position.fromArray(joint.pos);parent.add(b);joint.children.forEach(c=>branch(c,b));};branch(r.root,group);
  global.player={boat:{waterPhase:phase,waterSide:side,speed:throttle*2}};input.z=throttle;
  scene.updateMatrixWorld(true);
  rioSupRiderPose({group:hull},{group,byName},paddle);
  scene.updateMatrixWorld(true);
  for(const footSide of [-1,1]){
    const hand=byName['hand'+footSide].localToWorld(new V(0,-.07,0));
    const grip=paddle.localToWorld(new V(0,footSide===-side?.73:.36,0));
    const err=hand.distanceTo(grip);if(err>worst){worst=err;worstCase={id,heading,roll,pitch,throttle,side,phase,hand:footSide};}if(err>.055)failed++;
    const foot=byName['ankle'+footSide].localToWorld(new V(0,-.078,0));
    const rest=hull.localToWorld(new V(footSide*.20,.085+.022*Math.sqrt(1-(.20/.365)**2),-.17));
    const e=foot.distanceTo(rest);footWorst=Math.max(footWorst,e);
  }
  const b=paddle.localToWorld(new V(0,-1.37,0));bladeMin=Math.min(bladeMin,b.y);bladeMax=Math.max(bladeMax,b.y);if(throttle&&phase/(Math.PI*2)<.58){driveMin=Math.min(driveMin,b.y);driveMax=Math.max(driveMax,b.y);}
  for(let t=-1.37;t<=.73;t+=.025)for(const edge of[-1,0,1]){
   const radius=t<=-.79?.155*Math.sqrt(Math.max(0,1-((t+1.08)/.29)**2)):.03;
   const v=hull.worldToLocal(paddle.localToWorld(new V(edge*radius,t,0)));
   if(Math.abs(v.y-.091)<.032&&Math.abs(v.z)<1.54){
    const margin=Math.abs(v.x)-.48*Math.sqrt(1-(v.z/1.54)**2);
    if(margin<clearWorst){clearWorst=margin;deckCase={id,heading,roll,pitch,throttle,side,phase,t,v:v.toArray()};}
    if(margin<.03)deckCross++;
   }
  }
  if(!throttle||phase/(Math.PI*2)>=.58)tipClearMin=Math.min(tipClearMin,b.y);
  total++;
 }
}
console.log(JSON.stringify({total,worst,worstCase,footWorst,failed,bladeMin,bladeMax,driveMin,driveMax,tipClearMin,deckCross,clearWorst,deckCase,units:'m'}));
assert.strictEqual(total,10368);
assert.strictEqual(failed,0,'Hands must remain on both grips');
assert(worst<.055 && footWorst<.055,'Both hand and both foot contacts');
assert.strictEqual(deckCross,0,'Shaft and sampled blade perimeter must not cross the deck');
assert(clearWorst>.03,'Deck clearance');
assert(driveMax<-.04 && driveMin>-.36,'Working blade tip must remain in the water without excessive depth');
assert(tipClearMin>.025,'Recovery and resting tip must clear the water');
