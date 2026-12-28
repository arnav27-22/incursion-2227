import * as T from '../../vendor/three/three.module.min.js';
import { nearestColliderHit } from './Collision.js';
import { LOADOUT } from './Campaign.js';

export const ARMS = [
  {cost:4, delay:.16, heat:.085, damage:20},
  {cost:19,delay:.52,heat:.12, damage:36},
  {cost:2,delay:.075,heat:.072,damage:18},
  {cost:5,delay:.95,heat:.24,damage:100},
  {cost:0,delay:.32,heat:0,damage:54},
];

export class Arsenal {
  constructor() { this.reset(); }
  reset() {
    this.index=0;
    this.heat=ARMS.map(()=>0);
    this.locked=ARMS.map(()=>false);
    this.combo=this.timer=this.charge=this.gravity=this.fieldCd=this.drive=this.meter=0;
    this.ammo=5;
    this.wheel=false;
    this.airDash=this.boosted=false;
  }
  select(index) {
    if (!ARMS[index]) return;
    this.index=index;
    this.charge=this.combo=0;
    this.wheel=false;
  }
  update(dt,held) {
    for (const key of ['timer','gravity','fieldCd','drive']) this[key]=Math.max(0,this[key]-dt);
    if(!this.timer)this.combo=0;
    this.charge=held && this.index===2 ? Math.min(1,this.charge+dt*2.3) : 0;
    for(let i=0;i<ARMS.length;i++){
      const rate=this.drive ? .8 : held && i===this.index && !this.locked[i] ? .09 : .43;
      this.heat[i]=Math.max(0,this.heat[i]-rate*dt);
      if(this.heat[i]<.15)this.locked[i]=false;
    }
  }
  trigger(player){
    const i=this.index,w=ARMS[i];
    if(this.wheel || this.locked[i] || (i===2 && this.charge<1) || (i===3 && !this.ammo))return false;
    if(w.cost && !player.consumeShotEnergy(w.cost))return false;
    if(i===3)this.ammo--;
    if(i===4){this.combo=this.combo%3+1;this.timer=.85;}
    this.heat[i]=Math.min(1,this.heat[i]+w.heat);
    if(this.heat[i]>=1)this.locked[i]=true;
    return true;
  }
  ability(key,g){
    const p=g.physics;
    if(key==='KeyG' && !this.fieldCd && g.player.consumeShotEnergy(35)){
      this.gravity=4;this.fieldCd=12;this.x=p.x;this.z=p.z;
      g._emitSound('playShockwave');
    }
    if(key==='KeyV' && this.meter>=100){
      this.meter=0; this.drive=7; g._emitSound('playOverdrive');
    }
    if(key==='KeyB' && !this.boosted && g.player.consumeShotEnergy(22)){
      p.vy=8.4;p.grounded=false;this.boosted=true;g._emitSound('playJump');
    }
  }
  get label(){
    const i=this.index;
    const suffix=i===4 ? '  ×'+(this.combo||1) : i===3 ? '  '+this.ammo+' rounds' :
      this.locked[i] ? '  COOLING' : i===2&&this.charge<1 ? '  Charge '+Math.round(this.charge*100)+'%' :
      '  Heat '+Math.round(this.heat[i]*100)+'%';
    return LOADOUT[i]+suffix;
  }
}

export function clearLine(a,b,boxes) {
  return !nearestColliderHit(a.x,a.y,a.z,b.x-a.x,b.y-a.y,b.z-a.z,1,boxes);
}

/** Weapon modules use the original right-hand socket. */
export class Gear {
  constructor(game) {
    this.groups=[null];
    this.materials=[new T.MeshStandardMaterial({color:0x273645,metalness:.7}),
      new T.MeshStandardMaterial({color:0xd3cdbf}),new T.MeshBasicMaterial({color:0x65efff}),
      new T.MeshBasicMaterial({color:0xff7929})];
    this.box=new T.BoxGeometry();
    for(let i=1;i<5;i++){
      const group=new T.Group();
      this.groups.push(group);
      const block=(x,y,z,w,h,d,m)=>{
        const part=new T.Mesh(this.box,this.materials[m]);
        part.position.set(x,y,z);part.scale.set(w,h,d);group.add(part);return part;
      };
      block(0,-.045,0,.07,.21,.07,0);
      if(i===4){
        block(0,.06,0,.26,.045,.13,1);
        block(0,.55,0,.05,1,.105,2);
        block(0,.48,-.056,.07,.78,.04,0);
      }else{
        block(0,0,.14,.14,.15,.55,0);
        block(0,.07,.13,.145,.06,.36,1);
        if(i===1)for(const side of [-1,1]){
          block(side*.09,0,.49,.065,.085,.37,1);
          block(side*.09,0,.68,.062,.069,.08,2);
        }
        if(i===2){
          block(0,.03,.66,.08,.09,.62,2);
          for(let j=0;j<5;j++)block(0,.03,.46+j*.11,.15,.16,.045,0);
        }
        if(i===3)for(let j=0;j<3;j++){
          block(0,.04,.31+j*.19,.26,.24,.175,1);
          block(0,.04,.41+j*.19,.24,.22,.035,3);
        }
      }
    }
    this.orb=new T.Mesh(new T.SphereGeometry(.16,8,6),this.materials[3]);
    this.field=new T.Mesh(new T.SphereGeometry(9,18,12),new T.MeshBasicMaterial({
      color:0x9570ff,transparent:true,opacity:.18,wireframe:true,depthWrite:false,side:T.DoubleSide}));
    game.scene.add(this.orb,this.field);
    this.field.visible=this.orb.visible=false;
    this.origin=new T.Vector3();
    this.end=new T.Vector3();
    this.attach(game);
  }
  /** (Re)bind the weapon modules to the active avatar's Weapon socket. */
  attach(game) {
    const joint=game.playerModel.groups.Weapon;
    for(let i=1;i<5;i++)joint.add(this.groups[i]);
    this.base=joint.children.filter(x=>x.isMesh);
  }
  sync(g) {
    const a=g.arms;
    for(const part of this.base)part.visible=a.index===0;
    g.playerModel.setPrimaryWeaponVisible?.(a.index===0);
    for(let i=1;i<5;i++)this.groups[i].visible=a.index===i;
    this.groups[4].rotation.x=.5+(a.combo%2?1:-1)*g.recoil*1.8;
    this.groups[4].rotation.z=(a.combo-2)*g.recoil;
    this.groups[1].rotation.z=g.recoil*.4;
    this.groups[2].scale.y=1+a.charge*.5;
    this.groups[3].position.z=-g.recoil*.11;
    g.playerModel.muzzle.position.z=[.927,.72,.98,.82,.1][a.index];
    this.field.visible=a.gravity>0;
    if(a.gravity)this.field.position.set(a.x,0,a.z);
    g.playerModel.materials.shell.emissive.setHex(a.drive ? 0x184755 : 0);
  }
  launch(g,point){
    this.origin.copy(g._muzzlePos);this.end.copy(point);
    this.orb.position.copy(this.origin);this.orb.visible=true;
    this.t=0;this.duration=Math.max(.12,this.origin.distanceTo(this.end)/38);
  }
  update(g,dt){
    if(!this.orb.visible)return;
    this.t+=dt;
    this.orb.position.lerpVectors(this.origin,this.end,Math.min(1,this.t/this.duration));
    if(this.t<this.duration)return;
    this.orb.visible=false;
    const b=this.end;
    g.effects.explosion(b.x,b.y,b.z,{reinforced:true});
    g._emitSound('playExplosion',true,b);
    for(const d of [...g.drones.drones]){
      if(!d.alive || b.distanceTo(d)>7 || !clearLine(b,d,g.colliders))continue;
      g.drones.damageDrone(d,100,'nova-'+g.shotSequence);
      if(d.alive)g.drones._moveDrone(d,(d.x-b.x)*5,(d.z-b.z)*5,.04);
    }
  }
  dispose(){
    this.box.dispose();this.orb.geometry.dispose();this.field.geometry.dispose();this.field.material.dispose();
    for(const m of this.materials)m.dispose();
  }
}
