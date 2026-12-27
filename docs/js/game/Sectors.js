import { Hangar } from './Hangar.js';
import * as T from '../../vendor/three/three.module.min.js';

/** Fixed geometry goes into City's quadrant batches. Keep moving objects outside root. */
export function buildSector(city, chapter) {
  const {root,scene,materials:m} = city;
  const cube = new T.BoxGeometry();
  const box = (mat,x,y,z,w,h,d,roll=0) => {
    const mesh = city._mesh(root,cube,m[mat],x,y,z,0,0,roll);
    mesh.scale.set(w,h,d);
    return mesh;
  };
  function solid(mat,x,z,w,h,d,label='wall') {
    box(mat,x,h/2,z,w,h,d);
    city._addContactShadow(root,x,z,w+1,d+1);
    return city.addCollider(x-w/2,x+w/2,z-d/2,z+d/2,h,0,label);
  }
  const accent = ['','cyanGlow','orangeGlow','windowGlow'][chapter];
  scene.fog = new T.FogExp2([0,0x507290,0x895d50,0x46536a][chapter], [.01,.011,.018,.013][chapter]);
  const flash=new T.DirectionalLight(0xbbeaff,0);
  flash.position.set(-10,7,4);
  scene.add(flash);
  const smoke=[];
  const haze=new T.SpriteMaterial({map:city.contactShadowTexture,transparent:true,opacity:.58,depthWrite:false,color:0x312936});
  function wreck(x,z){
    solid('dark',x,z,2.7,1.18,5,'wreck');
    box('metal',x,1.4,z,2.2,.58,2.7,.16);
    for(let j=0;j<9;j++) {
      const a=j*2.4;
      box(j%2?'orangeGlow':'orange',x+Math.cos(a)*.61,1.46,z+Math.sin(a),.34,1+j*.15,.42,Math.sin(a)*.27);
      box('glassDark',x+Math.cos(a)*2.3,.07,z+Math.sin(a)*3,.33,.09,.47,.14);
    }
    for(let j=0;j<4;j++){
      const sprite=new T.Sprite(haze);
      scene.add(sprite); smoke.push({sprite,x,z,j});
    }
  }
  for (const side of [-1,1]) {
    for(let i=0;i<13;i++){
      box('ivoryDim',side*5,.054,-39+7*i,.16,.035,4);
      box(accent,side*27,.14,-39+7*i,.12,.23,5);
    }
    for(const z of [-24,4,31]){
      solid('roofLight',side*11,z,5.2,1.16,1.15,'vault');
      box(accent,side*11,1.17,z,4.6,.065,1);
      for(let i=-2;i<=2;i++)box('dark',side*11+i,.62,z,.63,.76,1.18,.3);
    }
    // Gate to the next streamed block.
    solid('metal',side*8,51,2,9,4);
    box(accent,side*8,4.9,48.97,.28,7,.13);
    box('roofLight',side*19,8,51,20,16,3);
    city.addCollider(side*19-10,side*19+10,49.5,52.5,16);
  }
  box('roof',0,9,51,18,2,4);
  box(accent,0,8,49,14,.16,.1);
  if(chapter===1){
    // Market awnings, traffic signals and the transformer yard.
    for(let i=0;i<7;i++){
      const z=-35+i*10;
      solid('metal',-27,z,.42,4,.42);
      box('glassDark',-28,3.95,z,6,.32,8,-.1);
      box('cyanGlow',-25,3.57,z,.14,.16,7.7);
      solid('roof',27,z,4,4,5);
      for(let j=-2;j<=2;j++)box('metal',27,4.46,z+j*.8,3,.88,.4);
      box('orangeGlow',24.98,2.8,z,.13,.28,4.5);
      box('dark',0,.04,z,1,.02,1);
    }
    for(const x of [-16,16]){
      solid('metal',x,12,.28,5,.28);
      box('roof',x,4.8,12,1,2,.6);
      for(let j=0;j<3;j++)box(j?'dark':'orange',x,5.4-j*.55,12,.46,.45,.66);
    }
    wreck(6,-11);
  }else if(chapter===2){
    // A buried service gallery under the collapsed elevated road. Two open flanks.
    for(const x of [-6,6]){
      solid('concrete',x,7,1,5.4,27);
      for(let i=0;i<7;i++){
        box('orange',x,3.9,-5+4*i,1.15,.17,2.8);
        box('metal',x*.78,4.44,-5+4*i,.35,.32,4.1);
      }
    }
    box('concrete',0,5.7,7,16,1,28);
    city.addCollider(-8,8,-7,21,6.2,5.2,'bridge');
    for(const side of [-1,1]){
      solid('concrete',side*22,9,6,5,6);
      box('roofLight',side*22,5.5,9,7,1,8,.08);
      for(let i=-2;i<=2;i++)box('metal',side*22+i,6.68,9,.15,2.8,.16,.28);
    }
    wreck(-14,-10); wreck(15,22); wreck(2,36);
  }else{
    city.hangar=new Hangar(city);
    for(const side of [-1,1]){
      solid('roofLight',side*24,-12,6,2.9,6,'battery');
      for(let j=0;j<3;j++)box('metal',side*24+j-1,3.8,-12,.43,3.4,.48,.39);
      for(let i=0;i<12;i++)box('windowGlow',side*7,.065,-36+i*7,.25,.07,1.75);
    }
  }
  // Active terminal beacon is a single reused object. Inactive targets do not obstruct paths.
  const marker=new T.Group();
  scene.add(marker);
  const part=(geo,mat,y)=>{
    const mesh=new T.Mesh(geo,mat);mesh.position.y=y;marker.add(mesh);return mesh;
  };
  part(new T.CylinderGeometry(.48,.72,1.35,8),m.metal,.68);
  part(new T.CylinderGeometry(.5,.5,.21,8),m.cyan,1.34);
  const ring=part(new T.TorusGeometry(1.28,.048,6,32),m.cyanGlow,.12);
  ring.rotation.x=Math.PI/2;
  const icon=part(new T.OctahedronGeometry(.48),m.orangeGlow,2.28);
  const shaft=part(new T.CylinderGeometry(.08,.2,16,6),new T.MeshBasicMaterial({color:0x47eaff,transparent:true,opacity:.35,depthWrite:false}),10);
  city.marker=marker;
  city.weather=(dt,t)=>{
    const wind=city.reducedMotion?0:t;
    icon.rotation.y=wind; icon.position.y=2.45+.14*Math.sin(wind*3);
    shaft.scale.x=shaft.scale.z=.82+.18*Math.sin(wind*4);
    flash.intensity=chapter>1 && wind%13>12.72 ? 1.4*Math.sin((wind%13-12.72)*11) : 0;
    for(const {sprite,x,z,j} of smoke){
      const age=(wind*.21+j*.25)%1;
      sprite.position.set(x+age*5,2+age*14,z+age*2);
      sprite.scale.setScalar((3+age*9)*Math.sin(age*Math.PI));
    }
    city.hangar?.update(dt);
  };
}
