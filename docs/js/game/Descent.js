import * as T from '../../vendor/three/three.module.min.js';
import { Stratos } from './Stratos.js';

const smooth = T.MathUtils.smoothstep;

/** The same district and chase aircraft stay in world space throughout descent. */
export class Descent {
  constructor(game) {
    this.time = 0;
    this.sky = game.scene.getObjectByName('sky-dome')?.material.uniforms;
    this.plane = new Stratos(game.profile.tier);
    this.root = new T.Group();
    game.scene.add(this.root);
    this.root.add(this.plane.root);
    this.heat = new T.SpriteMaterial({
      map: game.city._lampGlowTexture ?? null, color: 0xff4914,
      blending: T.AdditiveBlending, depthWrite: false, fog: false,
    });
    this.cloud = new T.SpriteMaterial({
      map: game.city._lampGlowTexture ?? null, color: 0xabc3da,
      transparent: true, depthWrite: false, opacity: .54,
    });
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const vapour = new T.Sprite(this.cloud);
        vapour.scale.set(28, 12, 1);
        vapour.position.set(side * (4 + i % 3 * 6), 26 + i * 4, -54 + i * 3);
        this.root.add(vapour);
      }
      for (let i = 0; i < 5; i++) {
        const plasma = new T.Sprite(this.heat);
        plasma.scale.setScalar(4 - i * .24);
        plasma.position.set(side * (1.1 + i), .24, 2 - i * 1.4);
        this.plane.root.add(plasma);
      }
    }
    game.city.marker.visible = false;
    game.playerModel.root.visible = false;
    game._emitSound('playIgnition');
    this.update(game, 0);
  }

  update(game, dt) {
    this.time += dt;
    const t = Math.min(1, this.time / 5.8);
    const lift = smooth(t, .58, .91);
    const heat = 1 - smooth(t, .04, .55);
    const ship = this.plane.root;
    ship.position.set(0, 1.66 + 74 * (1 - smooth(t, -.16, .9)), -106 + 64 * t * (2 - t));
    ship.rotation.x = .71 * (1 - lift) - .08 * Math.sin(lift * Math.PI);
    ship.rotation.z = .27 * Math.sin(t * 9) * (1 - lift);
    this.heat.opacity = heat * .8;
    if (this.sky) {
      this.sky.space.value = heat;
      this.sky.cloudDeck.value = 1 - smooth(Math.abs(t - .42), .02, .22);
    }
    this.plane.pose(smooth(t, .55, .8), smooth(t, .88, 1), .94 * (1 - lift), ship.rotation.z);
    const vibration = game._getSettings().cameraShake ? .09 * heat * Math.sin(this.time * 49) : 0;
    game.camera.position.copy(ship.position);
    game.camera.position.x += 5 * Math.cos(t * Math.PI) + vibration;
    game.camera.position.y += 11 - 8 * lift;
    game.camera.position.z -= 11;
    game.camera.lookAt(0, ship.position.y - 2 * (1 - lift), ship.position.z + 2);
    game.city.update(dt, this.time);
    if (!this.touchdown && t >= .9) {
      this.touchdown = true;
      game._emitSound('playTerminal');
      game.effects.spawnRing(0, .1, -42, { endScale: 7, duration: .5, color: 0xffcd99 });
    }
    game.effects.update(dt);
    return t >= 1;
  }

  dispose(game) {
    if (this.sky) this.sky.space.value = this.sky.cloudDeck.value = 0;
    this.plane.dispose();
    this.root.removeFromParent();
    this.heat.dispose();
    this.cloud.dispose();
    game.city.marker.visible = !game.activated;
    game.playerModel.root.visible = true;
    game._updateCamera(0);
  }
}
