import * as T from '../../vendor/three/three.module.min.js';
import { GeometryBatch } from '../utilities/geometry.js';

/** Three batches for the hull, magnetic cargo canisters and running lights. */
export function energyTransport() {
  const hull = new T.Group();
  const batch = new GeometryBatch();
  const box = new T.BoxGeometry();
  const cylinder = new T.CylinderGeometry(1, 1, 1, 10);
  const materials = {
    ceramic:new T.MeshStandardMaterial({color:0xd5c8a6,metalness:.44,roughness:.39}),
    steel:new T.MeshStandardMaterial({color:0x253545,metalness:.74,roughness:.48}),
    running:new T.MeshBasicMaterial({color:0x42fff8}),
  };
  batch.add('steel',box,0,0,0,0,0,0,3,2,16);
  batch.add('ceramic',box,0,.75,7,0,0,0,4,3,4);
  batch.add('running',box,0,1.55,4.94,0,0,0,3,.44,.2);
  for (const sign of [-1,1]) {
    for (let i=0;i<3;i++) {
      const z=3-i*4;
      batch.add('ceramic',cylinder,sign*2,0,z,Math.PI/2,0,0,1.12,3.7,1.12);
      batch.add('steel',cylinder,sign*2,0,z-.9,Math.PI/2,0,0,1.18,.52,1.18);
      batch.add('running',cylinder,sign*2,0,z-.9,Math.PI/2,0,0,1.19,.14,1.19);
    }
    batch.add('running',cylinder,sign*.83,0,-8,Math.PI/2,0,0,.61,.35,.61);
  }
  batch.build(hull,materials,{name:'Helix'});
  box.dispose();
  cylinder.dispose();
  hull.position.set(19,-3,52);
  hull.rotation.y=-.52;
  hull.userData.lights=materials.running;
  return hull;
}
