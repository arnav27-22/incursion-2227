import { Stratos } from './Stratos.js';
import * as T from '../../vendor/three/three.module.min.js';

export class Hangar {
  constructor(city){
    const {scene,materials:m}=city;
    const geo=new T.BoxGeometry();
    function slab(x,y,z,w,h,d,material=m.metal){
      const part=city._mesh(city.root,geo,material,x,y,z);
      part.scale.set(w,h,d);
    }
    for(const side of [-1,1]){
      slab(side*12,5,41,1,10,21);
      city.addCollider(side*12-.5,side*12+.5,30.5,51.5,10);
      for(let j=0;j<6;j++){
        slab(side*11.35,5,31+j*3.7,.31,10,.4,m.ivoryDim);
        slab(side*11.16,5,31+j*3.7,.1,6,.15,m.cyanGlow);
        slab(side*7,9.7,31+j*3.7,6,.18,.22,m.windowGlow);
      }
      slab(side*10.2,4.9,31,3,9.8,1,m.roofLight);
      city.addCollider(side*10.2-1.5,side*10.2+1.5,30.5,31.5,10);
      slab(side*8.8,4.6,30.4,.2,8,.15,m.orangeGlow);
    }
    slab(0,10,41,25,.5,22);
    slab(0,9.4,31,19,1.5,1,m.roof);
    this.door=new T.Mesh(new T.BoxGeometry(17.5,8.9,.65),m.roofLight);
    this.block=city.addCollider(-8.75,8.75,30.5,31.5,9,0,'blast door');
    this.planeBlock=city.addCollider(-1.45,1.45,36,47,3,0,'aircraft');
    scene.add(this.door);
    for(let i=0;i<8;i++){
      const strip=new T.Mesh(new T.BoxGeometry(17,.1,.68),i===3?m.orangeGlow:m.dark);
      strip.position.y=i-3.5;this.door.add(strip);
    }
    this.plane=new Stratos(city.profile.tier);
    this.plane.root.position.set(0,1.66,41);
    scene.add(this.plane.root);
    this.seat=new T.Vector3(0,2.91,43.14);
    this.reset(0);
  }
  reset(index){
    this.busy=false;this.time=0;this.open=index>=5?1:0;
    this.target=this.open;this.boarding=false;this.skip=false;
    this.plane?.pose(1,0,0);this.update(0);
  }
  activate(index,g){
    if(index===4){
      this.target=1;this.busy=true;g._emitSound('playDoor');
    }
    if(index===5){
      this.boarding=true;this.busy=true;this.start=g.camera.position.clone();
      this.orientation=g.camera.quaternion.clone();g._emitSound('playDoor');
    }
  }
  update(dt){
    this.open=Math.min(this.target,this.open+dt*.6);
    this.door.position.set(0,4.45+this.open*9.5,31);
    this.block.minY=this.open*9.5;
    this.block.maxY=this.block.minY+9;
    if(!this.boarding){this.busy=this.open<this.target;return;}
    this.time=this.skip?3:Math.min(3,this.time+dt);
    this.plane.pose(1,Math.max(0,1-Math.abs(this.time-1.5)/1.5),0);
    this.busy=this.time<3;
  }
  camera(g){
    const c=g.camera,t=this.time;
    const ease=Math.min(1,t/2);
    c.position.copy(this.start).lerp(this.seat,ease);
    c.position.y+=Math.sin(ease*Math.PI)*2;
    c.lookAt(0,2.8,58);
    c.quaternion.slerp(this.orientation,1-ease);
    g.playerModel.root.visible=t<.75;
  }
}
