const fs=require('fs'),vm=require('vm'),assert=require('assert');process.chdir(require('path').resolve(__dirname,'..'));const THREE=require(process.cwd()+'/assets/vendor/three-r128.min.js');
global.window={};global.THREE=THREE;
vm.runInThisContext(fs.readFileSync('family-mascots.js','utf8'));
const {Vector3:V,Group,Bone}=THREE;
const s=fs.readFileSync('src/modules/41-family-adventure.js','utf8');vm.runInThisContext(s.slice(s.indexOf('  function familyMatrices()'),s.indexOf('  function familyCreateActor(')));
const m=fs.readFileSync('src/modules/92-rio-waterfront.js','utf8');vm.runInThisContext(m.slice(m.indexOf('  function rioRiderAim('),m.indexOf('  function rioBoatRiderPose(')));
global.clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const studio=window.createMascotStudio({createBuffer:data=>({data,count:data.length/9}),drawColored:()=>{},contactShadow:()=>{}},familyMatrices());
let total=0,worst=0;
for(const id of ['thiago','thamis']){
 const r=studio.rigs[id];
 for(const heading of [-2.8,-1.2,0,1.7])for(const roll of [-.20,0,.20])for(const pitch of [-.1,.1])for(const steer of [-.32,0,.32]){
  const scene=new Group(),hull=new Group(),handle=new Group();scene.add(hull);hull.position.set(7,.1,9);hull.scale.set(1.15,1.18,1.2);hull.rotation.set(pitch,heading,roll);hull.add(handle);handle.position.set(0,1.025,.23);handle.rotation.y=steer;hull.userData.aquaticHandle=handle;
  global.playerGroup=new Group();playerGroup.position.set(7,.8732,9);playerGroup.rotation.y=heading;scene.add(playerGroup);
  global.playerModel=new Group();playerGroup.add(playerModel);
  const group=new Group(),byName={};group.scale.setScalar(.64*r.scale);group.position.y=-.31528;playerModel.add(group);
  function branch(joint,parent){const b=new Bone();byName[joint.name]=b;b.position.fromArray(joint.pos);parent.add(b);joint.children.forEach(c=>branch(c,b));};branch(r.root,group);scene.updateMatrixWorld(true);
  rioJetRiderPose({group:hull},{group,byName});
  scene.updateMatrixWorld(true);
  for(const side of [-1,1]){
    const hand=byName['hand'+side].localToWorld(new V(0,-.07,0));
    const grip=handle.localToWorld(new V(side*.30,0,0));
    const err=hand.distanceTo(grip);worst=Math.max(worst,err);assert(err<.055,'hand '+id+' '+err);
    const foot=byName['ankle'+side].localToWorld(new V(0,-.078,0));
    const rest=hull.localToWorld(new V(side*.39,.42,-.03));
    const e=foot.distanceTo(rest);worst=Math.max(worst,e);assert(e<.055,'foot '+id+' '+e);
  }
  const seat=byName.hips.localToWorld(new V(0,1.18,0));assert(seat.distanceTo(hull.localToWorld(new V(0,.81,-.18)))<.001);
  total++;
 }
}
console.log(JSON.stringify({total,worst,units:'m'}));
