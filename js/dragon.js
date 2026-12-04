// Dragón rojo jefe: aparece cerca del castillo, persigue a la escoba y lanza
// bolas de fuego (cada una quita 1 vida). Hacen falta DRAGON_HITS hechizos para derrotarlo.

export const CASTLE = { x: 60, z: 60 };
const TRIGGER_RADIUS = 60;    // a esta distancia del castillo aparece
const LEASH_RADIUS = 120;     // si te alejas más, deja de perseguirte y vuelve al castillo
const DRAGON_HITS = 10;
const HIT_RADIUS = 3.5;
const CHASE_DIST = 22;        // distancia que intenta mantener con la escoba
const CHASE_SPEED = 14;
const RETURN_SPEED = 10;
const PERCH = { x: CASTLE.x, y: 18, z: CASTLE.z };
const FIRE_COOLDOWN = 2.5;
const FIRE_WINDUP = 0.7;      // tiempo en que la boca brilla antes de disparar (aviso)
const FIRE_RANGE = 70;
const FIRE_SPEED = 13;        // lenta: se puede esquivar
const FIRE_LIFE = 6;
const FIREBALL_HIT_RADIUS = 1.1;

const RED = 0xa81c12;
const DARK = 0x4a0c0a;
const GOLD = 0xd4a017;

// Sombreados compartidos por todas las bolas de fuego
let fireGeo = null;
let fireMat = null;

function getFireAssets() {
  if (!fireGeo) {
    fireGeo = new THREE.SphereGeometry(0.45, 10, 10);
    fireMat = new THREE.MeshStandardMaterial({
      color: 0xff6600,
      emissive: 0xff4400,
      emissiveIntensity: 2,
    });
  }
  return { fireGeo, fireMat };
}

export function createDragonModel() {
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: RED, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.7 });
  const goldMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xffdd00, emissive: 0xffaa00, emissiveIntensity: 2 });

  // Torso
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), bodyMat);
  torso.scale.set(1.1, 0.95, 2.2);
  torso.castShadow = true;
  g.add(torso);

  // Panza dorada (como en el tesoro de Smaug)
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), goldMat);
  belly.scale.set(0.8, 0.35, 1.9);
  belly.position.set(0, -0.6, 0.1);
  g.add(belly);

  // Cuello
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 1.7, 10), bodyMat);
  neck.position.set(0, 1.0, 2.7);
  neck.rotation.x = Math.PI / 3;
  neck.castShadow = true;
  g.add(neck);

  // Cabeza (apunta a +z)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), bodyMat);
  head.scale.set(0.9, 0.85, 1.3);
  head.position.set(0, 2.0, 3.6);
  head.castShadow = true;
  g.add(head);

  // Hocico
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.0, 10), bodyMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 1.9, 4.5);
  g.add(snout);

  // Cuernos hacia atrás
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.0, 8), darkMat);
    horn.rotation.x = -1.0;
    horn.rotation.z = side * 0.35;
    horn.position.set(side * 0.35, 2.6, 3.2);
    g.add(horn);
  }

  // Ojos brillantes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), eyeMat);
    eye.position.set(side * 0.35, 2.2, 3.9);
    g.add(eye);
  }

  // Boca: el brillo avisa antes de disparar
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff3300, emissiveIntensity: 0 });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), mouthMat);
  mouth.position.set(0, 1.85, 4.9);
  g.add(mouth);

  // Cola: segmentos que se afinan
  for (let i = 0; i < 5; i++) {
    const r = 0.6 - i * 0.09;
    const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), bodyMat);
    seg.position.set(0, 0.25 - i * 0.12, -2.2 - i * 0.85);
    seg.castShadow = true;
    g.add(seg);
  }
  const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 6), darkMat);
  spike.rotation.x = -Math.PI / 2;
  spike.position.set(0, -0.2, -6.9);
  g.add(spike);

  // Patas
  for (const x of [-0.8, 0.8]) {
    for (const z of [-0.9, 1.1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.2, 8), darkMat);
      leg.position.set(x, -1.0, z);
      g.add(leg);
    }
  }

  // Alas: forma en el plano XY, pivotan en los hombros para batir
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.2);
  wingShape.lineTo(2.5, 1.5);
  wingShape.lineTo(4.4, 1.2);
  wingShape.lineTo(3.3, 0.5);
  wingShape.lineTo(4.0, 0.1);
  wingShape.lineTo(2.4, -0.4);
  wingShape.lineTo(0, -0.4);
  const wingGeo = new THREE.ShapeGeometry(wingShape);
  const wingMat = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.8, side: THREE.DoubleSide });

  const wings = {};
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.9, 1.1, 0.5);
    const wing = new THREE.Mesh(wingGeo, wingMat);
    wing.scale.x = side;
    wing.castShadow = true;
    pivot.add(wing);
    g.add(pivot);
    wings[side] = pivot;
  }

  // Referencias para animar
  g.userData.wings = wings;
  g.userData.bodyMat = bodyMat;
  g.userData.mouthMat = mouthMat;
  g.userData.mouthPos = mouth.position.clone();
  return g;
}

export class Dragon {
  // callbacks: onAppear(), onFire(), onPlayerHit(), onHit(pos, hitsLeft), onDefeat()
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.cb = callbacks;
    this.model = createDragonModel();
    this.model.visible = false;
    scene.add(this.model);

    this.state = 'hidden';       // hidden | active | idle | defeated
    this.hitsLeft = DRAGON_HITS;
    this.x = PERCH.x;
    this.y = PERCH.y;
    this.z = PERCH.z;
    this.fireTimer = FIRE_COOLDOWN;
    this.fireballs = [];
    this.wingPhase = 0;
    this.flashT = 0;
    this.deathT = 0;
    this.mouthPos = new THREE.Vector3();
    this.tmp = new THREE.Vector3();
  }

  // Mientras hay pelea, los dementores dejan de aparecer
  get inFight() {
    return this.state === 'active' || this.state === 'idle';
  }

  // Un hechizo en la posición pos: ¿le dio al dragón?
  tryHit(pos) {
    if (!this.inFight) return false;
    const dx = pos.x - this.x;
    const dy = pos.y - this.y;
    const dz = pos.z - this.z;
    if (dx * dx + dy * dy + dz * dz > HIT_RADIUS * HIT_RADIUS) return false;

    this.hitsLeft--;
    this.flashT = 0.2;
    if (this.hitsLeft <= 0) {
      this.defeat();
    } else if (this.cb.onHit) {
      this.cb.onHit({ x: this.x, y: this.y, z: this.z }, this.hitsLeft);
    }
    return true;
  }

  defeat() {
    this.state = 'defeated';
    this.deathT = 0;
    this.clearFireballs();
    if (this.cb.onDefeat) this.cb.onDefeat();
  }

  clearFireballs() {
    for (const f of this.fireballs) this.scene.remove(f.mesh);
    this.fireballs = [];
  }

  // player: {x,y,z}; canAct: false cuando el juego terminó
  update(dt, player, canAct) {
    if (this.state === 'defeated') {
      this.updateDeath(dt);
      this.updateFireballs(dt, player, false);
      return;
    }

    const dCastle = Math.hypot(player.x - CASTLE.x, player.z - CASTLE.z);

    if (this.state === 'hidden' && dCastle < TRIGGER_RADIUS) {
      this.state = 'active';
      this.model.visible = true;
      this.x = PERCH.x; this.y = PERCH.y; this.z = PERCH.z;
      this.fireTimer = FIRE_COOLDOWN;
      if (this.cb.onAppear) this.cb.onAppear();
    }
    if (this.state === 'hidden') return;

    if (this.state === 'active' && dCastle > LEASH_RADIUS) this.state = 'idle';
    if (this.state === 'idle' && dCastle < LEASH_RADIUS) this.state = 'active';

    // Movimiento
    if (this.state === 'active') {
      // Se coloca a CHASE_DIST de la escoba, del lado por donde viene
      let dx = this.x - player.x;
      let dz = this.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.01) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
      const tx = player.x + dx * CHASE_DIST;
      const tz = player.z + dz * CHASE_DIST;
      const ty = Math.min(40, Math.max(6, player.y + 5));
      this.moveToward(tx, ty, tz, dt, CHASE_SPEED);
    } else {
      this.moveToward(PERCH.x, PERCH.y, PERCH.z, dt, RETURN_SPEED);
    }

    // Orientación: mira a la escoba o, si no hay pelea, al castillo
    this.model.position.set(this.x, this.y, this.z);
    const look = this.state === 'active' ? player : PERCH;
    this.model.lookAt(look.x, look.y, look.z);
    if (this.flashT > 0) this.flashT -= dt;
    this.animateModel(dt);

    // Fuego
    if (this.state === 'active' && canAct) {
      const dPlayer = Math.hypot(player.x - this.x, player.z - this.z);
      if (dPlayer < FIRE_RANGE) {
        this.fireTimer -= dt;
        const glowing = this.fireTimer < FIRE_WINDUP && this.fireTimer > 0;
        this.model.userData.mouthMat.emissiveIntensity = glowing ? 2.5 * (1 - this.fireTimer / FIRE_WINDUP) : 0;
        if (this.fireTimer <= 0) {
          this.fireTimer = FIRE_COOLDOWN;
          this.shoot(player);
        }
      }
    } else {
      this.model.userData.mouthMat.emissiveIntensity = 0;
    }

    this.updateFireballs(dt, player, canAct);
  }

  moveToward(tx, ty, tz, dt, speed) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dz = tz - this.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.001) return;
    const step = Math.min(d, speed * dt);
    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    this.z += (dz / d) * step;
  }

  animateModel(dt) {
    const wings = this.model.userData.wings;
    this.wingPhase += dt * (this.state === 'active' ? 5 : 2);
    const flap = Math.sin(this.wingPhase) * 0.6;
    wings[-1].rotation.z = flap;
    wings[1].rotation.z = -flap;

    const bodyMat = this.model.userData.bodyMat;
    bodyMat.emissive.setRGB(this.flashT > 0 ? 0.6 : 0, 0, 0);
  }

  updateDeath(dt) {
    this.deathT += dt;
    this.model.rotation.z += dt * 1.2;
    this.model.position.y -= dt * 4;
    if (this.deathT > 3) this.model.visible = false;
  }

  shoot(player) {
    // Sale de la boca hacia la posición actual de la escoba
    this.model.userData.mouthMat.emissiveIntensity = 0;
    this.model.updateMatrixWorld(true);
    this.tmp.copy(this.model.userData.mouthPos);
    this.model.localToWorld(this.tmp);
    const sx = this.tmp.x, sy = this.tmp.y, sz = this.tmp.z;

    const dx = player.x - sx;
    const dy = player.y - sy;
    const dz = player.z - sz;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;

    const { fireGeo, fireMat } = getFireAssets();
    const mesh = new THREE.Mesh(fireGeo, fireMat);
    mesh.position.set(sx, sy, sz);
    this.scene.add(mesh);

    this.fireballs.push({
      mesh,
      vx: (dx / d) * FIRE_SPEED,
      vy: (dy / d) * FIRE_SPEED,
      vz: (dz / d) * FIRE_SPEED,
      life: 0,
    });
    if (this.cb.onFire) this.cb.onFire();
  }

  updateFireballs(dt, player, canAct) {
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i];
      f.life += dt;
      f.mesh.position.x += f.vx * dt;
      f.mesh.position.y += f.vy * dt;
      f.mesh.position.z += f.vz * dt;
      f.mesh.rotation.y += dt * 8;

      const p = f.mesh.position;
      const dx = player.x - p.x;
      const dy = player.y - p.y;
      const dz = player.z - p.z;
      const hitPlayer = canAct && dx * dx + dy * dy + dz * dz < FIREBALL_HIT_RADIUS * FIREBALL_HIT_RADIUS;

      if (hitPlayer || f.life > FIRE_LIFE || !canAct) {
        this.scene.remove(f.mesh);
        this.fireballs.splice(i, 1);
        if (hitPlayer && this.cb.onPlayerHit) this.cb.onPlayerHit();
      }
    }
  }
}
