/** Represa park, swimming and the native Guarujá marina craft. */
// @otthi-module-body
  const RIO_REPRESA_DOCK=Object.freeze({x:1677.93,z:-454.032,yaw:-.26429,width:2.5,start:-3.5,end:29,deck:.38});
  const RIO_COMPACT_DOCK=Object.freeze({...RIO_REPRESA_DOCK,x:-62.8,z:54,yaw:-Math.PI/2});
  function rioDockLayout(){return rioMap.compact?RIO_COMPACT_DOCK:RIO_REPRESA_DOCK;}
  function rioDockPoint(x,z,d=rioDockLayout()){
    const s=Math.sin(d.yaw),c=Math.cos(d.yaw);
    return {x:d.x+c*x+s*z,z:d.z-s*x+c*z};
  }
  function rioDockLocal(x,z){
    const d=rioDockLayout(),s=Math.sin(d.yaw),c=Math.cos(d.yaw),dx=x-d.x,dz=z-d.z;
    return {x:c*dx-s*dz,z:s*dx+c*dz};
  }
  function rioDockSurface(x,z){
    if(!rioMap.waterfront)return 0;
    const d=rioDockLayout(),p=rioDockLocal(x,z);
    if(Math.abs(p.x)>d.width/2||p.z<d.start||p.z>d.end)return 0;
    return d.deck*clamp((p.z-d.start)/2.5,0,1);
  }
  function rioBoatBody(boat,x,z,heading){
    return {x,z,w:boat.halfWidth??1.18,l:boat.halfLength??2.74,s:Math.sin(heading),c:Math.cos(heading)};
  }
  function rioMarineCanNavigate(boat,x,z,heading){
    const w=rioMap.coastalDock,bounds=v704WorldBounds();
    const navigable=(x,z)=>x>bounds.minX+4&&x<bounds.maxX-4&&z<bounds.maxZ-4&&waterAt(x,z)?.ocean;
    if(!w||!navigable(x,z))return false;
    const body=rioBoatBody(boat,x,z,heading);
    for(const a of [-1,0,1])for(const b of [-1,1]){
      const wx=x+body.c*a*body.w+body.s*b*body.l,wz=z-body.s*a*body.w+body.c*b*body.l;
      if(!navigable(wx,wz))return false;
    }
    if(trafficBodiesOverlap(body,w.obstacle,.09)||trafficBodiesOverlap(body,w.swimZone,.20))return false;
    if((w.portObstacles||[]).some(obstacle=>trafficBodiesOverlap(body,obstacle,.09)))return false;
    for(const other of [...w.craft,...(w.portCraft||[]),...(w.portTraffic||[])]){
      if(other===boat)continue;
      const p=other.group.position;
      if(trafficBodiesOverlap(body,rioBoatBody(other,p.x,p.z,other.heading),.12))return false;
    }
    return true;
  }
  function rioAtBerth(boat,x=player.x,z=player.z){
    return distance2D({x,z},boat.rioBerth.moor);
  }
  function rioCanMoor(boat,x,z,heading){
    return rioAtBerth(boat,x,z)<=.96&&Math.cos(heading-boat.rioBerth.moor.heading)>.84;
  }
  function rioCanBoard(boat){
    if(player.vehicle||player.boating||player.transit.mode||otGames.active)return false;
    const p=boat.group.position,heading=Number(boat.heading||0);
    if(rioCanMoor(boat,p.x,p.z,heading)&&distance2D(player,boat.rioBerth.step)<1.48&&groundHeightAt(player.x,player.z)>.25)return true;
    if(boat.group.visible===false)return false;
    const dx=player.x-p.x,dz=player.z-p.z,u=dx*Math.cos(heading)-dz*Math.sin(heading),v=dx*Math.sin(heading)+dz*Math.cos(heading);
    const separation=Math.hypot(Math.max(0,Math.abs(u)-(boat.halfWidth??1.18)),Math.max(0,Math.abs(v)-(boat.halfLength??2.74)));
    return separation<=1.35&&Math.abs(player.y- .1)<2.2;
  }
  function rioRecordBoatPose(){
    const boat=world.boat;
    if(!player.boating||player.boat.passengerOf||!boat?.rioBerth)return;
    rioMapSave().aboard={id:boat.id,x:+player.x.toFixed(2),z:+player.z.toFixed(2),heading:+player.boat.heading.toFixed(4)};
  }
  function rioSetBoatPose(boat,{x,z,heading}){
    boat.x=x;boat.z=z;boat.heading=heading;
    boat.group.position.set(x,['board','surf'].includes(boat.kind)?.15:.10,z);boat.group.rotation.y=heading;
  }
  function rioFinishMooring(boat){
    rioSetBoatPose(boat,boat.rioBerth.moor);
    rioMapSave().aboard=null;
  }
  function rioRestoreBoatRide(){
    const saved=rioMapSave().aboard;
    const boat=world.boats?.get(saved?.id);
    if(!boat?.rioBerth||new URLSearchParams(location.search).has('entrada'))return false;
    const valid=[saved.x,saved.z,saved.heading].every(Number.isFinite)&&rioMarineCanNavigate(boat,saved.x,saved.z,saved.heading);
    if(!valid){
      rioMapSave().aboard=null;
      return false;
    }
    const pose=saved;
    rioSetBoatPose(boat,pose);
    applyBoatDriver(boat);
    state.boats.activeBoatId=boat.id;state.boats.passengerOf='';
    rioRecordBoatPose();
    cameraYaw=Math.PI-pose.heading;
    return true;
  }

  function rioMakePaddle(){
    const blade=renderMat(0xe6b235,{roughness:.6}),shaft=renderMat(0x263f45,{roughness:.44});
    const root=new THREE.Group();
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.027,.031,1.76,8),shaft);
    pole.position.y=-.15;root.add(pole);
    const tip=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),blade);
    tip.scale.set(.155,.29,.037);tip.position.y=-1.08;root.add(tip);
    const grip=new THREE.Mesh(new THREE.CylinderGeometry(.032,.032,.19,8),shaft);
    grip.position.y=.73;grip.rotation.z=Math.PI/2;root.add(grip);
    return root;
  }
  function rioMakeBoard(color){
    const root=new THREE.Group();root.name='RIO_STAND_UP_PADDLE';root.scale.set(1.22,1.12,1.36);
    const hull=new THREE.Mesh(new THREE.SphereGeometry(1,28,12),renderMat(color,{roughness:.46}));
    hull.scale.set(.48,.093,1.54);root.add(hull);
    const mat=new THREE.Mesh(new THREE.SphereGeometry(1,18,8),renderMat(0x2b4448,{roughness:.93}));
    mat.scale.set(.365,.022,.91);mat.position.set(0,.085,-.17);root.add(mat);
    campaignBox(root,renderMat(0x335257),0,-.15,-1.04,.06,.19,.31);
    for(const z of [.43,.60,.77])campaignBox(root,renderMat(0xe6ded0),0,.087,z,.56,.023,.024);
    return root;
  }

  function rioMakeSurfboard(color){
    const root=new THREE.Group();root.name='RIO_SURFBOARD';root.scale.set(1.29,1.20,1.35);
    const board=new THREE.Mesh(new THREE.SphereGeometry(1,32,12),campaignMaterial(color,.32));board.scale.set(.36,.075,1.28);root.add(board);
    // Stringer, grippy rear pad, leash anchor and three submerged fins.
    campaignBox(root,campaignMaterial(0x183f61),0,.073,.15,.045,.013,1.86);
    const pad=campaignMaterial(0xe9e9db,.9);campaignBox(root,pad,0,.075,-.48,.52,.025,.47);
    for(let i=0;i<5;i++)campaignBox(root,campaignMaterial(0x87939a,.95),0,.09,-.67+i*.075,.47,.006,.012);
    campaignBox(root,campaignMaterial(0x29465a),0,-.12,-.88,.055,.25,.27);
    for(const side of [-1,1]){const fin=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),campaignMaterial(0x29465a));fin.scale.set(.025,.105,.15);fin.position.set(side*.20,-.105,-.58);fin.rotation.z=side*.16;root.add(fin);}
    return root;
  }
  function rioMakeJetSki(){
    const root=new THREE.Group();root.name='RIO_JET_SKI';root.scale.set(1.15,1.18,1.20);
    const white=campaignMaterial(0xe9eeeb,.3),blue=campaignMaterial(0x1389be,.32),dark=campaignMaterial(0x20333d,.2),metal=campaignMaterial(0xa0b0b5,.45);
    const stations=[[-1.56,.37,.06,.28],[-1.27,.59,-.13,.35],[-.42,.63,-.19,.39],[.55,.56,-.13,.44],[1.22,.35,.03,.51],[1.57,.025,.22,.55]];
    root.add(new THREE.Mesh(seaCraftHullGeometry(stations,false),white));
    const cowl=new THREE.Mesh(new THREE.SphereGeometry(1,18,10),blue);cowl.scale.set(.46,.33,.79);cowl.position.set(0,.48,.55);root.add(cowl);
    const seat=new THREE.Mesh(new THREE.SphereGeometry(1,16,8),dark);seat.scale.set(.26,.14,.64);seat.position.set(0,.56,-.35);root.add(seat);
    for(const side of[-1,1])campaignBox(root,dark,side*.39,.36,-.34,.20,.075,.91);
    campaignCylinder(root,metal,0,.825,.23,.045,.41);
    const handle=new THREE.Group();handle.position.set(0,1.025,.23);root.add(handle);root.userData.aquaticHandle=handle;
    campaignBox(handle,metal,0,0,0,.66,.045,.055);
    for(const side of[-1,1]){campaignBox(handle,dark,side*.30,0,0,.17,.075,.08);for(let i=0;i<5;i++)campaignBox(handle,metal,side*(.24+i*.025),0,.043,.008,.05,.01);}
    campaignBox(root,dark,0,.81,.53,.26,.055,.19);
    campaignBox(root,campaignMaterial(0x61d3ea,.25),0,.843,.53,.17,.012,.105);
    for(const side of[-1,1])for(let i=0;i<7;i++)campaignBox(root,dark,side*.39,.405,-.69+i*.105,.17,.013,.022);
    campaignBox(root,blue,0,.22,-1.55,.39,.16,.14);
    const jetNozzle=new THREE.Mesh(new THREE.CylinderGeometry(.12,.15,.22,18,1,true),metal);jetNozzle.rotation.x=Math.PI/2;jetNozzle.position.set(0,.035,-1.54);root.add(jetNozzle);
    return root;
  }

  function rioMakeTourShip(){
    const root=new THREE.Group();root.name='RIO_NAVIO_PASSEIO';
    const ivory=campaignMaterial(0xe9ece5,.30),teal=campaignMaterial(0x106c75,.36),metal=campaignMaterial(0x669097,.65);
    const wood=campaignMaterial(0xa9895f,.12),glass=campaignMaterial(0x365d65,.35);
    const stations=[[-4.36,.91,.22,.60],[-3.84,1.43,-.09,.73],[-2.10,1.52,-.14,.77],
      [.1,1.51,-.15,.78],[2.20,1.27,-.05,.84],[3.50,.68,.12,.85],[4.26,.04,.42,.89]];
    root.add(new THREE.Mesh(seaCraftHullGeometry(stations,false),teal));
    campaignBox(root,wood,0,.81,-.36,2.76,.12,6.3);
    campaignBox(root,ivory,0,.93,2.53,1.85,.22,1.75);
    campaignBox(root,glass,0,1.54,2.52,1.77,.64,.76);
    campaignBox(root,ivory,0,1.92,2.54,2.14,.13,1.18);
    campaignBox(root,teal,0,1.12,1.67,1.17,.27,.36);
    campaignBox(root,wood,0,1.05,.95,.62,.17,.60);
    campaignBox(root,wood,0,1.32,.67,.62,.42,.10);
    for(const side of [-1,1]){
      for(const z of [-2.9,-1.8,-.7])campaignBox(root,wood,side*.82,1.03,z,.74,.14,.49);
      for(const z of [-3.65,-2.6,-1.55,-.5,.55,2.5,3.3])campaignCylinder(root,metal,side*1.33,1.12,z,.032,.60);
      campaignBox(root,metal,side*1.33,1.42,-.95,.056,.055,5.55);
      campaignBox(root,ivory,side*1.34,.66,-1,.06,.13,5.55);
      const light=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),new THREE.MeshBasicMaterial({color:side<0?0xe1494d:0x58d18d}));
      light.position.set(side*1.13,1.89,2.63);root.add(light);
    }
    campaignBox(root,metal,0,1.39,-3.64,2.66,.05,.06);
    campaignCylinder(root,metal,0,2.17,2.49,.035,.50);
    return root;
  }

  function rioMakeBerth(spec,side,length,d){
    if(['board','surf','jet'].includes(spec.kind)){
      const scale=spec.group.scale,driver={...spec.driver};
      driver.x=(driver.x||0)*scale.x;driver.z=(driver.z||0)*scale.z;driver.y=driver.y*scale.y+(['board','surf'].includes(spec.kind)?.05:0);
      spec={...spec,driver,halfWidth:spec.halfWidth*scale.x,halfLength:spec.halfLength*scale.z};
    }
    const width=d.width/2,step=rioDockPoint(side*(width-.38),length,d);
    const moor={...rioDockPoint(side*(width+spec.halfLength+.38),length,d),heading:d.yaw+side*Math.PI/2};
    const boat={...spec,rioBerth:{step,moor}};
    const saved=state.boats.parked?.[boat.id],bounds=v704WorldBounds();
    const valid=saved&&[saved.x,saved.z,saved.heading].every(Number.isFinite)&&saved.x>bounds.minX+4&&saved.x<bounds.maxX-4&&saved.z<bounds.maxZ-4&&waterAt(saved.x,saved.z)?.ocean;
    rioSetBoatPose(boat,valid?saved:moor);worldGroup.add(boat.group);world.boats.set(boat.id,boat);
    const icon=['board','surf'].includes(boat.kind)?'🏄':boat.kind==='ship'?'🛳️':'🚤';
    registerInteractable({id:'rio-board-'+boat.id,type:'boat',icon,label:boat.kind==='surf'?'Subir na prancha de surfe':boat.kind==='board'?'Subir na prancha':'Embarcar · '+boat.label,
      ...step,getPos:()=>rioCanMoor(boat,boat.x,boat.z,boat.heading)?step:boat.group.position,radius:Math.max(1.48,(boat.halfLength??2.74)+1.35),priority:250,available:()=>rioCanBoard(boat),action:()=>enterBoat(boat)});
    return boat;
  }
  function openRioDock(dock=rioMap.coastalDock){
    if(!dock||player.vehicle||player.boating||player.swimming||distance2D(player,dock.entry)>3.6)return false;
    const craft=dock.craft.filter(boat=>boat.rioBerth);
    openModal(dock.title||'Marina do Guarujá','<p>Escolha a embarcação. Seu personagem caminha pelo píer até a vaga.</p><div class="choice-grid">'+
      craft.map(boat=>'<button class="choice" data-rio-dock-boat="'+boat.id+'"><b>'+escapeHtml(boat.label)+'</b>'+(!rioCanMoor(boat,boat.x,boat.z,boat.heading)?'<small>Fora da vaga · encontre na água</small>':'')+'</button>').join('')+
      '</div>',root=>{
        for(const button of root.querySelectorAll('[data-rio-dock-boat]'))button.onclick=()=>{
          const boat=world.boats.get(button.dataset.rioDockBoat);
          if(!boat||distance2D(player,dock.entry)>3.6)return;
          if(!rioCanMoor(boat,boat.group.position.x,boat.group.position.z,boat.heading)){toast('A embarcação está onde foi deixada. Aproxime-se dela para subir.','warn',2600);return;}
          closeModal();beginCharacterActivity('rio-boarding',{target:boat.rioBerth.step,walkSpeed:4.1,onArrival:()=>enterBoat(boat)});
        };
      });
    return true;
  }
  function rioBuildWaterfront(){
    const d=rioDockLayout(),compact=rioMap.compact,entry=rioDockPoint(0,d.start-1.4);
    const swimming=compact?rioDockPoint(6,43):rioDockPoint(43,13),s=Math.sin(d.yaw),c=Math.cos(d.yaw);
    const group=new THREE.Group();group.name='RIO_REPRESA_CAIS';worldGroup.add(group);
    const batch=rioCreateBatch(group),wood=0xa08562,steel=0x436263;
    const part=(x,y,z,w,h,l,col)=>{
      const p=rioDockPoint(x,z);batch.part('box',p.x,y,p.z,w,h,l,col,d.yaw);
    };
    const access=rioDockPoint(0,d.start-9);
    const path=compact?null:nearestRioRoad(access,true)?.point;
    if(path&&Math.hypot(path.x-access.x,path.z-access.z)<18){
      const span=distance2D(path,entry),yaw=Math.atan2(entry.x-path.x,entry.z-path.z);
      if(span>1)batch.part('box',(path.x+entry.x)/2,.034,(path.z+entry.z)/2,2.1,.053,span+1,0xc2b8a0,yaw);
    }
    for(let z=d.start+.21;z<d.end;z+=.42){
      const top=d.deck*clamp((z-d.start)/2.5,0,1);
      part(0,top-.069,z,d.width,.138,.407,Math.round(z*7)%3===0?0xb59773:wood);
    }
    for(const side of [-1,1])for(const z of [1,4,11.5,21.7,28.7]){
      part(side*1.17,.3,z,.15,1.05,.15,steel);
      part(side*1.17,.84,z,.25,.055,.23,0xc6c8b6);
    }
    for(const z of [7,16,26])for(const side of [-1,1])part(side,.44,z,.24,.12,.15,steel);
    for(const x of (compact?[3,6,9]:[33,38,43,48,53]))for(const z of (compact?[37,49]:[7,20])){
      const p=rioDockPoint(x,z);batch.part('canopy',p.x,.13,p.z,.32,.31,.32,0xefc849);
    }
    batch.commit();
    const sign=rioDockPoint(-1.55,d.start-.6);
    citySign(group,compact?'PARQUE DA REPRESA':'CAIS DA REPRESA',sign.x,1.7,sign.z,2.25,1,'#195460',.46);
    const swimSign=rioDockPoint(compact?6:43,-4.9);
    citySign(group,'NATAÇÃO',swimSign.x,1.46,swimSign.z,1.6,1,'#195460',.39);
    rioMap.waterfront={entry,group,swimZone:{...swimming,w:compact?3.4:11,l:compact?5.6:8,s,c},swimmers:[],acc:0};
    world.boats??=new Map();
    const former=world.boats.get('lake-boat');
    if(former?.group)former.group.parent?.remove(former.group);
    world.boats.delete('lake-boat');
    world.interactables=world.interactables.filter(action=>action.id!=='lake-boat-entry');
    registerInteractable({id:'rio-represa-mirante',type:'activity',icon:'🌳',
      label:'Mirante dos lagos · Represa Municipal',...entry,radius:3.4,priority:245,
      available:()=>!player.vehicle&&!player.boating&&!characterActivities.session,
      action:()=>openModal('Represa Municipal · São José do Rio Preto',
        '<p>Passeie pelos lagos e pela Ponte Estaiada Júlio Zacarin. Os passeios de barco acontecem na praia do Guarujá.</p>'+
        '<div class="modal-actions"><button class="btn primary" data-rio-praia-route>'+ (compact?'Marcar Guarujá no GPS':'Abrir o Guarujá')+'</button></div>',
        root=>{root.querySelector('[data-rio-praia-route]').onclick=()=>{
          closeModal();
          if(compact){setWaypoint('marina-costa');return;}
          const address=new URL(location.href);
          address.searchParams.set('map','rio-preto');address.searchParams.set('entrada','guaruja-marina');
          persistBeforeOtthiReload().then(()=>location.assign(address.href));
        };})});
    for(const [i,x] of (compact?[4.6,7.1]:[40,46]).entries()){
      const a=rioDockPoint(x,compact?39:9),b=rioDockPoint(x,compact?47:16.5);
      const npc=createNPC('rio-swimmer-'+i,i?'Júlia':'Vinícius',a.x,a.z,i?0xd4854b:0x5d8b91,0);
      npc.cityLifeManaged=true;npc.lifeAction='swim';
      rioMap.waterfront.swimmers.push({npc,route:[a,b],index:1});
    }
  }

  function rioBuildCoastalCraft(group){
    const d={x:-220,z:500,yaw:0,width:8},entry={x:-220,z:502};
    const craft=[...world.boats.values()].filter(boat=>boat.seaGoing);
    const water=rioMap.coastalDock={entry,group,craft,swimmers:[],patrol:[],acc:0,
      obstacle:{x:-220,z:524,w:4,l:25,s:0,c:1},swimZone:{x:-342,z:525,w:76,l:13,s:0,c:1}};
    const speedboat=SEA_CRAFT.find(spec=>spec.id==='sea-familia');
    craft.push(rioMakeBerth({id:'rio-prancha',label:'Prancha de stand-up paddle',kind:'board',
      halfWidth:.53,halfLength:1.61,maxSpeed:4.3,acceleration:4.1,reverseSpeed:1.5,driver:{y:.20},group:rioMakeBoard(0x35b4ad)},1,19,d));
    craft.push(rioMakeBerth({id:'lake-boat',label:'Barco de pesca',kind:'lake',
      halfWidth:1.41,halfLength:2.27,maxSpeed:8.8,driver:{x:-.31,y:1.03,z:.72},group:createLakeBoatHull()},1,28,d));
    craft.push(rioMakeBerth({...speedboat,id:'rio-lancha-familia',label:'Lancha Família · passeio com vaga',kind:'launch',halfWidth:1.18,halfLength:2.74,acceleration:10,
      driver:{x:.40,y:.49,z:.66},group:createSeaCraftModel(speedboat)},1,44,d));
    craft.push(rioMakeBerth({id:'rio-navio-passeio',label:'Navio de passeio',kind:'ship',
      halfWidth:1.57,halfLength:4.42,maxSpeed:9.8,acceleration:5.6,reverseSpeed:2.3,driver:{y:1.16,z:.94},group:rioMakeTourShip()},-1,20,d));
    craft.push(rioMakeBerth({id:'rio-jet-ski',label:'Jet ski · moto aquática',kind:'jet',halfWidth:.65,halfLength:1.60,
      maxSpeed:19,acceleration:10.5,reverseSpeed:2.1,driver:{y:.74,z:-.26},group:rioMakeJetSki()},-1,35,d));
    craft.push(rioMakeBerth({id:'rio-surf',label:'Prancha de surfe · Guarujá',kind:'surf',halfWidth:.39,halfLength:1.30,maxSpeed:6.2,acceleration:3.1,reverseSpeed:1.1,driver:{y:.22},group:rioMakeSurfboard(0xf3b644)},-1,47,d));
    for(const b of craft.filter(b=>b.rioBerth)){const p=b.rioBerth.step;citySign(group,b.label,p.x,1.85,p.z,3.2,-1,'#245b67',.40);}
    if(!player.boating)world.boat=world.boats.get('lake-boat');
    registerInteractable({id:'rio-guaruja-cais',type:'activity',icon:'⚓',label:'Escolher embarcação na marina',...entry,
      radius:3.4,priority:255,available:()=>!player.vehicle&&!player.boating&&!player.swimming&&!characterActivities.session,action:openRioDock});
    water.paddle=rioMakePaddle();water.paddle.visible=false;playerGroup.add(water.paddle);
    rioCreateCoastalPatrol(water,d);
  }

  function rioCreateCoastalPatrol(water,d){
    const coral=SEA_CRAFT.find(spec=>spec.id==='sea-coral');
    const craft=[
      {...coral,id:'rio-lancha-npc',npcName:'Sérgio',kind:'launch',halfWidth:1.18,halfLength:2.74,speed:4.1,
        driver:{x:.40,y:.49,z:.66},group:createSeaCraftModel(coral),loop:[[-25,34],[-25,76],[-46,76],[-46,34]]},
      {id:'rio-paddle-npc',npcName:'Cíntia',kind:'board',halfWidth:.53,halfLength:1.61,speed:1.12,
        driver:{y:.19},group:rioMakeBoard(0xe2bd52),loop:[[13,25],[21,25],[21,37],[13,37]]}
    ];
    for(const boat of craft){
      boat.route=boat.loop.map(([x,z])=>rioDockPoint(x,z,d));boat.index=1;
      const from=boat.route[0],to=boat.route[1],heading=Math.atan2(to.x-from.x,to.z-from.z);
      rioSetBoatPose(boat,{...from,heading});worldGroup.add(boat.group);water.craft.push(boat);water.patrol.push(boat);
      const n=createNPC(boat.id+'-piloto',boat.npcName,from.x,from.z,0x357b7e,0);
      n.cityLifeManaged=true;n.group.scale.setScalar(boat.kind==='board'?.77:.42);
      boat.group.add(n.group);boat.rider=n;
      if(boat.kind==='board'){
        const paddle=rioMakePaddle();paddle.position.set(.34,1.06,.13);paddle.rotation.z=-.22;
        boat.group.add(paddle);boat.paddle=paddle;
      }
    }
  }
  function updateRioWaterfront(dt){
    updateRioWaterArea(rioMap.waterfront,dt);
    updateRioWaterArea(rioMap.coastalDock,dt);
  }
  function updateRioWaterArea(water,dt){
    if(!water)return;
    const craft=water.craft||[];
    if(Math.hypot(player.x-water.entry.x,player.z-water.entry.z)>208){
      water.group.visible=false;
      for(const boat of craft)if(!boat.seaGoing)boat.group.visible=(player.boating&&boat===world.boat)||Math.hypot(player.x-boat.group.position.x,player.z-boat.group.position.z)<208;
      for(const actor of water.swimmers)actor.npc.group.visible=false;
      return;
    }
    water.group.visible=true;
    for(const boat of craft)if(!boat.seaGoing)boat.group.visible=true;
    water.acc+=dt;if(water.acc<.06)return;
    dt=Math.min(.10,water.acc);water.acc=0;
    const time=performance.now()/1000;
    for(const actor of water.swimmers){
      const n=actor.npc,p=n.group.position,target=actor.route[actor.index],dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
      n.group.visible=true;
      if(d<.12)actor.index=1-actor.index;
      else{
        const step=Math.min(d,dt*.93);p.x+=dx/d*step;p.z+=dz/d*step;
        n.group.rotation.y=lerpAngle(n.group.rotation.y,Math.atan2(dx,dz),Math.min(1,dt*5));
      }
      poseResident(n,'swim',time);
    }
    for(const boat of water.patrol||[]){
      const target=boat.route[boat.index],dx=target.x-boat.x,dz=target.z-boat.z,d=Math.hypot(dx,dz);
      if(d<2.4)boat.index=(boat.index+1)%boat.route.length;
      const desired=Math.atan2(dx,dz),heading=lerpAngle(boat.heading,desired,Math.min(1,dt*1.65));
      const p={x:boat.x+Math.sin(heading)*boat.speed*dt,z:boat.z+Math.cos(heading)*boat.speed*dt,heading};
      if(rioMarineCanNavigate(boat,p.x,p.z,heading))rioSetBoatPose(boat,p);
      const n=boat.rider,b=boat.driver,board=boat.kind==='board',stroke=Math.sin(time*4.1);
      poseResident(n,board?'paddle':'drive',time,board?undefined:b.y-.10);
      n.group.position.x=b.x||0;n.group.position.z=b.z||0;
      if(board){
        n.group.position.y=b.y-.10;n.limbs.rightArm.rotation.x=-.91+stroke*.32;n.limbs.leftArm.rotation.x=-1.36+stroke*.25;
        boat.paddle.rotation.x=stroke*.39;
      }else{n.limbs.rightArm.rotation.x=-1.24;n.limbs.leftArm.rotation.x=-1.24;}
    }
  }

  // One reusable, world-aligned foam wake; no particles or new meshes per frame.
  function rioAquaticWake(craft){
    const prior=world.aquaticWake;
    if(!craft||!player.boating||player.boat.passengerOf||!['jet','board','surf'].includes(craft.kind)){if(prior)prior.visible=false;return;}
    const speed=Math.abs(player.boat.speed||0);
    if(speed<.35){if(prior)prior.visible=false;return;}
    let wake=prior;
    if(!wake){
      wake=new THREE.Group();wake.name='OTTHI_AQUATIC_WAKE';
      const vertices=new Float32Array([-.11,0,0,-.33,0,-1.0,-.50,0,-1.0,-.11,0,0,-.50,0,-1.0,-.19,0,0,.11,0,0,.50,0,-1.0,.33,0,-1.0,.11,0,0,.19,0,0,.50,0,-1.0]);
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(vertices,3));
      const foam=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xf1fbff,transparent:true,opacity:.38,depthWrite:false,side:THREE.DoubleSide}));
      wake.add(foam);wake.userData.foam=foam;worldGroup.add(wake);world.aquaticWake=wake;
    }
    const heading=player.boat.heading+(player.boat.speed<0?Math.PI:0);
    const stern=craft.halfLength??1.6;
    wake.position.set(player.x-Math.sin(heading)*stern,.035,player.z-Math.cos(heading)*stern);
    wake.rotation.y=heading;wake.visible=true;
    const jet=craft.kind==='jet',surf=craft.kind==='surf';
    const intensity=clamp(speed/(jet?14:surf?5:3),.10,1);
    wake.scale.set((jet?2.15:surf?1.12:.80)*intensity,1,(jet?7.8:surf?2.8:1.42)*intensity);
    wake.userData.foam.material.opacity=(jet?.66:surf?.44:.24)*intensity;
  }

  // Anatomical two-segment IK, using actual anchor points transformed from the hull.
  // The pose follows hull pitch, yaw and roll rather than independent world offsets.
  function rioRiderAim(joint,rest,target){
    const parent=joint.parent;parent.updateWorldMatrix(true,false);
    const direction=parent.worldToLocal(target.clone()).sub(joint.position).normalize();
    joint.quaternion.setFromUnitVectors(rest.clone().normalize(),direction);
    joint.updateWorldMatrix(false,true);
  }
  function rioRiderTwoLink(first,second,end,target,pole){
    first.updateWorldMatrix(true,true);
    const a=first.getWorldPosition(new THREE.Vector3()),b=second.getWorldPosition(new THREE.Vector3()),c=end.getWorldPosition(new THREE.Vector3());
    const l1=a.distanceTo(b),l2=b.distanceTo(c),delta=target.clone().sub(a),dist=delta.length();
    if(l1<.001||l2<.001||dist<.001)return;
    const axis=delta.multiplyScalar(1/dist),d=clamp(dist,Math.abs(l1-l2)+.0001,l1+l2-.0001);
    const along=(l1*l1-l2*l2+d*d)/(2*d),height=Math.sqrt(Math.max(0,l1*l1-along*along));
    const bend=pole.clone().sub(a);bend.addScaledVector(axis,-bend.dot(axis));
    if(bend.lengthSq()<.000001)bend.set(0,1,0).addScaledVector(axis,-axis.y);
    const elbow=a.clone().addScaledVector(axis,along).addScaledVector(bend.normalize(),height);
    rioRiderAim(first,second.position,elbow);
    rioRiderAim(second,end.position,a.clone().addScaledVector(axis,d));
  }
  function rioRiderPlaceModel(craft,localAnchor,visual,lean=0){
    const group=craft.group;group.updateWorldMatrix(true,true);playerGroup.updateWorldMatrix(true,true);
    const hullQ=group.getWorldQuaternion(new THREE.Quaternion());
    playerModel.quaternion.copy(playerGroup.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(hullQ))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),lean));
    playerModel.position.set(0,0,0);playerModel.updateWorldMatrix(true,true);
    // Match the pelvis to the saddle instead of estimating the vertical offset.
    const current=visual?visual.byName.hips.localToWorld(new THREE.Vector3(0,1.18,0)):playerModel.localToWorld(new THREE.Vector3(0,.94,0));
    playerModel.position.add(playerGroup.worldToLocal(group.localToWorld(localAnchor.clone())).sub(playerGroup.worldToLocal(current)));
    playerModel.updateWorldMatrix(true,true);
  }
  function rioJetRiderPose(boat,visual){
    const hull=boat.group,handle=hull.userData.aquaticHandle;
    if(!handle)return;
    playerGroup.scale.setScalar(1);
    if(visual?.byName){
      const rig=visual.byName,scale=visual.group.getWorldScale(new THREE.Vector3()).x,lean=.41;
      rioRiderPlaceModel(boat,new THREE.Vector3(0,.81,-.18),visual,lean);
      const q=hull.getWorldQuaternion(new THREE.Quaternion());
      for(const side of [-1,1]){
        const hand=rig['hand'+side],foot=rig['ankle'+side];
        // Wrist sits immediately behind the centre of the rubber grip.
        const grip=handle.localToWorld(new THREE.Vector3(side*.30,0,0));
        const handQ=handle.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2));
        const wrist=grip.clone().sub(new THREE.Vector3(0,-.070,0).multiplyScalar(scale).applyQuaternion(handQ));
        rioRiderTwoLink(rig['shoulder'+side],rig['elbow'+side],hand,wrist,hull.localToWorld(new THREE.Vector3(side*.65,.60,.05)));
        hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(handQ));
        for(let i=0;i<4;i++)rig['finger'+side+'-'+i]?.rotation.set(-.72-i*.055,0,0);
        // The sole lands on the tread, with the knee bent and pointing forward.
        const ankle=hull.localToWorld(new THREE.Vector3(side*.39,.42,-.03)).add(new THREE.Vector3(0,.078*scale,0).applyQuaternion(q));
        rioRiderTwoLink(rig['hip'+side],rig['knee'+side],foot,ankle,hull.localToWorld(new THREE.Vector3(side*.43,.72,.70)));
        foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
      }
      return;
    }
    const parts=playerModel.userData.parts;if(!parts)return;
    // The rigid toy model's limbs are not articulated; keep its normal silhouette,
    // fit its proportions to the saddle and reach the actual grip with each arm.
    playerModel.scale.setScalar(.60);
    rioRiderPlaceModel(boat,new THREE.Vector3(0,.78,-.14),null,.15);
    for(const side of [-1,1]){
      const arm=side<0?parts.leftArm:parts.rightArm,leg=side<0?parts.leftLeg:parts.rightLeg;
      rioRiderAim(arm,new THREE.Vector3(0,-.82,.02),handle.localToWorld(new THREE.Vector3(side*.30,0,0)));
      rioRiderAim(leg,new THREE.Vector3(0,-.82,.09),hull.localToWorld(new THREE.Vector3(side*.39,.42,-.03)));
    }
  }
  // SUP: both feet are planted on the deck. One hand holds the T grip,
  // the other the shaft. A full stroke places the blade in the water,
  // pulls aft and recovers above the surface without sliding either foot.
  function rioSupRiderPose(boat,visual,paddle){
    const hull=boat.group,rig=visual?.byName,parts=playerModel.userData.parts;
    const state=player.boat,command=mobilityThrottleIntent(input.z||0,state.speed);
    const power=clamp(Math.abs(command.throttle),0,1);
    if(power>.05||!state.supVisualSide)state.supVisualSide=state.waterSide<0?-1:1;
    const side=state.supVisualSide;
    const cycle=((state.waterPhase||0)%(Math.PI*2))/(Math.PI*2);
    const drive=cycle<.58,progress=drive?cycle/.58:(cycle-.58)/.42;
    const sweep=(drive?lerp(.32,-.37,progress):lerp(-.37,.32,progress))*power*(command.throttle<0?-1:1);
    const recovery=(drive?0:Math.sin(progress*Math.PI)*.24)*power+(1-power)*.20;
    const q=hull.getWorldQuaternion(new THREE.Quaternion());
    const deckY=.085+.022*Math.sqrt(1-(.20/.365)**2);
    const local=(x,y,z)=>hull.localToWorld(new THREE.Vector3(x,y,z));
    playerGroup.scale.setScalar(1);
    if(rig){
      const size=visual.group.getWorldScale(new THREE.Vector3()).x;
      // Solve the standing height from the avatar's actual leg lengths.
      const hip=rig.hip1.getWorldPosition(new THREE.Vector3()),knee=rig.knee1.getWorldPosition(new THREE.Vector3()),ankle=rig.ankle1.getWorldPosition(new THREE.Vector3());
      const leg=hip.distanceTo(knee)+knee.distanceTo(ankle);
      const pelvis=local(0,deckY,-.17).add(new THREE.Vector3(0,.078*size+leg*.94,0).applyQuaternion(q));
      rioRiderPlaceModel(boat,hull.worldToLocal(pelvis),visual,.075+power*.07);
      for(const footSide of[-1,1]){
        const foot=rig['ankle'+footSide];
        const ankleTarget=local(footSide*.20,deckY,-.17).add(new THREE.Vector3(0,.078*size,0).applyQuaternion(q));
        rioRiderTwoLink(rig['hip'+footSide],rig['knee'+footSide],foot,ankleTarget,local(footSide*.22,.45,.58));
        foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
      }
      const high=-side,low=side,shoulder=rig['shoulder'+high].getWorldPosition(new THREE.Vector3());
      // The paddle length is fixed for this avatar; angle and height vary.
      const scale=size*1.48;
      const blade=local(side*.78,-.13+recovery,sweep+.10);
      const top=shoulder.clone().add(new THREE.Vector3(side*.36,.05+recovery*.70,.14+sweep*.20).applyQuaternion(q));
      // Keep the shaft rigid while adjusting its pitch to the water surface.
      // During the stroke, the blade enters the water; recovery clears it.
      const shaft=top.clone().sub(blade).normalize();
      const tipLimit=power>.05&&drive?-.045:.025+recovery*.18;
      const requiredY=clamp((top.y-tipLimit)/(2.10*scale),0,.98);
      const deepestY=clamp((top.y+.35)/(2.10*scale),requiredY,.98);
      const oldY=shaft.y,newY=power>.05&&drive?clamp(oldY,requiredY,deepestY):Math.min(oldY,requiredY);
      if(Math.abs(oldY-newY)>.0001){
        const horizontal=Math.sqrt(Math.max(1e-8,1-oldY*oldY)),factor=Math.sqrt(1-newY*newY)/horizontal;
        shaft.x*=factor;shaft.z*=factor;shaft.y=newY;shaft.normalize();
      }
      const front=new THREE.Vector3(0,0,1).applyQuaternion(q),across=shaft.clone().cross(front).normalize(),normal=across.clone().cross(shaft).normalize();
      const paddleQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,shaft,normal));
      paddle.scale.setScalar(scale);paddle.quaternion.copy(playerGroup.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(paddleQ));
      paddle.position.copy(playerGroup.worldToLocal(top.clone().addScaledVector(shaft,-.73*scale)));
      paddle.updateWorldMatrix(true,true);
      for(const handSide of[high,low]){
        const hand=rig['hand'+handSide],grip=paddle.localToWorld(new THREE.Vector3(0,handSide===high?.73:.36,0));
        const shoulder=rig['shoulder'+handSide].getWorldPosition(new THREE.Vector3());
        const handDir=grip.clone().sub(shoulder).normalize();
        const handQ=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),handDir);
        const wrist=grip.clone().sub(new THREE.Vector3(0,-.070,0).multiplyScalar(size).applyQuaternion(handQ));
        rioRiderTwoLink(rig['shoulder'+handSide],rig['elbow'+handSide],hand,wrist,local(handSide*.58,.60,.22));
        hand.quaternion.copy(hand.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(handQ));
        for(let i=0;i<4;i++)rig['finger'+handSide+'-'+i]?.rotation.set(-.78-i*.045,0,0);
      }
      return;
    }
    // Preserve the selected toy avatar, using its rigid limb pivots.
    if(parts){
      playerModel.scale.setScalar(.60);playerModel.userData.jetRiderScale=true;
      const legLength=parts.rightLeg.localToWorld(new THREE.Vector3(0,-.82,.09)).distanceTo(parts.rightLeg.getWorldPosition(new THREE.Vector3()));
      const anchor=local(0,deckY,-.17).add(new THREE.Vector3(0,legLength*.98,0).applyQuaternion(q));
      rioRiderPlaceModel(boat,hull.worldToLocal(anchor),null,.09);
      for(const s of[-1,1])rioRiderAim(s<0?parts.leftLeg:parts.rightLeg,new THREE.Vector3(0,-.82,.09),local(s*.20,deckY,-.17));
      const scale=.80,top=local(side*.10,1.47,.24),blade=local(side*.78,-.13+recovery,sweep+.10),shaft=top.clone().sub(blade).normalize();
      paddle.scale.setScalar(scale);paddle.quaternion.copy(playerGroup.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),shaft)));
      paddle.position.copy(playerGroup.worldToLocal(top.clone().addScaledVector(shaft,-.73*scale)));paddle.updateWorldMatrix(true,true);
      for(const s of[-1,1])rioRiderAim(s<0?parts.leftArm:parts.rightArm,new THREE.Vector3(0,-.82,.02),paddle.localToWorld(new THREE.Vector3(0,s===-side?.73:.36,0)));
    }
  }
  function rioBoatRiderPose(visual){
    const boat=player.boating&&world.boat?.rioBerth?world.boat:null,paddle=rioMap.coastalDock?.paddle;
    rioAquaticWake(boat);
    if(paddle)paddle.visible=boat?.kind==='board';
    if(!boat){if(playerModel.userData.jetRiderScale){playerModel.scale.setScalar(1);delete playerModel.userData.jetRiderScale;}playerModel.position.x=0;playerModel.position.z=0;return;}
    const p=boat.driver,board=boat.kind==='board',surf=boat.kind==='surf';
    playerModel.position.set(p.x||0,(playerModel.userData.baseY||0)+(board||surf?0:-.47)+(player.boat.waterHeave||0),p.z||0);
    playerModel.rotation.x=player.boat.waterPitch||0;playerModel.rotation.z=player.boat.waterRoll||0;playerModel.rotation.y=0;
    if(boat.kind==='jet'&&!player.boat.passengerOf){
      if(!visual){playerModel.userData.jetRiderScale=true;}
      rioJetRiderPose(boat,visual);return;
    }
    if(playerModel.userData.jetRiderScale){playerModel.scale.setScalar(1);delete playerModel.userData.jetRiderScale;}
    if(surf){
      const rig=visual?.byName,parts=playerModel.userData.parts,lean=player.boat.steerVisual||0;
      if(rig){for(const side of[-1,1]){rig['shoulder'+side].rotation.set(-.25,0,-side*.95);rig['hip'+side].rotation.x=-.28;rig['knee'+side].rotation.x=.48;}}
      else if(parts){parts.rightArm.rotation.set(-.25,0,-.95);parts.leftArm.rotation.set(-.25,0,.95);parts.rightLeg.rotation.set(-.14,0,.17);parts.leftLeg.rotation.set(.14,0,-.17);}
      playerModel.rotation.y=Math.PI/2;playerModel.rotation.z=(player.boat.waterRoll||0)+lean*.08;return;
    }
    if(!board||!paddle||player.boat.passengerOf)return;
    rioSupRiderPose(boat,visual,paddle);
  }
