import * as THREE from 'three';
import { CAST } from '../config/storyScenes';
import { CharacterRig } from './CharacterMesh';
import { VehicleRig } from './VehicleMesh';

const EYE = 1.56;
const WIDE = 50;
const CLOSE = 34;
const lineTime = (words) => Math.max(2.6, 1.3 + words.length * 0.056);

// A scene of the story: its people stand around one spot and the camera cuts from face to face as they talk.
export class Cutscene {
  constructor(scene3d, { at, cast, lines, car }, { title, me, groundY = 0, clearView, onLine }) {
    this.scene3d = scene3d;
    this.at = at;
    this.title = title;
    this.lines = lines;
    this.clearView = clearView;
    this.onLine = onLine;
    this.y = groundY;
    this.line = -1;
    this.done = false;
    this.elapsed = 0;
    this.group = new THREE.Group();
    this.actors = new Map();
    // the first two talk face to face, the others close the ring
    const around = { 2: [0, Math.PI], 3: [0, 2.3, -2.2], 4: [0, 1.57, -1.57, Math.PI] }[cast.length];
    cast.forEach((who, i) => {
      const a = at.yaw + around[i];
      const r = cast.length > 2 ? 1.3 : 0.95;
      const rig = new CharacterRig(
        who === 'courier'
          ? { ...me, nickname: '', role: 'contact' }
          : { nickname: '', outfitId: 'vice-white', role: 'contact', look: CAST[who].look }
      );
      const x = at.x + Math.sin(a) * r;
      const z = at.z + Math.cos(a) * r;
      rig.group.position.set(x, this.y, z);
      rig.group.rotation.y = a + Math.PI;
      this.group.add(rig.group);
      this.actors.set(who, { rig, x, z, yaw: a + Math.PI });
    });
    if (car) {
      this.car = new VehicleRig({ id: 'scene-car', neon: '#ff5fa2', name: '', ...car });
      const a = at.yaw + Math.PI / 2;
      this.car.group.position.set(at.x + Math.sin(a) * 4.4, this.y, at.z + Math.cos(a) * 4.4);
      this.car.group.rotation.y = at.yaw;
      this.group.add(this.car.group);
    }
    scene3d.add(this.group);
    this.next();
  }

  // On to the next line, or to the end
  next() {
    this.line += 1;
    this.lineAge = 0;
    if (this.line >= this.lines.length) {
      this.done = true;
      return;
    }
    const [who, words, { act, view } = {}] = this.lines[this.line];
    Object.assign(this, { who, words, act, view, length: lineTime(words) });
    // a wide shot first, then faces, and now and then everybody
    this.shot = view ? 'view' : this.line === 0 ? 'wide' : this.line % 4 === 3 || !this.actors.has(who) ? 'two' : 'close';
    // nobody's back between the camera and a face
    for (const [name, { rig }] of this.actors) rig.group.visible = this.shot !== 'close' || name === who;
    if (view) this.turn = this._openSide(view);
    this.onLine?.();
  }

  // From which side can this place be filmed without a tower in the way?
  _openSide({ x, z }) {
    const from = { x, y: 24, z };
    const room = (a) => {
      const end = { x: x + Math.sin(a) * 78, y: 48, z: z + Math.cos(a) * 78 };
      const seen = this.clearView?.(from, end) || end;
      return Math.hypot(seen.x - x, seen.z - z);
    };
    const sides = [0.7, 2.27, 3.84, 5.41, 1.49, 3.06, 4.63, 6.2];
    return sides.reduce((best, a) => (Math.min(room(a), room(a + 0.5)) > Math.min(room(best), room(best + 0.5)) + 1 ? a : best));
  }

  hud() {
    const person = CAST[this.who];
    return {
      title: this.title,
      speaker: person.name,
      speakerColor: person.color,
      portrait: this.who,
      text: this.words,
      progress: (this.line + Math.min(1, this.lineAge / this.length)) / this.lines.length,
    };
  }

  update(dt, camera) {
    this.elapsed += dt;
    this.lineAge += dt;
    if (this.lineAge > this.length) this.next();
    if (this.done) return;
    const t = this.lineAge / this.length;
    const speaker = this.actors.get(this.who);
    for (const [who, actor] of this.actors) this._act(actor, who === this.who, speaker, dt);
    this._film(camera, t, speaker);
  }

  _act(actor, talking, speaker, dt) {
    const { rig } = actor;
    rig.updateAnimation('idle', dt, 0);
    // everybody looks at whoever talks; the talker at the one across
    const to = talking ? [...this.actors.values()].find((a) => a !== actor) : speaker;
    if (to) {
      const want = Math.atan2(to.x - actor.x, to.z - actor.z);
      const turn = Math.atan2(Math.sin(want - actor.yaw), Math.cos(want - actor.yaw));
      actor.yaw += turn * (1 - Math.exp(-4 * dt));
      rig.group.rotation.y = actor.yaw;
    }
    if (!talking) return;
    const beat = this.elapsed * 7.5;
    rig.headGroup.rotation.x = Math.sin(beat) * 0.05;
    rig.headGroup.rotation.y = Math.sin(beat * 0.31) * 0.12;
    const lift = Math.min(1, this.lineAge * 3, Math.max(0, (this.length - this.lineAge) * 3));
    const hand = (arm, raise, bend, wave) => {
      arm.rotation.x = -lift * (raise + Math.sin(beat * 0.55 + wave) * 0.16);
      if (arm.userData.elbow) arm.userData.elbow.rotation.x = -lift * (bend + Math.sin(beat * 0.8 + wave) * 0.22);
    };
    if (this.act === 'point') hand(rig.rightArm, 1.42, 0.12, 0);
    else {
      hand(rig.rightArm, this.act === 'angry' ? 0.95 : 0.42, 1.25, 0);
      if (this.act === 'angry') hand(rig.leftArm, 0.95, 1.25, 1.7);
    }
  }

  _film(camera, t, speaker) {
    const { at, y } = this;
    const look = { x: at.x, y: y + 1.35, z: at.z };
    const eye = { x: 0, y: 0, z: 0 };
    let fov = CLOSE;
    const ease = t * t * (3 - 2 * t);
    if (this.shot === 'view') {
      const a = this.turn + t * 0.5;
      const r = 62 - ease * 9;
      Object.assign(look, { x: this.view.x, y: 6, z: this.view.z });
      Object.assign(eye, { x: look.x + Math.sin(a) * r, y: 37 - ease * 6, z: look.z + Math.cos(a) * r });
      fov = WIDE;
    } else if (this.shot === 'close') {
      const other = [...this.actors.values()].find((a) => a !== speaker);
      // over the other one's shoulder
      const a = Math.atan2(other.x - speaker.x, other.z - speaker.z) + (this.line % 2 ? 0.42 : -0.42);
      const r = 2.75 - ease * 0.35;
      const head = y + EYE * (speaker.rig.group.scale.y || 1);
      Object.assign(look, { x: speaker.x, y: head - 0.07, z: speaker.z });
      Object.assign(eye, { x: speaker.x + Math.sin(a) * r, y: head + 0.06, z: speaker.z + Math.cos(a) * r });
    } else {
      const wide = this.shot === 'wide';
      const a = at.yaw + Math.PI / 2 + (this.line % 2 ? Math.PI : 0) + 0.5 - t * 0.35;
      const r = wide ? 9.5 - ease * 4 : 5 - ease * 0.5;
      Object.assign(eye, { x: at.x + Math.sin(a) * r, y: y + (wide ? 3.6 - ease * 1.7 : 1.6), z: at.z + Math.cos(a) * r });
      fov = wide ? WIDE : 40;
    }
    const seen = this.shot === 'view' ? eye : this.clearView?.(look, eye) || eye;
    camera.position.set(seen.x, seen.y, seen.z);
    camera.lookAt(look.x, look.y, look.z);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  dispose() {
    this.scene3d.remove(this.group);
    for (const { rig } of this.actors.values()) rig.dispose();
    this.car?.dispose();
  }
}
