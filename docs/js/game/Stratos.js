import * as T from '../../vendor/three/three.module.min.js';
import { GeometryBatch } from '../utilities/geometry.js';

/** Airframe local +Z is forward. Loft elliptical stations and use hard-edged wing panels. */
function hull(stations,n){
  const p=[],idx=[];
  for(const [i,[z,w,h,y]] of stations.entries()){
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n;
      p.push(Math.cos(a)*w,y+h*Math.sin(a),z);
      if(i){
        const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;
        idx.push(a,b,b+n,a,b+n,a+n);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);
  geo.computeVertexNormals();return geo;
}

export class Stratos {
  constructor(detail='medium'){
    const n=detail==='low'?10:20;
    this.root=new T.Group();this.root.name='STRATOS-X1';
    const batch=new GeometryBatch(), sources=new Set();
    const metal=(color,metalness=.48,roughness=.36)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
    const light=color=>new T.MeshBasicMaterial({color});
    const m=this.materials={tile:metal(0xd6d6cf),alloy:metal(0x475365,.82),dark:metal(0x111b28),
      stripe:metal(0xf26718),signal:light(0x50e7ff),nav:light(0xff4a24),glass:metal(0x193b55,.67,.15)};
    m.glass.transparent=true;m.glass.opacity=.65;
    const cube=new T.BoxGeometry();
    const add=(key,geo,...args)=>{sources.add(geo);batch.add(key,geo,...args);};
    const box=(key,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>add(key,cube,x,y,z,rx,ry,rz,w,h,d);
    const tube=(key,x,y,z,r1,r2,d)=>add(key,new T.CylinderGeometry(r1,r2,d,n,1,true),x,y,z,Math.PI/2);
    const panel=(key,points,y,thickness,side,roll=0)=>{
      const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x*side,-z)));
      const g=new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});
      g.rotateX(-Math.PI/2);g.rotateZ(roll*side);add(key,g,0,y,0);
    };
    add('tile',hull([[-5.1,.66,.25,0],[-3,1.5,.64,.03],[0,1.27,.77,.04],
      [2,.88,.66,.04],[4.5,.59,.45,-.03],[7.45,.025,.025,-.18]],n));
    add('dark',hull([[.4,.7,.18,.57],[2.35,.77,.26,.6],[3.96,.39,.14,.48],[4.42,.06,.04,.4]],n));
    box('dark',0,-.41,.26,.64,.29,6.4);
    box('dark',0,.81,1.32,.66,1.23,.32,-.24);
    box('alloy',0,1.33,1.2,.48,.28,.34);
    box('dark',0,.8,3.12,1.03,.41,.38);
    for(const side of [-1,1]){
      panel('tile',[[.7,3.9],[2.2,1.1],[7.5,-3.8],[7.5,-4.43],[3.5,-4.28],[.68,-3.2]],-.14,.22,side);
      panel('alloy',[[1.85,.7],[6.95,-3.9],[3.3,-3.58],[1.6,-1.9]],.083,.035,side);
      panel('stripe',[[2.45,.69],[7.46,-3.91],[7.46,-4.31],[6.55,-3.85]],.126,.02,side);
      panel('dark',[[1,-3.4],[4.6,-5.4],[4.4,-5.98],[1.1,-5.38]],.01,.12,side);
      panel('alloy',[[1.72,-1.21],[2.15,-4.47],[2.06,-5.63],[1.53,-4.4]],.13,.13,side,1.12);
      box('stripe',side*2.39,1.63,-4.22,.15,.23,1.62,-.24,0,-side*.43);
      box('nav',side*7.34,.16,-4.15,.19,.11,.42);
      box('dark',side*4.43,.11,-3.96,3.8,.06,.38,0,side*.046);
      box('dark',side*.46,.9,2.14,.14,.22,1.64);
      box('signal',side*.28,.93,2.91,.29,.14,.04);
      box('alloy',side*.39,1,2.49,.075,.46,.09,.22);
      const x=side*1.35;
      tube('alloy',x,0,-1.74,.54,.76,5.76);
      tube('dark',x,0,1.04,.49,.38,.48);
      tube('stripe',x,0,-3.59,.71,.71,.19);
      tube('dark',x,0,-4.97,.75,.58,1.04);
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n;
        box('alloy',x+.65*Math.sin(a),.65*Math.cos(a),-5.04,3.53/n,.1,.88,0,0,-a);
      }
      for(let j=0;j<6;j++)box('dark',x,.63,-.73-j*.21,.72,.07,.078);
      for(let j=0;j<3;j++)box('stripe',side*(3.23+.22*j),.14,-2.95,.11,.03,.68,0,-side*.47);
      for(let j=0;j<4;j++)box('dark',side*.79,.55,-.57-j*.51,.48,.08,.04);
    }
    batch.build(this.root,m,{name:'Stratos'});
    for(const s of sources)s.dispose();
    const attach=(parent,geo,mat,x,y,z)=>{
      const mesh=new T.Mesh(geo,m[mat]);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
    };
    this.canopy=new T.Group();this.canopy.position.set(0,.68,.79);this.root.add(this.canopy);
    const hood=attach(this.canopy,new T.SphereGeometry(1,n,12,0,Math.PI*2,0,Math.PI*.53),'glass',0,0,1.55);
    hood.scale.set(.68,.96,1.72);
    const rim=attach(this.canopy,new T.TorusGeometry(.64,.05,5,n,Math.PI),'alloy',0,0,1.09);
    rim.scale.y=1.44;
    this.gear=[];this.plumes=[];this.flaps=[];
    for(const side of [-1,0,1]){
      const leg=new T.Group();leg.position.set(side*1.38,-.33,side?-2.15:3.26);this.root.add(leg);
      this.gear.push(leg);
      attach(leg,new T.CylinderGeometry(.06,.1,1.1,8),'alloy',0,-.55,0);
      attach(leg,new T.CylinderGeometry(.3,.3,.23,n),'dark',0,-1.03,0).rotation.z=Math.PI/2;
      attach(leg,new T.BoxGeometry(.08,.72,1.08),'tile',.17,-.33,0);
      if(!side)continue;
      const x=side*1.35;
      attach(this.root,new T.TorusGeometry(.49,.063,6,n),'signal',x,0,-5.49);
      const plume=attach(this.root,new T.ConeGeometry(.42,1,12),'signal',x,0,-5.5);
      plume.rotation.x=-Math.PI/2;this.plumes.push(plume);
      const flap=attach(this.root,new T.BoxGeometry(2.32,.12,.43),'tile',side*4.88,0,-4.28);
      this.flaps.push(flap);
    }
    // Flush panels hinge out during weapon cycling. A scorched panel and
    // asymmetric exhaust communicate damage without a particle emitter.
    this.doors = [-1,1].map(side=>attach(this.root,new T.BoxGeometry(.5,.06,1.9),'alloy',side*1.92,.18,-2));
    this.scorch=attach(this.root,new T.BoxGeometry(1.5,.07,.86),'dark',-3.26,.17,-3.27);
    this.scorch.rotation.y=.18;
    this.scorch.visible=false;
    this.pose(1,0,0);
  }
  pose(gear,open,power,roll=0,flight=null,cycling=0){
    const hp = flight?.hull ?? 100;
    const hit = flight?.impact || 0;
    this.scorch.visible = hp < 55;
    this.materials.tile.emissive.setHex(flight?.shieldOn ? 0x004459 : 0x962f09);
    this.materials.tile.emissiveIntensity = hit*.58;
    this.materials.signal.color.setHex(hp < 28 ? 0xff763a : 0x50e7ff);
    this.doors[0].rotation.z = Math.min(1,cycling*9)*.94;
    this.doors[1].rotation.z = -this.doors[0].rotation.z;
    this.canopy.rotation.x=-open*.84;
    for(const g of this.gear){g.rotation.x=(1-gear)*1.55;g.visible=gear>.08;}
    for(const p of this.plumes){p.visible=power>.02;p.scale.y=power*3;p.position.z=-5.5-power*1.5;}
    if (hp < 28) this.plumes[0].scale.y *= .35;
    this.flaps[0].rotation.x=roll*.52;this.flaps[1].rotation.x=-roll*.52;
  }
  dispose(){
    this.root.removeFromParent();
    this.root.traverse(o=>o.geometry?.dispose());
    Object.values(this.materials).forEach(m=>m.dispose());
  }
}
