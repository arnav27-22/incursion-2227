import { Guardian, PARTS, NEXUS_HP, NEXUS_PHASE_NAMES } from './Guardian.js';
import * as T from '../../vendor/three/three.module.min.js';
import { GeometryBatch } from '../utilities/geometry.js';

/** Hinged walkers. One mesh per finish per independently animated assembly. */
export class Walker {
  constructor(type,{hpScale=1}={}){
    this.group=new T.Group();
    const hunter=type==='hunter'||type==='temporal';
    const nexus=type==='nexus';
    const bulwark=type==='bulwark';
    const heavy=type==='titan'||type==='atlas'||bulwark||nexus;
    this.scale=nexus?3.9:type==='atlas'?3.1:bulwark?1.95:heavy?1.72:hunter?.74:1;
    this.radius=this.scale*(hunter?.85:.69);
    this.group.scale.setScalar(this.scale);
    this.coreMaterial=new T.MeshBasicMaterial({color:0xff4822});
    this.glowMaterial=new T.MeshStandardMaterial({color:type==='temporal'?0x8750bc:heavy?0x936345:0x50687b,metalness:.55,roughness:.38});
    const mats={shell:this.glowMaterial,eye:this.coreMaterial};
    const cube=new T.BoxGeometry();
    const build=(parent,parts)=>{
      const batch=new GeometryBatch();
      for(const [x,y,z,w,h,d,angle=0,key='shell'] of parts)
        batch.add(key,cube,x,y,z,0,0,angle,w,h,d);
      batch.build(parent,mats,{name:type});
    };
    this.body=new T.Group();
    this.group.add(this.body);
    build(this.body,[
      [0,-.23,0,.52,.54,.44],[0,.12,0,.88,.42,hunter?1.2:.52],
      [0,.48,hunter?.62:.09,.42,.31,.35],
      [0,.48,hunter?.81:.27,.37,.074,.06,0,'eye'],
      [0,.1,.31,.23,.22,.13,.78,'eye'],
    ]);
    this.legs=[];this.guns=[];
    for(const side of [-1,1]){
      for(let j=0;j<(hunter?2:1);j++){
        const leg=new T.Group();
        this.group.add(leg);leg.position.set(side*.28,-.32,hunter?j-.5:0);
        build(leg,[[0,-.22,0,.24,.5,.28,.1*side],[0,-.56,.01,.17,.4,.18],
          [0,-.39,.13,.27,.22,.18],[0,-.77,.085,.29,.16,.47]]);
        this.legs.push(leg);
      }
      const gun=new T.Group();
      this.body.add(gun);gun.position.set(side*.56,.2,0);
      build(gun,[[0,0,0,.29,.37,.46],[0,-.16,.28,.19,.24,.79],[0,-.16,.7,.15,.15,.08,0,'eye'],
        [side*.08,-.16,-.12,.09,.5,.14]]);
      this.guns.push(gun);
    }
    if(type==='atlas'||type==='nexus'){
      this.guardian=nexus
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
  disposeParts(){this.group.traverse(o=>o.geometry?.dispose());}
}
