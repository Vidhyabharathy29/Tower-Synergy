/* ==========================================================================
   TOWER SYNERGY - Enemy Types & Boss System (js/enemies.js)
   ========================================================================== */

(function (global) {
  'use strict';

  const ENEMY_DEFS = {
    basic: {
      id: 'basic',
      name: 'Goblin Raider',
      hp: 65,
      speed: 62,
      radius: 13,
      reward: 12,
      score: 25,
      baseDamage: 1,
      armor: 0,
      color: '#22c55e',
      accent: '#86efac'
    },
    fast: {
      id: 'fast',
      name: 'Shadow Runner',
      hp: 46,
      speed: 106,
      radius: 11,
      reward: 13,
      score: 30,
      baseDamage: 1,
      armor: 0,
      color: '#ec4899',
      accent: '#f9a8d4'
    },
    heavy: {
      id: 'heavy',
      name: 'War Brute',
      hp: 190,
      speed: 42,
      radius: 17,
      reward: 24,
      score: 55,
      baseDamage: 2,
      armor: 0.1,
      color: '#ea580c',
      accent: '#fdba74'
    },
    armoured: {
      id: 'armoured',
      name: 'Iron Golem',
      hp: 210,
      speed: 48,
      radius: 16,
      reward: 30,
      score: 70,
      baseDamage: 2,
      armor: 0.36, // Resists basic arrows; Cannon & Energy bypass armor
      color: '#64748b',
      accent: '#cbd5e1'
    },
    boss: {
      id: 'boss',
      name: 'Abyssal Dreadlord',
      hp: 4200,
      speed: 33,
      radius: 24,
      reward: 150,
      score: 500,
      baseDamage: 10,
      armor: 0.28,
      color: '#7e22ce',
      accent: '#f43f5e'
    }
  };

  class Enemy {
    constructor(type, pixelPath, levelId, waveIndex, callbacks) {
      this.type = type;
      this.def = ENEMY_DEFS[type];
      this.path = pixelPath;
      this.waypointIdx = 0;
      this.x = pixelPath[0].x;
      this.y = pixelPath[0].y;
      this.callbacks = callbacks || {};

      // Gentle progression scaling across levels & waves
      const scale = type === 'boss'
        ? 1
        : 1 + (levelId - 1) * 0.16 + waveIndex * 0.085;

      this.maxHp = Math.round(this.def.hp * scale);
      this.hp = this.maxHp;
      this.baseSpeed = this.def.speed * (1 + (levelId - 1) * 0.04);
      this.radius = this.def.radius;
      this.reward = this.def.reward;
      this.scoreValue = this.def.score;
      this.baseDamage = this.def.baseDamage;
      this.armor = this.def.armor;

      this.progress = 0;
      this.slowFactor = 0;
      this.slowTimer = 0;
      this.hitFlash = 0;
      this.walkPhase = Math.random() * Math.PI * 2;
      this.bossAbilityTimer = 5.5;
      this.surgeTimer = 0;
      this.dead = false;
      this.reachedBase = false;
      this.facing = 0;
    }

    applySlow(factor, duration) {
      const effectiveFactor = this.type === 'boss' ? factor * 0.5 : factor;
      if (effectiveFactor >= this.slowFactor || this.slowTimer <= 0.1) {
        this.slowFactor = effectiveFactor;
      }
      this.slowTimer = Math.max(this.slowTimer, duration);
    }

    takeDamage(rawDamage, sourceType, sourceTower) {
      if (this.dead || this.reachedBase) return 0;

      // Cannon and Energy pierce armor cleanly; Archer deals reduced damage vs heavy armor
      let dmg = rawDamage;
      if (this.armor > 0 && sourceType === 'archer') {
        dmg = Math.max(2, Math.round(rawDamage * (1 - this.armor)));
      } else if (this.armor > 0 && sourceType === 'ice') {
        dmg = Math.max(1, Math.round(rawDamage * (1 - this.armor * 0.5)));
      }

      this.hp -= dmg;
      this.hitFlash = 0.12;

      if (this.hp <= 0) {
        this.hp = 0;
        this.dead = true;
        if (sourceTower) sourceTower.kills += 1;
        if (this.callbacks.onKilled) this.callbacks.onKilled(this);
      }
      return dmg;
    }

    update(dt, allEnemies) {
      if (this.dead || this.reachedBase) return;

      this.walkPhase += dt * 9;
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.slowTimer > 0) {
        this.slowTimer -= dt;
        if (this.slowTimer <= 0) {
          this.slowTimer = 0;
          this.slowFactor = 0;
        }
      }
      if (this.surgeTimer > 0) {
        this.surgeTimer = Math.max(0, this.surgeTimer - dt);
      }

      // Boss special ability: Abyssal Surge every 6.5s (brief speed boost + small heal to nearby allies)
      if (this.type === 'boss') {
        this.bossAbilityTimer -= dt;
        if (this.bossAbilityTimer <= 0) {
          this.bossAbilityTimer = 6.5;
          this.surgeTimer = 1.8;
          if (this.callbacks.onBossPulse) this.callbacks.onBossPulse(this);
          for (const ally of allEnemies) {
            if (ally.dead || ally.reachedBase || ally === this) continue;
            if (Math.hypot(ally.x - this.x, ally.y - this.y) <= 130) {
              ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.12));
            }
          }
        }
      }

      let speed = this.baseSpeed * (1 - this.slowFactor);
      if (this.surgeTimer > 0) speed *= 1.45;

      let remaining = speed * dt;
      while (remaining > 0 && this.waypointIdx < this.path.length - 1) {
        const nextWp = this.path[this.waypointIdx + 1];
        const dx = nextWp.x - this.x;
        const dy = nextWp.y - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 0.001) {
          this.waypointIdx += 1;
          continue;
        }

        this.facing = Math.atan2(dy, dx);
        if (dist <= remaining) {
          this.x = nextWp.x;
          this.y = nextWp.y;
          this.progress += dist;
          remaining -= dist;
          this.waypointIdx += 1;
        } else {
          this.x += (dx / dist) * remaining;
          this.y += (dy / dist) * remaining;
          this.progress += remaining;
          remaining = 0;
        }
      }

      if (this.waypointIdx >= this.path.length - 1) {
        this.reachedBase = true;
        if (this.callbacks.onReachedBase) this.callbacks.onReachedBase(this);
      }
    }

    draw(ctx) {
      if (this.dead || this.reachedBase) return;
      const bob = Math.sin(this.walkPhase) * 2;
      const isChilled = this.slowTimer > 0;

      ctx.save();
      ctx.translate(this.x, this.y);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(0, this.radius * 0.72, this.radius * 0.85, this.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Chill ring indicator
      if (isChilled) {
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Boss dark aura
      if (this.type === 'boss') {
        ctx.save();
        ctx.rotate(this.walkPhase * 0.25);
        ctx.strokeStyle = this.surgeTimer > 0 ? '#f43f5e' : '#a855f7';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const bodyColor = this.hitFlash > 0
        ? '#ffffff'
        : isChilled
          ? '#38bdf8'
          : this.def.color;

      ctx.translate(0, bob);

      if (this.type === 'armoured') {
        // Octagonal armored shield silhouette
        ctx.fillStyle = bodyColor;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
          const px = Math.cos(a) * this.radius;
          const py = Math.sin(a) * this.radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner armor plate cross
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(7, 0);
        ctx.moveTo(0, -7);
        ctx.lineTo(0, 7);
        ctx.stroke();
      } else if (this.type === 'fast') {
        // Sleek diamond runner facing direction
        ctx.save();
        ctx.rotate(this.facing);
        ctx.fillStyle = bodyColor;
        ctx.strokeStyle = this.def.accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(this.radius + 3, 0);
        ctx.lineTo(-this.radius * 0.7, -this.radius * 0.85);
        ctx.lineTo(-this.radius * 0.35, 0);
        ctx.lineTo(-this.radius * 0.7, this.radius * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (this.type === 'boss') {
        // Horned Boss body + crown
        ctx.fillStyle = bodyColor;
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Horns
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-14, -14);
        ctx.lineTo(-22, -28);
        ctx.lineTo(-5, -20);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(14, -14);
        ctx.lineTo(22, -28);
        ctx.lineTo(5, -20);
        ctx.closePath();
        ctx.fill();

        // Glowing eyes
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(-7, -3, 3.5, 0, Math.PI * 2);
        ctx.arc(7, -3, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Basic & Heavy circular fighters
        ctx.fillStyle = bodyColor;
        ctx.strokeStyle = this.def.accent;
        ctx.lineWidth = this.type === 'heavy' ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eyes
        ctx.fillStyle = '#0f172a';
        const ex = Math.cos(this.facing) * 3;
        const ey = Math.sin(this.facing) * 2;
        ctx.beginPath();
        ctx.arc(ex - 3.5, ey - 2, 2.2, 0, Math.PI * 2);
        ctx.arc(ex + 3.5, ey - 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Health bar above enemy
      const barW = Math.max(24, this.radius * 2.1);
      const barH = this.type === 'boss' ? 6 : 4.5;
      const barY = -this.radius - 11;
      const pct = Math.max(0, this.hp / this.maxHp);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);
      ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
      ctx.fillRect(-barW / 2, barY, barW * pct, barH);

      ctx.restore();
    }
  }

  global.GameEnemies = {
    ENEMY_DEFS,
    Enemy
  };
})(window);
