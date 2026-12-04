// Objetos especiales: la snitch dorada (muchos puntos, muy esquiva) y las pociones
// (vida, escudo o turbo). Se generan cerca de la escoba y se quitan al alejarse.

export const SNITCH_SCORE = 500;
const SNITCH_CAPTURE_RADIUS = 2.2;
const SNITCH_FLEE_RADIUS = 9;
const SNITCH_LIFETIME = 40;          // segundos antes de desaparecer
const SNITCH_RESPAWN = 25;           // segundos entre snitches
const POTION_RESPAWN = 16;           // segundos entre pociones
const POTION_CAPTURE_RADIUS = 2.0;
const MAX_POTIONS = 2;
const CLEANUP_DIST = 160;

export const POTION_TYPES = {
  heal:   { color: 0xff3355, label: 'Vida' },
  shield: { color: 0x3399ff, label: 'Escudo' },
  turbo:  { color: 0x33ff88, label: 'Turbo' },
};

// Snitch: esfera dorada con alitas que bate
export class Snitch {
  constructor(scene, x, y, z) {
    this.scene = scene;
    this.group = new THREE.Group();

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd700, emissive: 0xffaa00, emissiveIntensity: 0.8, metalness: 0.9, roughness: 0.2,
    });
    this.group.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), goldMat));

    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3, side: THREE.DoubleSide,
      transparent: true, opacity: 0.85,
    });
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.5, 0.5, 0.9, 0.1);
    wingShape.quadraticCurveTo(0.5, -0.1, 0, 0);
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    this.wings = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.1, 0);
      const w = new THREE.Mesh(wingGeo, wingMat);
      w.scale.x = side;
      pivot.add(w);
      this.group.add(pivot);
      this.wings.push({ pivot, side });
    }

    this.group.position.set(x, y, z);
    scene.add(this.group);

    this.vx = 0; this.vy = 0; this.vz = 0;
    this.targetDir = this.randomDir();
    this.steerT = 0;
    this.age = 0;
    this.phase = Math.random() * Math.PI * 2;
  }

  randomDir() {
    const a = Math.random() * Math.PI * 2;
    const b = (Math.random() - 0.5) * 0.8;
    return { x: Math.cos(a) * Math.cos(b), y: Math.sin(b), z: Math.sin(a) * Math.cos(b) };
  }

  // Devuelve 'captured', 'expired' o null
  update(dt, player) {
    this.age += dt;
    const p = this.group.position;

    const dx = p.x - player.x;
    const dy = p.y - player.y;
    const dz = p.z - player.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

    if (dist < SNITCH_CAPTURE_RADIUS) return 'captured';
    if (this.age > SNITCH_LIFETIME) return 'expired';

    // Si la escoba se acerca, huye con rapidez; si no, vaga en direcciones nuevas
    let desired;
    let speed;
    if (dist < SNITCH_FLEE_RADIUS && dist > 0.01) {
      desired = { x: dx / dist, y: dy / dist, z: dz / dist };
      speed = 18;
    } else {
      this.steerT -= dt;
      if (this.steerT <= 0) {
        this.targetDir = this.randomDir();
        this.steerT = 0.8 + Math.random() * 0.8;
      }
      desired = this.targetDir;
      speed = 9;
    }

    const k = Math.min(1, 3 * dt);
    this.vx += (desired.x * speed - this.vx) * k;
    this.vy += (desired.y * speed - this.vy) * k;
    this.vz += (desired.z * speed - this.vz) * k;

    p.x += this.vx * dt;
    p.y = Math.min(30, Math.max(2, p.y + this.vy * dt));
    p.z += this.vz * dt;

    // Aletea y gira hacia donde va
    const flap = Math.sin((this.age + this.phase) * 40) * 0.8;
    for (const w of this.wings) w.pivot.rotation.z = w.side * flap;
    this.group.rotation.y = Math.atan2(this.vx, this.vz);

    return null;
  }

  dispose() {
    this.scene.remove(this.group);
  }
}

// Poción: frasco de vidrio con líquido brillante que flota
export class Potion {
  constructor(scene, type, x, y, z) {
    this.scene = scene;
    this.type = type;
    this.group = new THREE.Group();
    const color = POTION_TYPES[type].color;

    const glass = new THREE.MeshStandardMaterial({
      color: 0xdddddd, transparent: true, opacity: 0.35, roughness: 0.1,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 12), glass);
    body.position.y = 0.2;
    this.group.add(body);

    const liquidMat = new THREE.MeshStandardMaterial({
      color, emissive: color, emissiveIntensity: 1.2, roughness: 0.3,
    });
    const liquid = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), liquidMat);
    liquid.position.y = 0.15;
    this.group.add(liquid);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.15, 8), glass);
    neck.position.y = 0.47;
    this.group.add(neck);

    this.group.position.set(x, y, z);
    scene.add(this.group);
    this.age = 0;
    this.baseY = y;
  }

  // Devuelve true cuando la escoba la toma
  update(dt, player) {
    this.age += dt;
    this.group.position.y = this.baseY + Math.sin(this.age * 2.5) * 0.3;
    this.group.rotation.y += dt * 1.5;

    const p = this.group.position;
    const dx = p.x - player.x;
    const dy = p.y - player.y;
    const dz = p.z - player.z;
    return dx * dx + dy * dy + dz * dz < POTION_CAPTURE_RADIUS * POTION_CAPTURE_RADIUS;
  }

  dispose() {
    this.scene.remove(this.group);
  }
}

// Genera y limpia los objetos alrededor de la escoba
export class ItemManager {
  // callbacks: onSnitchCapture(), onPotion(type)
  constructor(scene, callbacks = {}) {
    this.scene = scene;
    this.cb = callbacks;
    this.snitch = null;
    this.snitchTimer = SNITCH_RESPAWN / 2;
    this.potions = [];
    this.potionTimer = POTION_RESPAWN / 2;
  }

  // Posición aleatoria a una distancia dada de la escoba
  spawnPos(player, minD, maxD) {
    const a = Math.random() * Math.PI * 2;
    const d = minD + Math.random() * (maxD - minD);
    return {
      x: player.x + Math.cos(a) * d,
      z: player.z + Math.sin(a) * d,
      y: 2 + Math.random() * 12,
    };
  }

  update(dt, player) {
    // Snitch
    if (!this.snitch) {
      this.snitchTimer -= dt;
      if (this.snitchTimer <= 0) {
        const s = this.spawnPos(player, 35, 55);
        this.snitch = new Snitch(this.scene, s.x, s.y, s.z);
        this.snitchTimer = SNITCH_RESPAWN;
      }
    } else {
      const result = this.snitch.update(dt, player);
      if (result === 'captured') {
        this.snitch.dispose();
        this.snitch = null;
        this.snitchTimer = SNITCH_RESPAWN;
        if (this.cb.onSnitchCapture) this.cb.onSnitchCapture();
      } else if (result === 'expired') {
        this.snitch.dispose();
        this.snitch = null;
        this.snitchTimer = SNITCH_RESPAWN;
      }
    }

    // Pociones
    this.potionTimer -= dt;
    if (this.potionTimer <= 0 && this.potions.length < MAX_POTIONS) {
      this.potionTimer = POTION_RESPAWN;
      const types = Object.keys(POTION_TYPES);
      const type = types[Math.floor(Math.random() * types.length)];
      const s = this.spawnPos(player, 30, 50);
      this.potions.push(new Potion(this.scene, type, s.x, s.y, s.z));
    }
    for (let i = this.potions.length - 1; i >= 0; i--) {
      const potion = this.potions[i];
      const taken = potion.update(dt, player);
      const far = this.distTo(potion.group.position, player) > CLEANUP_DIST;
      if (taken) {
        potion.dispose();
        this.potions.splice(i, 1);
        if (this.cb.onPotion) this.cb.onPotion(potion.type);
      } else if (far) {
        potion.dispose();
        this.potions.splice(i, 1);
      }
    }
  }

  distTo(p, player) {
    const dx = p.x - player.x;
    const dy = p.y - player.y;
    const dz = p.z - player.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
}
