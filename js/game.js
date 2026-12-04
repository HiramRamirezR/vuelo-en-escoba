const RING_SCORE = 50;

export class Game {
  constructor() {
    this.score = 0;
    this.distance = 0;
    this.maxDistance = 0;
    this.gameOver = false;
    this.lastPos = { x: 0, z: 0 };
    this.hitCooldown = 0;
    this.hp = 5;
    this.maxHp = 5;
    this.shieldT = 0;   // segundos de escudo restantes
    this.turboT = 0;    // segundos de turbo restantes
  }

  reset() {
    this.score = 0;
    this.distance = 0;
    this.maxDistance = 0;
    this.gameOver = false;
    this.hitCooldown = 0;
    this.hp = this.maxHp;
  }

  update(playerPos, deltaTime, world, onRingCollect) {
    if (this.gameOver) return;

    const dx = playerPos.x - this.lastPos.x;
    const dz = playerPos.z - this.lastPos.z;
    this.distance += Math.sqrt(dx * dx + dz * dz);
    this.maxDistance = Math.max(this.maxDistance, this.distance);
    this.lastPos.x = playerPos.x;
    this.lastPos.z = playerPos.z;

    if (this.hitCooldown > 0) {
      this.hitCooldown -= deltaTime;
    }
    if (this.shieldT > 0) this.shieldT -= deltaTime;
    if (this.turboT > 0) this.turboT -= deltaTime;

    this.checkRingCollisions(playerPos, world, onRingCollect);
    this.updateHUD(playerPos.y);
  }

  takeDamage(amount) {
    // Con escudo, el golpe se absorbe: cuenta como impacto pero no quita vida
    if (this.shieldT > 0 && !this.gameOver) return true;
    if (this.hitCooldown > 0 || this.gameOver) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitCooldown = 0.5;
    if (this.hp <= 0) {
      this.gameOver = true;
    }
    return true;
  }

  checkRingCollisions(playerPos, world, onCollect) {
    const rings = world.getActiveRings();
    for (const ring of rings) {
      const dx = playerPos.x - ring.position.x;
      const dy = (playerPos.y || 1.8) - ring.position.y;
      const dz = playerPos.z - ring.position.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist < ring.userData.radius) {
        world.collectRing(ring);
        const value = ring.userData.value ?? RING_SCORE;
        this.score += value;
        this.flashScore(value);
        if (onCollect) onCollect(ring);
      }
    }
  }

  checkObstacleCollision(playerPos, objects, onHit) {
    if (this.hitCooldown > 0 || this.gameOver) return false;

    for (const obj of objects) {
      if (!obj.userData.isCollidable) continue;

      const minY = obj.userData.collisionMinY ?? -Infinity;
      const maxY = obj.userData.collisionMaxY ?? Infinity;
      const py = playerPos.y ?? 1.8;
      if (py < minY || py > maxY) continue;

      const dx = playerPos.x - obj.position.x;
      const dz = playerPos.z - obj.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);

      if (dist < obj.userData.radius + 0.5) {
        this.hitCooldown = 0.5;
        onHit(obj);
        return true;
      }
    }
    return false;
  }

  flashScore(points) {
    const el = document.getElementById('score-value');
    if (!el) return;
    el.textContent = this.score;
    el.style.color = '#ffd700';
    el.style.transition = 'none';
    setTimeout(() => {
      el.style.transition = 'color 0.5s';
      el.style.color = 'white';
    }, 100);
  }

  addScore(points) {
    this.score += points;
    this.flashScore(points);
  }

  updateHUD(altitude) {
    const scoreEl = document.getElementById('score-value');
    const altEl = document.getElementById('altitude-value');
    const hpEl = document.getElementById('hp-value');
    if (scoreEl) scoreEl.textContent = this.score;
    if (altEl) altEl.textContent = Math.round(altitude);
    const distEl = document.getElementById('distance-value');
    if (distEl) distEl.textContent = Math.round(this.distance);
    if (hpEl) hpEl.textContent = '❤️'.repeat(this.hp) + '🖤'.repeat(this.maxHp - this.hp);
  }
}
