import * as T from '../../vendor/three/three.module.min.js';
import { clamp } from './Collision.js';
import { strike } from './FlightPhysics.js';
import { createRandom } from '../utilities/noise.js';

function release(group){
  group.removeFromParent();
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();o.dispose?.();});
}

/** Aircraft-relative coordinates keep the active combat volume within a few hundred metres. */
export class FlightWorld {
  constructor(scene,sky,profile){
    this.scene=scene;this.sky=sky;this.profile=profile;
    const rnd=createRandom(2281);
    this.dome=scene.getObjectByName('sky-dome');
    this.earth=sky.planet.clone();
    // A distant, high-detail planet fills the lower horizon: its angular radius
    // (~58 deg at orbital altitude) is large enough to read as a globe with a
    // gentle limb instead of a zoomed-in ball smeared across the screen edge.
    this.earthGeometry=new T.SphereGeometry(42, 96, 64);
    this.earth.geometry=this.earthGeometry;
    this.earth.material=sky.planet.material.clone();
    this.earth.material.uniforms.coast=sky.planet.material.uniforms.coast;
    this.earth.material.uniforms.space=sky.planet.material.uniforms.space;
    this.earth.material.uniforms.field=sky.planet.material.uniforms.field;
    this.earth.material.uniforms.seed.value=12;
    // Slightly dim the foreground globe so its bright cloud deck does not wash
    // out the lower HUD and keeps contrast against the sky.
    this.earth.material.uniforms.dim.value=.8;
    this.earth.position.set(0,-296,265);
    this.earth.scale.setScalar(3.4);
    this.earth.name='home-earth';this.earth.renderOrder=-3;
    scene.add(this.earth);
    const points=[];
    for(let i=0;i<1100;i++)points.push((rnd()-.5)*1100,(rnd()-.32)*800,300+rnd()*420);
    const field=new T.BufferGeometry();
    field.setAttribute('position',new T.Float32BufferAttribute(points,3));
    this.stars=new T.Points(field,new T.PointsMaterial({size:1.3,transparent:true,depthWrite:false}));
    this.stars.renderOrder=-4.5;scene.add(this.stars);
    this.rocks=[];
    const rock=new T.IcosahedronGeometry(2.1,0);
    const material=new T.MeshStandardMaterial({color:0x724636,flatShading:true});
    for(let i=0;i<14;i++){
      const o=new T.Mesh(rock,material);
      o.scale.set(1,.65,1.5);scene.add(o);this.rocks.push(o);
    }
    this.stations=new T.Group();
    for(const s of [-1,1]){
      const module=new T.Mesh(new T.CylinderGeometry(1.1,1.1,9,10),new T.MeshStandardMaterial({color:0xc8cbcf}));
      module.position.set(s*42,6+s*5,128);
      module.rotation.z=s*.4;
      this.stations.add(module);
      for(const sign of [-1,1]){
        const panel=new T.Mesh(new T.BoxGeometry(12,.4,5),new T.MeshStandardMaterial({color:0x244362}));
        panel.position.x=sign*6;panel.rotation.x=.62;module.add(panel);
      }
    }
    // Faceted basalt at orbital distance, shaded by the same directional sun.
    this.moon = new T.Mesh(new T.IcosahedronGeometry(20,4),
      new T.MeshStandardMaterial({color:0x928f87,roughness:1,flatShading:true}));
    this.moon.position.set(230,104,415);
    scene.add(this.stations,this.moon);
  }
  reset(){
    this.rocks.forEach((o,i)=>o.position.set(25*Math.sin(i*4),0,100+i*41));
    if(this.city)return;
    const root=this.city=new T.Group();
    this.scene.add(root);
    const mat=new T.MeshStandardMaterial({color:0x46596b,metalness:.24});
    const buildings=new T.InstancedMesh(new T.BoxGeometry(),mat,200);
    const lights=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffac52}),400);
    const matrix=new T.Matrix4();
    for(let i=0;i<200;i++){
      const x=(i%2?1:-1)*(53+(i*23%410)),z=(i*79%1050)-120,h=18+(i*37%104);
      buildings.setMatrixAt(i,matrix.makeScale(23,h,24).setPosition(x,h/2,z));
      lights.setMatrixAt(i,matrix.makeScale(22,.8,24.2).setPosition(x,h-3,z));
      lights.setMatrixAt(i+200,matrix.makeScale(.44,.24,3.6).setPosition(i%2?14:-14,.1,4*i));
    }
    root.add(buildings,lights);
    const ground=new T.Mesh(new T.BoxGeometry(1300,.2,2000),new T.MeshStandardMaterial({color:0x232935}));
    ground.position.set(0,-.16,460);root.add(ground);
    const paint=new T.InstancedMesh(new T.BoxGeometry(.42,.04,8),new T.MeshBasicMaterial({color:0xf4e4c6}),60);
    for(let i=0;i<60;i++)paint.setMatrixAt(i,matrix.makeTranslation(0,0,16*i));
    root.add(paint);
  }
  advance(f,dt){
    if(f.altitude<75 && f.z<900 && Math.abs(f.x)>41)strike(f,100);
    if(f.altitude<180)return;
    this.rocks.forEach((o,i)=>{
      const p=o.position;
      p.z-=dt*f.speed*.66;
      p.x+=dt*f.bank*24;
      p.y-=dt*f.climb*.15;
      if(p.lengthSq()<17){strike(f,22);p.z=-30;}
      if(p.z< -25)p.set(Math.sin(f.z+i*713)*47,Math.sin(f.pitch)*300+Math.cos(i*63+f.z)*32,470+i*4);
    });
  }
  present(f,t,reduced){
    if(this.city){
      this.city.position.set(-f.x,-f.altitude-1.66,-f.z);
      this.city.rotation.y=-f.yaw;
      if(f.altitude>920 || f.z>1450){release(this.city);this.city=null;}
    }
    const space=clamp((f.altitude-7800)/19000,0,1);
    const cloud=Math.exp(-Math.pow((f.altitude-3900)/1900,2));
    this.dome.material.uniforms.space.value=space;
    this.sky.sun.position.set(.62+.2*space,.37+.14*space,.81-1.23*space).normalize().multiplyScalar(86);
    this.dome.material.uniforms.cloudDeck.value=cloud;
    this.earth.visible=f.altitude>650;
    // Pull the planet down and widen it as the aircraft climbs into orbit so the
    // limb stays below the horizon at every altitude and opens into a broad arc.
    this.earth.position.set(0,-296-space*685,265+space*35);
    this.earth.scale.setScalar(3.4+space*17.3);
    this.earth.material.uniforms.uTime.value=reduced?0:t;
    this.sky.planet.position.set(-37,50+space*10,148);
    this.sky.planet.scale.setScalar(1+space*.56);
    this.moon.visible=space>.85;
    this.stars.visible=this.stations.visible=space>.06;
    this.stars.material.opacity=space;
    this.stations.position.y=-(1-space)*195;
    for(const o of this.rocks){o.visible=f.altitude>180;if(!reduced)o.rotation.x=t*.83+o.id;}
  }
  dispose(){
    if(this.city)release(this.city);
    this.earth.removeFromParent();this.earth.material.dispose();this.earthGeometry.dispose();
  }
}
