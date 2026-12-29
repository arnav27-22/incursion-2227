import { MISSION_WAVES } from './Mission.js';
import { CHAPTERS } from './Campaign.js';

function objective(title,x,z,brief,units=[],mode='use'){
  return {title,x,z,brief,mode,enemies:units.map(([type,x,z,y,fixed])=>({type,x,z,y,fixed}))};
}

const grid=[
  objective('Restore market relay',-19,-16,'Activate the cyan terminal. Watch for scouts on both sides.',[
    ['scout',-4,-31],['scout',-24,1],['basic',4,-11]]),
  objective('Restart transformer bank',19,3,'Use the barricades against the sentinels. Arc fire interrupts their aim.',[
    ['sentinel',15,15],['sentinel',23,-16],['hunter',4,10]]),
  objective('Reconnect defence uplink',-18,33,'A heavy patrol guards the last junction. Hold the relay.',[
    ['reinforced',-2,42],['hunter',-21,15],['scout',9,25]]),
  objective('Cross the north gate',0,48,'Power restored. Reach the collapsed transit line.'),
];
const wreck=[
  objective('Reach the broken viaduct',13,-16,'Roof sentries cover the approaches. Use the lower gallery or the outer road.',[
    ['sentinel',22,9,7.3,true],['hunter',-4,-29],['scout',4,-9]],'ambush'),
  objective('Release maintenance unit',0,8,'Activate the trapped repair unit under the highway. Protect it from hunters.',[
    ['hunter',-2,-1],['hunter',2,18],['sentinel',-1,-13]]),
  objective('Intercept the heavy Titan',-14,28,'Destroy its armour and exposed core before leaving the district.',[
    ['titan',-20,39],['scout',10,35],['sentinel',-22,9,7.3,true]],'ambush'),
  objective('Enter military checkpoint',0,48,'The launch base is ahead. Secure an escape route.'),
];

// Phase 5 future-city operations. Each objective uses the same interact /
// ambush contract as earlier sectors so Operations.js stays data-driven.
const neoMeridianA=[
  objective('Secure landing zone',0,-24,'Re-entry complete. Clear the scouts screening the plaza.',[
    ['scout',-9,-10],['scout',9,-10],['hunter',0,0]],'ambush'),
  objective('Stabilise civic relay',-16,-4,'Reconnect the relay. Reaver frames patrol the arcade.',[
    ['reaver',-8,8],['sentinel',14,4],['scout',18,-12]]),
  objective('Break Bulwark checkpoint',16,10,'A Bulwark walker blocks the arterial. Hit its exposed core.',[
    ['bulwark',18,20],['temporal',4,16],['hunter',-10,14]],'ambush'),
  objective('Restore transit uplink',-16,28,'Use the holo-terminal to reopen the citadel lane.',[
    ['reaver',-6,36],['reaver',10,34],['scout',18,28]]),
  objective('Reach Neon Citadel gate',0,47,'Route open. Advance to the citadel gate.'),
];
const neoMeridianB=[
  objective('Breach neon arcade',10,-26,'Scouts and a Reaver guard the arcade entrance.',[
    ['scout',2,-12],['scout',16,-12],['reaver',10,0]],'ambush'),
  objective('Silence Reaver patrol',-14,-12,'Two Reaver frames sweep the western plaza. Arc fire staggers them.',[
    ['reaver',-8,4],['reaver',-20,8],['temporal',0,12]]),
  objective('Disable Bulwark shield wall',14,8,'Flank the Bulwark and destroy its green Architect before it repairs the patrol.',[
    ['bulwark',14,20],['architect',4,14],['stalker',22,12]],'ambush'),
  objective('Cut citadel broadcast',0,24,'Shut down the broadcast terminal atop the plaza dais.',[
    ['sentinel',-8,32],['spectre',8,32],['reaver',0,40]]),
  objective('Reach NEXUS transit spire',0,47,'The spire lift leads into the citadel core.'),
];
const neoCore=[
  objective('Trace ghost signal',-12,-26,'The ghost signal routes through the relay pylons. Clear the scouts.',[
    ['scout',-20,-12],['scout',-4,-12],['reaver',-12,0]],'ambush'),
  objective('Purge relay phantoms',12,-10,'Watch for eyes in the shimmer. Eliminate the Architect to stop repairs.',[
    ['spectre',6,4],['spectre',18,2],['architect',12,-20]]),
  objective('Destroy data core guard',0,12,'A Bulwark guards the data core. Flank its shield.',[
    ['bulwark',0,24],['temporal',-12,16],['hunter',12,16]],'ambush'),
  objective('Collapse ghost tunnel',-14,30,'Overload the terminal. Break the amber nodes on the Colossus to expose its core.',[
    ['colossus',-6,38],['reaver',8,38],['scout',-20,24],['stalker',20,24]]),
  objective('Reach citadel core lift',0,47,'The core lift is open. NEXUS PRIME waits above.'),
];
const nexus=[
  objective('Breach outer firewall',0,-24,'Reavers screen the citadel approach. Break through.',[
    ['reaver',-10,-8],['reaver',10,-8],['scout',0,4]],'ambush'),
  objective('Disable shield pylons',-14,2,'Two sentinels and a hunter guard the pylon terminal.',[
    ['sentinel',-20,14],['sentinel',-6,16],['hunter',-14,26]]),
  objective('Destroy guard frames',14,14,'A Bulwark leads the final guard. Clear the courtyard.',[
    ['bulwark',16,26],['reaver',4,22],['hunter',24,16]],'ambush'),
  objective('Defeat NEXUS PRIME',0,20,'Break its firewall shields, armour lattice and exposed core. Use cover.',[
    ['nexus',0,32]],'ambush'),
];

export function operations(chapter){
  if(!chapter)return MISSION_WAVES;
  const sources=[null,grid,wreck,launch,null,null,null,null,null,neoMeridianA,neoMeridianB,neoCore,nexus];
  const source=sources[chapter]||grid;
  return source.map((op,index)=>({...op,index,label:CHAPTERS[chapter]+' · '+(index+1)}));
}

export function beginObjective(g,restore) {
  const w=g.mission.wave;
  if(restore){
    const previous=g.mission.waves[w.index-1];
    const p=g.physics;
    p.x=previous?.x??0;p.z=(previous?.z??-35)-2;
    g.camYaw=Math.atan2(p.x-w.x,p.z-w.z);
    g.modelYaw=g.camYaw+Math.PI;
    g._syncAvatar(0);g._updateCamera(0);
  }
  g.activated=false;
  g.city.marker.visible=true;
  g.city.marker.position.set(w.x,0,w.z);
  g.city.hangar?.reset(w.index);
  g.arms.ammo=5;
  g.player.health=Math.max(g.player.health,65);
}

export function objectiveReady(g){
  const w=g.mission.wave;
  const distance=Math.hypot(w.x-g.physics.x,w.z-g.physics.z);
  if(!g.activated){
    if(w.mode==='ambush' ? distance>16 : distance>3.6 || !g.interact)return false;
    g.activated=true;
    g.city.marker.visible=false;
    g.drones.spawnWave(w);
    g._emitSound('playTerminal');
    g.city.hangar?.activate(w.index,g);
  }
  if(g.city.hangar?.busy){
    if(g.interact && g.city.hangar.time>.1)g.city.hangar.skip=true;
    return false;
  }
  return !g.drones.aliveCount;
}

export function navigation(g){
  const w=g.mission.wave;
  let target=w,nearest=Infinity;
  if(g.activated){
    for(const d of g.drones.drones){
      const dist=Math.hypot(d.x-g.physics.x,d.z-g.physics.z);
      if(dist<nearest){nearest=dist;target=d;}
    }
  }
  const dx=target.x-g.physics.x,dz=target.z-g.physics.z;
  const delta=Math.atan2(-dx,-dz)-g.camYaw;
  const dist=Math.hypot(dx,dz);
  const heading=Math.cos(delta)>.97?'▲':Math.cos(delta)<-.94?'▼':Math.sin(delta)<0?'▶':'◀';
  const prompt=g.activated ? target.spec?.label || 'Stand by' :
    (dist<=3.6 && w.mode!=='ambush'?'[T] ':'')+w.title;
  return heading+' '+Math.ceil(dist)+' m · '+prompt;
}

const launch=[
  objective('Disable west battery',-19,-12,'Break the anti-air link beside the missile tubes.',[['sentinel',-14,-21],['scout',-5,2]]),
  objective('Disable east battery',19,-12,'Bypass the second launch interlock.',[['hunter',11,-29],['sentinel',18,3]]),
  objective('Restore hangar power',-16,12,'Bring the blast doors and gantry online.',[['basic',-3,1],['reinforced',-20,22]]),
  objective('Defeat ATLAS-9',0,17,'Fire at amber nodes, then generators and the exposed core. Use cover.',[['atlas',1,25]],'ambush'),
  objective('Open blast door',6,28,'Use the amber override at the entrance.'),
  objective('Board STRATOS-X1',3,42,'Move beside the canopy and board. T skips boarding once started.'),
];
