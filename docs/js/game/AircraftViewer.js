import * as T from '../../vendor/three/three.module.min.js';
import { Stratos } from './Stratos.js';
const views={front:[0,3,1],rear:[0,3,-1],left:[-1,3,0],right:[1,3,0],quarter:[.72,7,.69],top:[0,22,.001],bottom:[0,-22,.001]};
export class AircraftViewer {
  constructor(renderer,profile,options){
    this.scene=new T.Scene();this.scene.environment=options.environment;
    this.scene.background=new T.Color(0x0a1625);
    this.camera=new T.PerspectiveCamera(44,1,.05,130);
    this.plane=new Stratos(profile.tier);this.scene.add(this.plane.root);
    const key=new T.DirectionalLight(0xffdfbb,3);key.position.set(-4,6,2);
    const rim=new T.DirectionalLight(0x77cfff,4);rim.position.set(4,3,-4);
    this.scene.add(key,rim,new T.HemisphereLight(0xdeefff,0x809ab6,1.4));
    this.distance=4.85;this.view='quarter';this.angle=.8;this.reducedMotion=options.reducedMotion;
  }
  setView(v){this.view=v;}
  setDistance(v){this.distance=Number(v);}
  setReducedMotion(v){this.reducedMotion=v;}
  resize(w,h){this.camera.setViewOffset(w,h,w>800?-155:0,w>800?0:h*.13,w,h);}
  update(dt){
    const c=this.camera,v=this.view;
    if(v==='orbit')this.angle+=dt*(this.reducedMotion?.12:.4);
    const [x,y,z]=views[v]||[Math.sin(this.angle),5,Math.cos(this.angle)];
    const dist=this.distance*4.8*Math.max(1,1/c.aspect);
    c.position.set(x*dist,y*this.distance/4.85,z*dist);c.lookAt(0,0,0);
    if(v==='cockpit'){c.position.set(0,1.32,2.04);c.lookAt(0,.92,4);}
    if(v==='engine'){c.position.set(2.7,1,-11);c.lookAt(0,0,-5);}
    this.plane.pose(1,0,v==='engine'?.22:0);
  }
  render(r){r.render(this.scene,this.camera);}
  dispose(){this.plane.dispose();this.scene.clear();}
}
