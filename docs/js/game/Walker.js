import { Guardian, PARTS, NEXUS_HP, NEXUS_PHASE_NAMES } from './Guardian.js';
import * as T from '../../vendor/three/three.module.min.js';
import { GeometryBatch, mergeTransformed } from '../utilities/geometry.js';

// Per-type merged-geometry cache. Each walker type builds its batched assemblies
// (body / legs / guns / packs) once; later spawns reuse the merged geometry instead
// of re-running the merge, which removes the 100-150 ms activation hitches observed
// when walker waves spawn (see reports/final frame profiling). The key set is
// bounded (one entry per type+slot), so the cache is retained across sessions;
// disposeWalkerCache() is provided for tests and full page teardown only.
const WALKER_GEOMETRY_CACHE = new Map();

function cachedWalkerGeometry(type, slot, parts, cube, joint, armour, hunter, isBody) {
  const key = type + ':' + slot;
  let entry = WALKER_GEOMETRY_CACHE.get(key);
  if (entry) return entry;
  const batch = new GeometryBatch();
  for (const [x,y,z,w,h,d,angle=0,key2='shell'] of parts)
    batch.add(key2, cube, x, y, z, 0, 0, angle, w, h, d);
  // Bake collars, vents and axle caps into the existing shell batch.
  // Mirrors the original per-instance branches exactly:
  //   body with >3 parts -> collar bake; non-body -> hip/shoulder caps; otherwise none.
  if (isBody && parts.length > 3) {
    batch.add('shell',armour,0,.25,0,0,.39,0,.96,.28,hunter?1.42:.68);
    batch.add('shell',joint,0,.41,hunter?.58:.08,0,0,0,.26,.21,.26);
    for (const s of [-1,1]) {
      batch.add('shell',joint,s*.43,.17,0,0,0,Math.PI/2,.37,.21,.37);
      batch.add('shell',armour,s*.29,.17,.27,.27,0,s*.18,.37,.39,.22);
      for (let j=0;j<3;j++) batch.add('shell',cube,s*.26,.05+j*.06,.394,0,0,0,.157,.022,.04);
    }
  } else if (!isBody && parts[0][1] < 0) {
    batch.add('shell',joint,0,-.4,.015,0,0,Math.PI/2,.27,.32,.27);
    batch.add('shell',armour,0,-.62,.045,0,0,0,.25,.28,.25);
  } else if (!isBody) {
    batch.add('shell',armour,0,.15,0,0,.39,0,.42,.2,.56);
    batch.add('shell',joint,0,-.16,.51,Math.PI/2,0,0,.27,.25,.27);
  }
  // Build one merged geometry per material key for this slot.
  entry = {};
  for (const [materialKey, list] of batch._groups) {
    const merged = mergeTransformed(list);
    if (merged) entry[materialKey] = merged;
  }
  batch._groups.clear();
  WALKER_GEOMETRY_CACHE.set(key, entry);
  return entry;
}

/** Dispose the shared walker geometry cache (session teardown). */
export function disposeWalkerCache() {
  for (const entry of WALKER_GEOMETRY_CACHE.values()) {
    for (const geometry of Object.values(entry)) geometry.dispose();
  }
  WALKER_GEOMETRY_CACHE.clear();
}

/**
 * Pre-build the cached geometry for the given walker types so the first spawn of
 * each type never pays the merge cost mid-frame. Called by GameSession at load
 * with the chapter's roster; ignores non-walker types.
 */
export function prewarmWalkerTypes(types) {
  const cube=new T.BoxGeometry();
  const joint=new T.CylinderGeometry(.5,.5,1,10);
  const armour=new T.CylinderGeometry(.41,.55,1,8);
  const bodyParts=(hunter)=>[[0,-.23,0,.52,.54,.44],[0,.12,0,.88,.42,hunter?1.2:.52],
    [0,.48,hunter?.62:.09,.42,.31,.35],
    [0,.48,hunter?.81:.27,.37,.074,.06,0,'eye'],
    [0,.1,.31,.23,.22,.13,.78,'eye']];
  const legParts=(side)=>[[0,-.22,0,.24,.5,.28,.1*side],[0,-.56,.01,.17,.4,.18],
    [0,-.39,.13,.27,.22,.18],[0,-.77,.085,.29,.16,.47]];
  const gunParts=(side)=>[[0,0,0,.29,.37,.46],[0,-.16,.28,.19,.24,.79],[0,-.16,.7,.15,.15,.08,0,'eye'],
    [side*.08,-.16,-.12,.09,.5,.14]];
  for (const type of types) {
    if (!WALKER_TYPES.has(type) || WALKER_GEOMETRY_CACHE.has(type+':body')) continue;
    const hunter=type==='hunter'||type==='temporal'||type==='stalker';
    cachedWalkerGeometry(type,'body',bodyParts(hunter),cube,joint,armour,hunter,true);
    cachedWalkerGeometry(type,'legL',legParts(-1),cube,joint,armour,hunter,false);
    cachedWalkerGeometry(type,'legR',legParts(1),cube,joint,armour,hunter,false);
    cachedWalkerGeometry(type,'gunL',gunParts(-1),cube,joint,armour,hunter,false);
    cachedWalkerGeometry(type,'gunR',gunParts(1),cube,joint,armour,hunter,false);
    if (type==='architect') {
      cachedWalkerGeometry(type,'pack',[[0,.11,-.39,.38,.42,.27,0,'eye']],cube,joint,armour,hunter,true);
      cachedWalkerGeometry(type,'spine',[[0,.72,-.18,.72,.14,.18,0,'eye'],[0,.72,-.18,.14,.65,.18,0,'eye']],cube,joint,armour,hunter,true);
    } else if (type==='bulwark') {
      cachedWalkerGeometry(type,'pack',[[0,.11,-.39,.38,.42,.27,0,'eye']],cube,joint,armour,hunter,true);
    }
  }
  cube.dispose();
  joint.dispose();
  armour.dispose();
}

const WALKER_TYPES = new Set(['spectre','stalker','architect','colossus','temporal','hunter','sentinel','titan','atlas','bulwark','nexus']);

/** Hinged walkers. One mesh per finish per independently animated assembly. */
export class Walker {
  constructor(type,{hpScale=1}={}){
    this.group=new T.Group();
    this.type=type;
    const hunter=type==='hunter'||type==='temporal'||type==='stalker';
    const nexus=type==='nexus';
    const bulwark=type==='bulwark';
    const heavy=type==='colossus'||type==='titan'||type==='atlas'||bulwark||nexus;
    this.scale=type==='colossus'?2.85:nexus?3.9:type==='atlas'?3.1:bulwark?1.95:heavy?1.72:hunter?.74:1;
    this.radius=this.scale*(hunter?.85:.69);
    this.group.scale.setScalar(this.scale);
    this.coreMaterial=new T.MeshBasicMaterial({color:0xff4822});
    this.glowMaterial=new T.MeshStandardMaterial({color:type==='temporal'?0x8750bc:heavy?0x936345:0x50687b,metalness:.55,roughness:.38});
    const mats={shell:this.glowMaterial,eye:this.coreMaterial};
    const cube=new T.BoxGeometry();
    const joint=new T.CylinderGeometry(.5,.5,1,10);
    const armour=new T.CylinderGeometry(.41,.55,1,8);
    const build=(parent,parts,slot,extraBody=false)=>{
      const entry = cachedWalkerGeometry(type, slot, parts, cube, joint, armour, hunter, extraBody);
      for (const [key, geometry] of Object.entries(entry)) {
        const mesh=new T.Mesh(geometry, mats[key]);
        mesh.name=type+':'+key;
        mesh.matrixAutoUpdate=false;
        mesh.receiveShadow=true;
        mesh.updateMatrix();
        parent.add(mesh);
      }
    };
    this.body=new T.Group();
    this.group.add(this.body);
    build(this.body,[
      [0,-.23,0,.52,.54,.44],[0,.12,0,.88,.42,hunter?1.2:.52],
      [0,.48,hunter?.62:.09,.42,.31,.35],
      [0,.48,hunter?.81:.27,.37,.074,.06,0,'eye'],
      [0,.1,.31,.23,.22,.13,.78,'eye'],
    ],'body',true);
    this.legs=[];this.guns=[];
    for(const side of [-1,1]){
      for(let j=0;j<(hunter?2:1);j++){
        const leg=new T.Group();
        this.group.add(leg);leg.position.set(side*.28,-.32,hunter?j-.5:0);
        build(leg,[[0,-.22,0,.24,.5,.28,.1*side],[0,-.56,.01,.17,.4,.18],
          [0,-.39,.13,.27,.22,.18],[0,-.77,.085,.29,.16,.47]],
          'leg'+(side<0?'L':'R'));
        this.legs.push(leg);
      }
      const gun=new T.Group();
      this.body.add(gun);gun.position.set(side*.56,.2,0);
      build(gun,[[0,0,0,.29,.37,.46],[0,-.16,.28,.19,.24,.79],[0,-.16,.7,.15,.15,.08,0,'eye'],
        [side*.08,-.16,-.12,.09,.5,.14]],
        'gun'+(side<0?'L':'R'));
      this.guns.push(gun);
    }
    if (type==='spectre') {
      this.glowMaterial.transparent=true;
      this.glowMaterial.color.setHex(0x364265);
    }
    if (type==='architect' || bulwark) {
      this.guard = new T.Mesh(new T.CylinderGeometry(.93,.93,1.72,14,1,true,-1.18,2.36),
        new T.MeshBasicMaterial({color:bulwark?0xff9b46:0x38fff2,opacity:.26,transparent:true,depthWrite:false,side:T.DoubleSide}));
      this.group.add(this.guard);
      build(this.body,[[0,.11,-.39,.38,.42,.27,0,'eye']],'pack',true);
      if (!bulwark) {
        this.glowMaterial.color.setHex(0x218077);
        build(this.body,[[0,.72,-.18,.72,.14,.18,0,'eye'],[0,.72,-.18,.14,.65,.18,0,'eye']],'spine',true);
      }
    }
    if(type==='atlas'||type==='nexus'||type==='colossus'){
      this.guardian=type==='colossus'
        ? new Guardian({name:'COLOSSUS',hp:[55,55,60,60,180],hpScale})
        : nexus
        ? new Guardian({hp:NEXUS_HP,name:'NEXUS PRIME',phases:NEXUS_PHASE_NAMES,hpScale})
        : new Guardian({hpScale});
      this.nodes=PARTS.map(([x,y,z])=>{
        const node=new T.Mesh(new T.IcosahedronGeometry(.74/this.scale,1),this.coreMaterial);
        node.position.set(x/this.scale,y/this.scale,z/this.scale);
        this.group.add(node);
        return node;
      });
    }
    cube.dispose();
    joint.dispose();
    armour.dispose();
  }
  update(dt,t,s){
    this.body.rotation.x=s.pitch*.6;
    this.coreMaterial.color.setHex(s.telegraph>.2?0xffffae:s.critical?0x61ffff:0xff4215);
    this.legs.forEach((leg,i)=>{leg.rotation.x=s.moving?Math.sin(t*8+i*Math.PI)*.43:0;});
    for(const gun of this.guns)gun.rotation.x=s.pitch*.4-s.telegraph*.25;
    this.guns[0].visible=!s.critical;
    if(this.guardian){
      this.coreMaterial.color.setHex(s.telegraph>.2?0xff4020:0xffb129);
      this.nodes.forEach((node,i)=>{node.visible=this.guardian.exposed(i);});
      this.guns[1].rotation.z=Math.sin(t)*.3;
    }
  }
  getMuzzleWorldPosition(i,out){
    return this.guns[this.guns[i].visible?i:1].localToWorld(out.set(0,-.16,.74));
  }
  // Body/leg/gun geometry is shared per type through WALKER_GEOMETRY_CACHE and must
  // not be freed per instance. Per-instance resources released here: the guard
  // cylinder (geometry + material) and the guardian node icosahedrons (materials
  // come from coreMaterial, which DroneSystem disposes).
  disposeParts(){
    this.guard?.material.dispose();
    this.guard?.geometry.dispose();
    this.nodes?.forEach(node=>node.geometry.dispose());
  }
}
