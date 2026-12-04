import { createGround, createTree, createRing } from './scene.js';

const CHUNK_SIZE = 80;
const VIEW_RADIUS = 3;
const TREE_DENSITY = 0.15;
const RING_DENSITY = 0.2;

function hash(x, z) {
  return x * 374761393 + z * 668265263;
}

function seededRandom(seed) {
  const x = Math.sin(seed) * 9301 + 49297;
  return x - Math.floor(x);
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.chunks = new Map();
    this.grounds = new Map();
    this.lastCenterX = null;
    this.lastCenterZ = null;
    this.rings = [];
  }

  update(playerX, playerZ) {
    const cx = Math.round(playerX / CHUNK_SIZE);
    const cz = Math.round(playerZ / CHUNK_SIZE);

    if (cx === this.lastCenterX && cz === this.lastCenterZ) return;
    this.lastCenterX = cx;
    this.lastCenterZ = cz;

    const needed = new Set();

    for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
      for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
        const key = `${cx + dx},${cz + dz}`;
        needed.add(key);

        if (!this.chunks.has(key)) {
          this.generateChunk(cx + dx, cz + dz);
        }
      }
    }

    for (const [key, chunk] of this.chunks) {
      if (!needed.has(key)) {
        this.removeChunk(chunk);
        this.chunks.delete(key);
      }
    }

    this.updateGround(playerX, playerZ);
  }

  generateChunk(cx, cz) {
    const objects = [];
    const seed = hash(cx, cz);
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;

    const treeCount = Math.floor(CHUNK_SIZE * CHUNK_SIZE * TREE_DENSITY / 100);
    for (let i = 0; i < treeCount; i++) {
      const r1 = seededRandom(seed + i * 3);
      const r2 = seededRandom(seed + i * 3 + 1);
      const x = baseX + (r1 - 0.5) * (CHUNK_SIZE - 10);
      const z = baseZ + (r2 - 0.5) * (CHUNK_SIZE - 10);
      const tree = createTree(x, z);
      this.scene.add(tree);
      objects.push(tree);
    }

    const ringCount = Math.floor(CHUNK_SIZE * CHUNK_SIZE * RING_DENSITY / 100);
    for (let i = 0; i < ringCount; i++) {
      const r1 = seededRandom(seed + i * 11 + 200);
      const r2 = seededRandom(seed + i * 11 + 201);
      const r3 = seededRandom(seed + i * 11 + 202);
      const x = baseX + (r1 - 0.5) * (CHUNK_SIZE - 10);
      const z = baseZ + (r2 - 0.5) * (CHUNK_SIZE - 10);
      const y = -0.5 + r3 * 12;
      const ring = createRing(x, y, z);
      ring.userData.ringId = `${cx},${cz},${i}`;
      // Algunos anillos son dobles: valen más y se ven morados
      if (seededRandom(seed + i * 11 + 203) < 0.15) {
        ring.userData.value = 100;
        ring.material.color.set(0xcc66ff);
        ring.material.emissive.set(0x9933ff);
      }
      this.scene.add(ring);
      objects.push(ring);
      this.rings.push(ring);
    }

    this.chunks.set(`${cx},${cz}`, objects);
  }

  removeChunk(objects) {
    for (const obj of objects) {
      if (obj.userData.isRing) {
        const idx = this.rings.indexOf(obj);
        if (idx !== -1) this.rings.splice(idx, 1);
      }
      this.scene.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    }
  }

  updateGround(playerX, playerZ) {
    const gx = Math.floor(playerX / 200);
    const gz = Math.floor(playerZ / 200);

    for (const [key, ground] of this.grounds) {
      const [kx, kz] = key.split(',').map(Number);
      if (Math.abs(kx - gx) > 1 || Math.abs(kz - gz) > 1) {
        this.scene.remove(ground);
        ground.geometry.dispose();
        ground.material.dispose();
        this.grounds.delete(key);
      }
    }

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${gx + dx},${gz + dz}`;
        if (!this.grounds.has(key)) {
          const ground = createGround();
          ground.position.set((gx + dx) * 200, -2, (gz + dz) * 200);
          this.scene.add(ground);
          this.grounds.set(key, ground);
        }
      }
    }
  }

  getActiveRings() {
    return this.rings.filter(r => !r.userData.collected);
  }

  collectRing(ring) {
    ring.userData.collected = true;
    this.scene.remove(ring);
    const idx = this.rings.indexOf(ring);
    if (idx !== -1) this.rings.splice(idx, 1);
  }

  collectRingById(ringId) {
    for (const objects of this.chunks.values()) {
      for (const obj of objects) {
        if (obj.userData.ringId === ringId && !obj.userData.collected) {
          this.collectRing(obj);
          return true;
        }
      }
    }
    return false;
  }

  removeObject(obj) {
    for (const objects of this.chunks.values()) {
      const idx = objects.indexOf(obj);
      if (idx !== -1) {
        objects.splice(idx, 1);
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
        return;
      }
    }
  }
}
