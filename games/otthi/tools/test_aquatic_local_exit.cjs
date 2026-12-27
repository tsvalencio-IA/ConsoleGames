const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=['18-water-fishing-boats.js','92-rio-waterfront.js'].map(n=>fs.readFileSync('src/modules/'+n,'utf8').split('// @otthi-module-body')[1]).join('\n');
let checks=0;
const check=(name,test)=>{assert.ok(test,name);checks++;console.log('PASS',name)};
const group=(x,z)=>({visible:true,position:{x,z,y:.1,set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{x:0,y:0,z:0},userData:{}});
const boat={id:'test-jet',kind:'jet',halfWidth:.65,halfLength:1.6,maxSpeed:19,acceleration:10.5,reverseSpeed:2.1,driver:{y:.74},heading:0,group:group(30,60),rioBerth:{step:{x:-80,z:-80},moor:{x:-81,z:-80,heading:0}}};
let ground=()=>0,water=()=>({ocean:true}),blocked=()=>false,release=[],events=[],saved={aboard:{id:boat.id}},calls=0;
const player={x:30,z:60,y:.74,boating:true,swimming:false,vehicle:false,transit:{},boat:{heading:0,speed:0,steerVisual:0,passengerOf:'',passengerUid:''},vx:0,vy:0,vz:0};
const ctx={Math,Number,Map,Object,performance:{now:()=>1000},player,world:{boat,boats:new Map([[boat.id,boat]])},state:{boats:{activeBoatId:boat.id,passengerOf:'',parked:{}}},currentHouse:null,playerModel:null,otGames:{active:false},rioMap:{active:true,compact:true},
 clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),lerp:(a,b,t)=>a+(b-a)*t,approachNumber:(a,b,d)=>a<b?Math.min(b,a+d):Math.max(b,a-d),
 v704WorldBounds:()=>({minX:-100,maxX:100,minZ:-100,maxZ:100}),inRioMap:()=>true,rioWaterAt:(x,z)=>water(x,z),groundHeightAt:(x,z)=>ground(x,z),positionBlockedForPlayer:(x,z,r,o)=>blocked(x,z,r,o),
 distance2D:(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),rioMapSave:()=>saved,window:{OTTHOS_RTDB:{releaseBoat:id=>release.push(id),sendInteraction:(id,v)=>events.push([id,v])}},clearMovementInputs:()=>{},stopEngineSound:()=>{},releaseNpcPassenger:()=>{},rememberSafePlayerPosition:()=>{},updateVehicleControlsUI:()=>{},auditPlayerMode:()=>{},toast:()=>{},savePlayerPosition:()=>{calls++},saveState:()=>{},console};
vm.createContext(ctx);vm.runInContext(source+'\nupdateBoatPanel=()=>{};',ctx);
const run=x=>vm.runInContext(x,ctx);
const reset=(x=30,z=60)=>{Object.assign(player,{x,z,y:.74,boating:true,swimming:false,vx:0,vz:0});Object.assign(player.boat,{speed:0,heading:0,passengerOf:'',passengerUid:''});boat.heading=0;boat.group.position.set(x,.1,z);ground=()=>0;water=()=>({ocean:true});blocked=()=>false;saved.aboard={id:boat.id};ctx.state.boats.activeBoatId=boat.id};
check('open water safe exit local',run('validBoatExit()'));
check('open water exit',run('exitBoat()'));
check('swim flag immediately',player.swimming&&!player.boating);
check('no dock teleport',Math.hypot(player.x-30,player.z-60)<3);
check('craft stays exactly where left',boat.group.position.x===30&&boat.group.position.z===60);
check('parked persisted',ctx.state.boats.parked[boat.id].x===30&&saved.aboard===null);
check('released driver claim',release.at(-1)===boat.id&&ctx.state.boats.activeBoatId==='');
check('can reboard swimming craft',run('rioCanBoard(world.boat)'));
check('no remote reboard',(()=>{player.x=50;return !run('rioCanBoard(world.boat)')})());
reset();ground=(x)=>x>30.8?.4:0;check('prefer reachable deck',run('exitBoat()')&&!player.swimming&&player.y===.4);
reset();blocked=()=>true;check('blocked sides do not teleport',!run('exitBoat()')&&player.boating&&player.x===30);
reset();player.boat.speed=5;check('speed safety before exit',!run('exitBoat()')&&player.boating);
reset(99,95);check('edge never exits map',run('exitBoat()')&&player.x<100&&player.z<100);
reset();player.boat.passengerOf='other';const releases=release.length;check('passenger exits independently',run('exitBoat()')&&events.at(-1)[1].type==='boatPassengerLeft'&&release.length===releases);
for(const kind of ['jet','board','surf','lake','launch','ship']){reset();boat.kind=kind;check(kind+' can leave remote berth',run('exitBoat()')&&player.swimming);}
const simulate=(kind,seconds,cmd,steer=0,wave=0,start=0,rate=60)=>{ctx.d={heading:0,speed:start,steerVisual:0};ctx.c={throttle:cmd,brake:false};ctx.k=kind;ctx.wave=wave;ctx.steer=steer;ctx.spec={maxSpeed:{jet:19,board:4.3,surf:6.2}[kind]||8.8,acceleration:{jet:10.5,board:4.1,surf:3.1}[kind]||8.5,reverseSpeed:2};for(let i=0;i<seconds*rate;i++)run('aquaticMotionStep(d,k,c,steer,'+(1/rate)+',spec,wave)');return {...ctx.d}};
const jet=simulate('jet',8,1),sup=simulate('board',8,1),surf=simulate('surf',8,1,0,1),flat=simulate('surf',8,1,0,0);
check('powered craft faster than human paddle',jet.speed>sup.speed*2);
check('surf gains waves not motor-like propulsion',surf.speed>flat.speed*1.5&&surf.speed<=6.2);
check('surf cannot motor reverse',simulate('surf',8,-1).speed===0);
check('jet does not turn at rest',Math.abs(simulate('jet',3,0,1).heading)<1e-7);
check('jet under power steers both directions',simulate('jet',3,1,1).heading>0&&simulate('jet',3,1,-1).heading<0);
check('roll follows opposite turns',simulate('jet',3,1,1).waterRoll<0&&simulate('jet',3,1,-1).waterRoll>0);
check('inertia decay without throttle',simulate('jet',1,0,0,0,12).speed>0&&simulate('jet',1,0,0,0,12).speed<12);
check('frame rates agree within 5%',Math.abs(simulate('jet',5,1,0,0,0,30).speed-simulate('jet',5,1,0,0,0,120).speed)<.7);
check('wave motion finite',[jet,sup,surf].every(x=>['waterPhase','waterRoll','waterPitch','waterHeave'].every(k=>Number.isFinite(x[k]))));
console.log(JSON.stringify({checks,jet:jet.speed,sup:sup.speed,surf:surf.speed,flat:flat.speed}));
