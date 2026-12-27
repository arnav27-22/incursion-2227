import {clamp} from './Collision.js';

export const ALTITUDES=[0,3200,11500,32000];

export function flightState(stage=0){
  return {stage,altitude:ALTITUDES[stage],speed:stage?216:0,throttle:.72,pitch:stage?.43:0,
    yaw:0,bank:0,x:0,z:0,climb:0,charge:100,hull:100,shield:50,shieldOn:false,
    ignition:stage?3:0,powered:!!stage,gear:stage?0:1,airborne:!!stage,auto:true,impact:0};
}

export function strike(f,damage){
  if(f.impact>0)return;
  const absorb=f.shieldOn?Math.min(damage,f.shield):0;
  f.shield-=absorb;
  f.hull=Math.max(0,f.hull-damage+absorb);
  f.impact=.65;
}

/** Fixed 60 Hz. Position in metres, presentation uses a moving local origin. */
export function fly(f,c,dt){
  if(!f.powered || !f.hull)return;
  f.impact=Math.max(0,f.impact-dt);
  f.ignition=Math.min(3,f.ignition+dt);
  if(f.ignition<3)return;
  const air=Math.exp(-f.altitude/9600);
  f.throttle=clamp(f.throttle+c.throttle*dt*.54,.24,1);
  f.boost=c.boost && f.charge>1;
  f.shieldOn=c.shield && f.shield>0;
  f.shield=clamp(f.shield+(f.shieldOn?-6:3)*dt,0,50);
  f.charge=clamp(f.charge+(f.boost?-21:9)*dt,0,100);
  const drag=(.00048+.00035*air)*f.speed*f.speed;
  const thrust=(f.boost?115:69)*f.throttle;
  f.speed=clamp(f.speed+(thrust-drag-(c.brake?95:0))*dt,0,490);
  f.bank+=(c.bank*1.12-f.bank)*dt*3.3;
  f.yaw-=Math.sin(f.bank)*dt*.56;
  const pitchTarget=f.auto && !c.pitch ? (f.airborne?.42:f.speed>77?.24:0) : f.pitch;
  f.pitch=clamp(f.pitch+((pitchTarget-f.pitch)*1.5+c.pitch*.72)*dt,-.63,1.04);
  const lift=Math.min(1,f.speed*f.speed/5200);
  const vertical=f.speed*Math.sin(f.pitch)*lift-(1-lift)*26*air;
  f.climb+=(vertical-f.climb)*dt*3;
  f.altitude+=f.climb*dt;
  if(f.altitude>2)f.airborne=true;
  if(f.altitude<=0){
    if(f.airborne)f.hull=0;
    f.altitude=0;f.climb=0;
  }
  f.gear=clamp(f.gear+(f.altitude>18?-1:1)*dt,0,1);
  const dist=f.speed*dt*Math.cos(f.pitch);
  f.x+=dist*Math.sin(f.yaw);
  f.z+=dist*Math.cos(f.yaw);
}

export function nextLeg(f,kills){
  return f.altitude>=ALTITUDES[f.stage+1] && kills>=[1,3,5][f.stage];
}
