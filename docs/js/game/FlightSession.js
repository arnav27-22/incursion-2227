import * as T from '../../vendor/three/three.module.min.js';
import { buildSkyAndLights } from './City.js';
import { Effects } from './Effects.js';
import { Stratos } from './Stratos.js';
import { flightState, fly, nextLeg, strike, ALTITUDES } from './FlightPhysics.js';
import { startPoint } from './Campaign.js';
import { clamp } from './Collision.js';
import { FlightWorld } from './FlightWorld.js';
import { scaleIncoming } from './Difficulty.js';
import { radioLine } from './Radio.js';

export class FlightSession {
  constructor(renderer,profile,options){
    Object.assign(this,options);
    this.chapter=4;
    this.scene=new T.Scene();
    this.scene.environment=options.environment;
    this.camera=new T.PerspectiveCamera(66,1,.08,1600);
    this.sky=buildSkyAndLights(this.scene,{...profile,shadows:false});
    this.plane=new Stratos(profile.tier);
    this.scene.add(this.plane.root);
    this.world=new FlightWorld(this.scene,this.sky,profile);
    this.effects=new Effects(this.scene,{maxParticles:140});
    this.look=new T.Vector3();this.aim=new T.Vector3();this.eye=new T.Vector3();
    this.enemy=new T.Group();
    const alloy=new T.MeshStandardMaterial({color:0x28344b,metalness:.7});
    const red=new T.MeshBasicMaterial({color:0xff4324});
    for(const s of [-1,1]){
      const wing=new T.Mesh(new T.BoxGeometry(5,.35,2),alloy);
      wing.position.x=s*2.45;wing.rotation.y=s*.53;this.enemy.add(wing);
      const motor=new T.Mesh(new T.CylinderGeometry(.45,.68,3.3,8),alloy);
      motor.rotation.x=Math.PI/2;motor.position.x=s*1.25;this.enemy.add(motor);
      const flare=new T.Mesh(new T.SphereGeometry(.48,8,6),red);
      flare.position.set(s*1.25,0,-1.68);this.enemy.add(flare);
    }
    const fin=new T.Mesh(new T.ConeGeometry(1,6,6),alloy);
    fin.rotation.x=Math.PI/2;this.enemy.add(fin);
    this.missile=new T.Mesh(new T.SphereGeometry(.41,6,5),new T.MeshBasicMaterial({color:0x67ffff}));
    this.bolt=new T.Mesh(new T.SphereGeometry(.79,6,5),red);
    this.boltVelocity=new T.Vector3();
    this.scene.add(this.enemy,this.missile,this.bolt);
    this.reset(options.checkpoint||startPoint(4));
  }
  reset(cp){
    this.f=flightState(cp.waveIndex);
    this.f.hull=Math.max(65,cp.health);
    this.elapsed=cp.elapsed;this.kills=cp.enemiesDefeated;
    this.cockpit=!cp.waveIndex;this.finished=false;this.paused=false;
    this.lock=this.fireCd=this.missileCd=this.accumulator=this.reveal=this.time=0;
    this.enemy.visible=this.bolt.visible=this.missile.visible=false;
    this.approach=3;this.warning=false;
    this.effects.reset();this.world.reset();
    this.save();this.present(0);this.onRadio?.(radioLine(4,0));
  }
  save(){
    const f=this.f;
    this.waveCheckpoint={...startPoint(4,f.stage),altitude:ALTITUDES[f.stage],health:f.hull,
      elapsed:this.elapsed,enemiesDefeated:this.kills,defeatedScore:this.kills*240};
    this.onCheckpoint(this.waveCheckpoint);
    this.onWaveStart({label:'STRATOS-X1',count:3,title:['Runway clearance','Through the cloud deck','Escape corridor'][f.stage],
      brief:['T starts engines · W throttle · arrows pitch · Z chase view','Bank with A / D. Fire when locked or launch with Q.','Climb to 32 km. Eliminate the last interceptors.'][f.stage]});
  }
  resize(w,h){this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
  setReducedMotion(on){this.reducedMotion=on;}
  setPaused(value){this.paused=value;}
  setDifficulty(value){this.settings={...(this.settings||{}),difficulty:value||'standard'};}
  retryCheckpoint(){this.reset(this.waveCheckpoint);}
  restartMission(){this.reset(startPoint(4));}
  combat(dt,c){
    const f=this.f,enemy=this.enemy,pos=enemy.position;
    this.missileCd=Math.max(0,this.missileCd-dt);
    this.fireCd=Math.max(0,this.fireCd-dt);
    if(f.altitude>260 && !enemy.visible && this.kills<5 && (this.approach-=dt)<=0){
      enemy.visible=true;this.hp=100;this.attack=4.8;this.lock=0;this.pass=0;
      this.side=this.kills%2?-1:1;
      this.audio?.playDroneAlert();
    }
    if(enemy.visible){
      this.pass+=dt;
      // Pursuer overtakes then cuts across the player's heading. Bank to follow.
      const range=96+Math.cos(this.pass*.68)*36;
      const x=Math.sin(this.pass*.87)*.31+this.side*.11+f.bank*.37;
      const y=Math.sin(this.pass*.61)*.13;
      pos.set(x*range,(Math.sin(f.pitch)+y)*range,Math.cos(f.pitch)*range);
      enemy.rotation.z=.76*Math.cos(this.pass*.87);
      const before=this.lock;
      this.lock=clamp(this.lock+(Math.abs(x)<.34?1:-2)*dt,0,1);
      if(before<1 && this.lock===1)this.audio?.playLock();
      if(c.fire && this.fireCd<=0){
        this.fireCd=.115;
        const hit=this.lock>=1 || Math.abs(x)<.145;
        this.effects.spawnTracer(1,.1,4,hit?pos.x:0,hit?pos.y:Math.sin(f.pitch)*range,pos.z,{enemy:false});
        if(hit)this.hp-=7;
        this.audio?.playRifle();
      }
      if(c.missile && this.lock===1 && !this.missileCd){
        this.missileCd=5;this.missile.visible=true;this.missile.position.set(-2,-.5,1);
        this.audio?.playDodge();
      }
      if(this.missile.visible){
        this.aim.subVectors(pos,this.missile.position);
        if(this.aim.length()<5){this.hp-=76;this.missile.visible=false;}
        else this.missile.position.addScaledVector(this.aim.normalize(),dt*198);
      }
      this.attack-=dt;
      if(this.attack<1.4 && !this.warning){this.audio?.playDroneAlert();this.warning=true;}
      if(this.attack<=0){
        this.bolt.position.copy(pos);this.boltVelocity.copy(pos).negate().multiplyScalar(.8);
        this.bolt.visible=true;this.attack=5.1;this.warning=false;
      }
      if(this.hp<=0){
        enemy.visible=false;this.warning=false;this.missile.visible=false;
        this.effects.explosion(pos.x,pos.y,pos.z,{reinforced:true});this.audio?.playExplosion(true);
        this.kills++;this.approach=5;this.lock=0;
      }
    }
    if(this.bolt.visible){
      this.bolt.position.addScaledVector(this.boltVelocity,dt);
      this.bolt.position.x+=f.bank*dt*21;
      if(this.bolt.position.z<=1){
        if(Math.abs(this.bolt.position.x)<6)strike(f,scaleIncoming(18,this.settings?.difficulty||'standard'));
        this.bolt.visible=false;
      }
    }
  }
  update(dt){
    if(this.finished||this.paused)return;
    const input=this.input,k=input.keys,actions=input.actions,f=this.f;
    if(actions.has('KeyZ')||input.jumpQueued)this.cockpit=!this.cockpit;
    if(actions.has('KeyH'))f.auto=!f.auto;
    if(actions.has('KeyT')){
      if(!f.powered){f.powered=true;this.audio?.playIgnition();}
      else if(f.ignition<3)f.ignition=3;
      else if(this.reveal)this.reveal=5;
    }
    const look=input.consumeLook();
    const c={pitch:clamp(Number(k.has('ArrowUp'))-Number(k.has('ArrowDown'))-input.joyY-look.dy*.07,-1,1),
      bank:clamp(Number(k.has('KeyD')||k.has('ArrowRight'))-Number(k.has('KeyA')||k.has('ArrowLeft'))+input.joyX+look.dx*.06,-1,1),
      throttle:Number(k.has('KeyW'))-Number(k.has('KeyS')),brake:k.has('KeyS'),boost:k.has('ShiftLeft')||k.has('KeyB'),
      shield:input.shieldHeld,fire:input.fireHeld,missile:actions.has('KeyQ')||input.shockQueued};
    this.pendingMissile ||= c.missile;input.consumePresses();actions.clear();
    this.accumulator+=Math.min(.1,dt);
    const step=1/60;
    while(this.accumulator>=step && !this.finished){
      this.accumulator-=step;this.time+=step;
      if(!f.powered)continue;
      this.elapsed+=step;
      fly(f,c,step);
      c.missile=this.pendingMissile;this.pendingMissile=false;
      this.combat(step,c);
      this.world.advance(f,step);
      if(!f.hull){this.finish(false);break;}
      if(nextLeg(f,this.kills)){
        if(f.stage<2){f.stage++;this.save();if(f.stage===2)this.onRadio?.(radioLine(4,1));}
        else if((this.reveal+=step)>4.5)this.finish(true);
      }
    }
    this.effects.update(dt);
    this.audio?.flight(f);
    this.present(dt);
  }
  present(dt){
    const f=this.f,c=this.camera,root=this.plane.root;
    const power=f.ignition/3*(f.boost?1.6:.3+f.speed/440);
    root.rotation.set(-f.pitch,0,-f.bank,'YXZ');
    this.plane.pose(f.gear, 0, power, f.bank, f, this.fireCd || 0);
    this.eye.set(0,1.29,2.17);
    if(!this.cockpit)this.eye.set(0,4.1,-16);
    this.eye.applyAxisAngle(T.Object3D.DEFAULT_UP,0);
    this.eye.applyQuaternion(root.quaternion);
    if(!this.cockpit)this.eye.x*=.4;
    if(dt && !this.cockpit)c.position.lerp(this.eye,1-Math.exp(-dt*9));
    else c.position.copy(this.eye);
    this.look.set(0,Math.sin(f.pitch)*55+1,Math.cos(f.pitch)*55);
    if(this.reveal){
      const blend=Math.min(1,this.reveal*.55);
      this.cockpit=false;
      c.position.lerp(this.eye.set(7,3,-19),blend);
      this.look.lerp(this.aim.set(-6,3,22),blend);
    }
    c.up.set(Math.sin(f.bank)*.36,1,0);
    c.lookAt(this.look);
    c.fov=(this.cockpit?78:61)+f.speed*.029;
    c.updateProjectionMatrix();
    this.world.present(f,this.time,this.reducedMotion);
    this.sky.update(this.reducedMotion?0:this.time);
    this.aim.copy(this.enemy.position);c.updateMatrixWorld();this.aim.project(c);
  }
  finish(won){
    this.finished=true;this.audio?.stopFlight();
    const score=this.kills*240+Math.round(this.f.hull*5);
    const result={outcome:won?'victory':'defeat',healthRemaining:this.f.hull,score,defeatedScore:this.kills*240,
      timeSeconds:this.elapsed,enemiesDefeated:this.kills,healthBonus:Math.round(this.f.hull*5),timeBonus:0};
    this.onResult(result,{checkpoint:won?null:this.waveCheckpoint});
  }
  getHudState(){
    const f=this.f;
    const objective=!f.powered?'T · Start engines':f.ignition<3?'Ignition · T to skip':!f.airborne?'Runway · W throttle · ↑ lift':
      this.reveal?'Incursion horizon':this.enemy.visible?'Fire · Q guided shot · E shield':'Climb to '+ALTITUDES[f.stage+1]+' m · A/D bank';
    return {chapter:4,flight:f,objective,waveLabel:['Launch corridor','Cloud deck','Upper atmosphere'][f.stage],
      enemiesRemaining:5-this.kills,elapsed:this.elapsed,health:f.hull,maxHealth:100,energy:f.charge,maxEnergy:100,
      shield:f.shield,maxShield:50,shieldActive:f.shieldOn,shockwaveCooldown:this.missileCd,shockwaveCooldownMax:5,
      shockwaveReady:!this.missileCd&&this.lock===1,damageFlash:f.impact,lowHealth:f.hull<25,
      touchMode:this.input.touchMode,pointerLocked:true,warning:this.warning||this.bolt.visible,
      target:this.enemy.visible?this.aim:null,range:this.enemy.position.length(),lock:this.lock,
      weapon:'X1 · '+(this.cockpit?'Cockpit':'Chase'),crosshairTarget:this.lock===1};
  }
  getDebugInfo(){return {wave:this.f.stage+1,sim:'flight',player:Math.round(this.f.altitude)+' m',hp:this.f.hull};}
  dispose(){
    this.audio?.stopFlight();this.world.dispose();this.sky.dispose();this.plane.dispose();this.effects.dispose();
    this.scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});this.scene.clear();
  }
}
