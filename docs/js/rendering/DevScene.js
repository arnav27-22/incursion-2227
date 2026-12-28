/** Launch deck title scene. Shares the district sky, suit rig and reflection probe. */
import * as THREE from '../../vendor/three/three.module.min.js';
import { Stratos } from '../game/Stratos.js';
import { AegisModel } from '../game/AegisModel.js';
import { AegisAnimator } from '../game/AegisAnimator.js';
import { buildSkyAndLights } from '../game/City.js';
import { createEnvironmentMap, applyEnvironment } from '../utilities/environment.js';
import { GeometryBatch } from '../utilities/geometry.js';

export class DevScene {
  constructor(renderer, profile, { reducedMotion = false } = {}) {
    this.reducedMotion = reducedMotion;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 270);
    this.sky = buildSkyAndLights(this.scene, profile, true);
    this.environment = createEnvironmentMap(renderer);
    applyEnvironment(this.scene, this.environment, profile);
    this.scene.fog = new THREE.FogExp2(0x8192ac, 0.014);
    this.model = new AegisModel({ quality: profile.tier, textureSize: profile.textureSize });
    this.animator = new AegisAnimator(this.model, { reducedMotion });
    this.model.root.rotation.y = -0.92;
    this.scene.add(this.model.root);
    const key = new THREE.DirectionalLight(0xffdbac, 2.1);
    key.position.set(-3, 4, 3);
    const rim = new THREE.DirectionalLight(0x63baff, 3.2);
    rim.position.set(3, 2, -3);
    this.scene.add(key, rim);
    this.pointer = new THREE.Vector2();
    this.time = 0;
    this.deck = new THREE.Group();
    this.scene.add(this.deck);
    this._buildDeck(profile);
    this.jet = new Stratos(profile.tier);
    this.jet.root.scale.setScalar(.32);
    this.jet.root.position.set(-1.97,.52,-1.36);
    this.jet.root.rotation.y = 1.14;
    this.scene.add(this.jet.root);
  }

  _buildDeck(profile) {
    const batch = new GeometryBatch();
    const cube = new THREE.BoxGeometry();
    const box = (key,x,y,z,w,h,d) => batch.add(key,cube,x,y,z,0,0,0,w,h,d);
    this.materials = {
      steel: new THREE.MeshStandardMaterial({ color: 0x243344, metalness: .72, roughness: .39 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x172539, metalness: .48, roughness: .23 }),
      light: new THREE.MeshBasicMaterial({ color: 0xffb45e }),
      strip: new THREE.MeshBasicMaterial({ color: 0x8ceaff }),
    };
    // Tiered buildings below the flight deck, with broken banks of lit offices.
    const count = profile.detail === 'low' ? 40 : 76;
    for (let i = 0; i < count; i++) {
      const z = -19 - (i * 31 % 66);
      const x = ((i * 37 % 97) / 97 - .5) * -z * 1.9;
      const y = 1 + Math.sin(i * 8.7) * 4 + Math.cos(i * 3.2) * 3;
      const w = 1.7 + i % 4;
      box('glass',x,y-20,z,w,40,3);
      box('steel',x,y+.36,z,w*.73,.72,2.7);
      box('steel',x,y+.97,z,.07,1.6,.07);
      box('light',x,y+1.8,z,.085,.12,.085);
      for (let j=0; j<13; j++) {
        box('steel',x,y-j*.55,z+1.51,w,.09,.09);
        if ((j+i)%4 === 0) box(i%2 ? 'light':'strip',x+w*.16,y-j*.55-.2,z+1.52,w*.42,.08,.04);
      }
    }
    box('steel',0,-.13,0,18,.26,7);
    for (let i=-10; i<=10; i++) {
      box('glass',i*.8,.003,0,.78,.01,6.9);
      box('steel',i*.8,.47,-3.2,.05,.94,.05);
      box('light',i*.8,.94,-3.2,.12,.04,.075);
    }
    for (const y of [.38,.85]) box('steel',0,y,-3.2,18,.04,.04);
    box('strip',0,.01,-2.9,18,.01,.04);
    batch.build(this.deck,this.materials,{name:'deck'});
    cube.dispose();

    this.flight = new THREE.Group();
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([
      2,0,0, -1,0,1.8, -.5,.3,0, 2,0,0, -.5,.3,0, -1,0,-1.8,
      -.5,.3,0, -1,0,1.8, -1,0,-1.8,
    ],3));
    this.materials.wing = new THREE.MeshBasicMaterial({color:0x152033,side:THREE.DoubleSide});
    for(let i=0;i<3;i++) {
      const ship = new THREE.Mesh(wing,this.materials.wing);
      ship.position.set(-i*4,i*1.3,-i*6);
      ship.rotation.x = .32;
      this.flight.add(ship);
    }
    this.deck.add(this.flight);
  }

  // Render-target contents are lost across WebGL context restoration.
  releaseProbe() {
    this.scene.environment = null;
    this.environment?.dispose();
    this.environment = null;
  }

  restoreProbe(renderer) {
    this.environment = createEnvironmentMap(renderer);
    this.scene.environment = this.environment;
    return this.environment;
  }

  setPointer(x,y) { this.pointer.set(x,y); }

  resize(width,height) {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  update(dt) {
    const step = this.reducedMotion ? 0 : dt;
    this.time += step;
    const t = this.time;
    this.animator.update(step);
    this.sky.update(t);
    this.flight.position.set((t*2.4)%150-25,11,-54);
    const aspect = this.camera.aspect;
    const z = aspect < .9 ? 3.3 : 2.35;
    const x = -(aspect < .9 ? .205 : .182) * z * aspect;
    const pan = this.reducedMotion ? 0 : this.pointer.x*.04 + Math.sin(t*.26)*.04;
    this.camera.position.set(x+pan,1.33,z);
    this.camera.lookAt(x,1.5,0);
    this.model.groups.Helmet.rotation.y += .23;
  }

  render(renderer) { renderer.render(this.scene,this.camera); }

  dispose() {
    this.sky.dispose();
    this.environment?.dispose();
    this.jet.dispose();
    this.model.dispose();
    const geometries = new Set();
    this.deck.traverse(object => { if (object.geometry) geometries.add(object.geometry); });
    for (const geometry of geometries) geometry.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
    this.scene.clear();
  }
}
