import * as T from '../../vendor/three/three.module.min.js';
import { ECLIPSE_PARTS } from './SpaceRules.js';

/** A recessed reactor flanked by two segmented dry docks. Batch identical armour panels. */
export function eclipseHull() {
  const root = new T.Group();
  root.name = 'space-enemy-ECLIPSE';
  const shell = new T.MeshStandardMaterial({ metalness: 0.76, roughness: 0.42 });
  const light = new T.MeshBasicMaterial({ toneMapped: false });
  const panels = [], strips = [];
  const part = (list, color, x, y, z, w, h, d, tilt = 0) => {
    const o = new T.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.rotation.z = tilt;
    o.updateMatrix();
    list.push([o.matrix, new T.Color(color)]);
  };
  part(panels, 0x202536, 0, 0, 5, 72, 15, 18);
  for (const sign of [-1, 1]) {
    part(panels, 0x101828, sign * 25, 0, -21, 17, 13, 62);
    for (let i = 0; i < 8; i++) {
      const x = sign * (24 + i * 1.35);
      const z = -50 + i * 8;
      for (const flank of [-1, 1]) {
        part(panels, i % 2 ? 0x465366 : 0x627086, x, flank * 6, z, 19 + i * 2, 8, 7.65, sign * flank * 0.24);
        part(strips, 0xff653a, x, flank * 3.4, z - 3.86, 8, 0.25, 0.1, sign * flank * 0.24);
      }
      part(strips, 0x76bbff, sign * 16.4, 0, z, 0.6, 0.6, 6.8);
    }
  }
  for (const [list, material] of [[panels, shell], [strips, light]]) {
    const batch = new T.InstancedMesh(new T.BoxGeometry(), material, list.length);
    list.forEach(([matrix, color], i) => {
      batch.setMatrixAt(i, matrix);
      batch.setColorAt(i, color);
    });
    root.add(batch);
  }
  const ring = new T.Mesh(new T.TorusGeometry(6.7, 1.5, 6, 12), shell);
  ring.position.z = -6;
  root.add(ring);
  const nodes = ECLIPSE_PARTS.map(({ x, y, z }, i) => {
    const node = new T.Mesh(new T.IcosahedronGeometry(i === 4 ? 4 : 2.8, 1), new T.MeshBasicMaterial({ color: 0x574466 }));
    node.position.set(x, y, z);
    root.add(node);
    return node;
  });
  root.userData = { nodes, ring };
  return root;
}
