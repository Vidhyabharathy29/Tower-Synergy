/* ==========================================================================
   TOWER SYNERGY - Towers, Projectiles & Synergy Engine (js/towers.js)
   ========================================================================== */

(function (global) {
  'use strict';

  const SYNERGY_RANGE_TILES = 2.35;

  const TOWER_DEFS = {
    archer: {
      id: 'archer',
      name: 'Archer Tower',
      shortName: 'Archer',
      icon: '🏹',
      key: '1',
      cost: 60,
      color: '#10b981',
      accent: '#6ee7b7',
      damage: 20,
      fireRate: 1.8, // shots per second
      range: 2.9, // in tiles
      projectileSpeed: 540,
      description: 'Rapid arrows with long range.',
      upgrades: [
        { cost: 55, damageMult: 1.45, rateMult: 1.15, rangeAdd: 0.25 },
        { cost: 90, damageMult: 2.1, rateMult: 1.32, rangeAdd: 0.5 }
      ]
    },
    cannon: {
      id: 'cannon',
      name: 'Cannon Tower',
      shortName: 'Cannon',
      icon: '💣',
      key: '2',
      cost: 100,
      color: '#ef4444',
      accent: '#fca5a5',
      damage: 54,
      fireRate: 0.68,
      range: 2.45,
      splashRadius: 68, // pixels
      projectileSpeed: 340,
      description: 'Heavy splash shells that crush armoured foes.',
      upgrades: [
        { cost: 85, damageMult: 1.5, rateMult: 1.12, rangeAdd: 0.2, splashAdd: 14 },
        { cost: 130, damageMult: 2.2, rateMult: 1.25, rangeAdd: 0.4, splashAdd: 26 }
      ]
    },
    ice: {
      id: 'ice',
      name: 'Ice Tower',
      shortName: 'Ice',
      icon: '❄️',
      key: '3',
      cost: 85,
      color: '#0ea5e9',
      accent: '#7dd3fc',
      damage: 14,
      fireRate: 1.15,
      range: 2.35,
      slowFactor: 0.42, // 42% slow
      slowDuration: 2.4,
      projectileSpeed: 420,
      description: 'Chills enemies and sets up Shatter & Frostbite combos.',
      upgrades: [
        { cost: 75, damageMult: 1.5, rateMult: 1.15, rangeAdd: 0.25, slowAdd: 0.08 },
        { cost: 115, damageMult: 2.2, rateMult: 1.3, rangeAdd: 0.45, slowAdd: 0.14 }
      ]
    },
    energy: {
      id: 'energy',
      name: 'Energy Tower',
      shortName: 'Energy',
      icon: '⚡',
      key: '4',
      cost: 110,
      color: '#eab308',
      accent: '#fde047',
      damage: 22,
      fireRate: 1.35,
      range: 2.35,
      auraDmgBonus: [0.20, 0.30, 0.40],
      auraRateBonus: [0.15, 0.22, 0.30],
      description: 'Overcharges nearby towers & zaps enemies with lightning.',
      upgrades: [
        { cost: 95, damageMult: 1.45, rateMult: 1.15, rangeAdd: 0.2 },
        { cost: 140, damageMult: 2.15, rateMult: 1.3, rangeAdd: 0.4 }
      ]
    }
  };

  const SYNERGY_META = {
    overcharge: {
      id: 'overcharge',
      label: 'Overcharge',
      color: '#facc15',
      glow: 'rgba(250, 204, 21, 0.55)'
    },
    shatter: {
      id: 'shatter',
      label: 'Shatter Combo',
      color: '#fb923c',
      glow: 'rgba(251, 146, 60, 0.55)'
    },
    frostbite: {
      id: 'frostbite',
      label: 'Frostbite Volley',
      color: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.55)'
    },
    crossfire: {
      id: 'crossfire',
      label: 'Crossfire Focus',
      color: '#34d399',
      glow: 'rgba(52, 211, 153, 0.55)'
    },
    resonance: {
      id: 'resonance',
      label: 'Resonance Grid',
      color: '#c084fc',
      glow: 'rgba(192, 132, 252, 0.55)'
    }
  };

  const TARGET_MODES = ['first', 'strongest', 'closest'];

  function getPairSynergyType(typeA, typeB) {
    const pair = [typeA, typeB].sort().join('+');
    if (pair === 'energy+energy') return 'resonance';
    if (typeA === 'energy' || typeB === 'energy') return 'overcharge';
    if (pair === 'cannon+ice') return 'shatter';
    if (pair === 'archer+ice') return 'frostbite';
    if (pair === 'archer+cannon') return 'crossfire';
    return null;
  }

  /**
   * Recompute all synergy bonuses and visual links across all placed towers.
   */
  function computeSynergies(towers) {
    for (const t of towers) {
      t.synergyDmgBonus = 0;
      t.synergyRateBonus = 0;
      t.synergyRangeBonus = 0;
      t.synergySplashBonus = 0;
      t.hasShatter = false;
      t.hasFrostbite = false;
      t.activeSynergyTags = [];
    }

    const links = [];
    const seenTags = new Map();
    for (const t of towers) seenTags.set(t.id, new Set());

    for (let i = 0; i < towers.length; i++) {
      for (let j = i + 1; j < towers.length; j++) {
        const a = towers[i];
        const b = towers[j];
        const dist = Math.hypot(a.col - b.col, a.row - b.row);
        if (dist > SYNERGY_RANGE_TILES) continue;

        const synKey = getPairSynergyType(a.type, b.type);
        if (!synKey) continue;

        const meta = SYNERGY_META[synKey];
        links.push({ a, b, type: synKey, meta });

        if (synKey === 'overcharge') {
          const source = a.type === 'energy' ? a : b;
          const target = a.type === 'energy' ? b : a;
          const def = TOWER_DEFS.energy;
          const dmgBoost = def.auraDmgBonus[source.level - 1];
          const rateBoost = def.auraRateBonus[source.level - 1];
          target.synergyDmgBonus = Math.min(0.65, target.synergyDmgBonus + dmgBoost);
          target.synergyRateBonus = Math.min(0.48, target.synergyRateBonus + rateBoost);
          seenTags.get(target.id).add(`⚡ Overcharge (+${Math.round(dmgBoost * 100)}% DMG)`);
          seenTags.get(source.id).add(`⚡ Boosting ${target.def.shortName}`);
        } else if (synKey === 'resonance') {
          a.synergyDmgBonus += 0.25;
          b.synergyDmgBonus += 0.25;
          a.synergyRangeBonus += 0.12;
          b.synergyRangeBonus += 0.12;
          seenTags.get(a.id).add('🔮 Resonance (+25% DMG)');
          seenTags.get(b.id).add('🔮 Resonance (+25% DMG)');
        } else if (synKey === 'shatter') {
          const cannon = a.type === 'cannon' ? a : b;
          const ice = a.type === 'ice' ? a : b;
          if (!cannon.hasShatter) {
            cannon.hasShatter = true;
            cannon.synergySplashBonus += 0.15;
          }
          ice.synergyRateBonus += 0.12;
          seenTags.get(cannon.id).add('💥 Shatter (+35% vs Chilled)');
          seenTags.get(ice.id).add('💥 Shatter Link (+12% SPD)');
        } else if (synKey === 'frostbite') {
          const archer = a.type === 'archer' ? a : b;
          const ice = a.type === 'ice' ? a : b;
          if (!archer.hasFrostbite) {
            archer.hasFrostbite = true;
            archer.synergyRateBonus += 0.20;
          }
          ice.synergyDmgBonus += 0.15;
          seenTags.get(archer.id).add('❄️ Frostbite (+20% SPD & Crit)');
          seenTags.get(ice.id).add('❄️ Frostbite Link (+15% DMG)');
        } else if (synKey === 'crossfire') {
          if (!seenTags.get(a.id).has('🎯 Crossfire (+15% RNG/DMG)')) {
            a.synergyRangeBonus += 0.15;
            a.synergyDmgBonus += 0.15;
          }
          if (!seenTags.get(b.id).has('🎯 Crossfire (+15% RNG/DMG)')) {
            b.synergyRangeBonus += 0.15;
            b.synergyDmgBonus += 0.15;
          }
          seenTags.get(a.id).add('🎯 Crossfire (+15% RNG/DMG)');
          seenTags.get(b.id).add('🎯 Crossfire (+15% RNG/DMG)');
        }
      }
    }

    for (const t of towers) {
      t.activeSynergyTags = Array.from(seenTags.get(t.id));
    }

    return links;
  }

  /**
   * Preview which synergy links would form if placing `type` at `(col, row)`.
   */
  function previewSynergiesAt(col, row, type, towers) {
    const previews = [];
    for (const t of towers) {
      const dist = Math.hypot(t.col - col, t.row - row);
      if (dist > SYNERGY_RANGE_TILES) continue;
      const synKey = getPairSynergyType(type, t.type);
      if (synKey) {
        previews.push({ target: t, type: synKey, meta: SYNERGY_META[synKey] });
      }
    }
    return previews;
  }

  let nextTowerId = 1;

  class Tower {
    constructor(col, row, type, tileSize) {
      this.id = nextTowerId++;
      this.col = col;
      this.row = row;
      this.type = type;
      this.def = TOWER_DEFS[type];
      this.tileSize = tileSize;
      this.x = col * tileSize + tileSize / 2;
      this.y = row * tileSize + tileSize / 2;

      this.level = 1;
      this.totalInvested = this.def.cost;
      this.kills = 0;
      this.targetMode = 'first';

      this.angle = -Math.PI / 2;
      this.cooldown = 0;
      this.recoil = 0;
      this.pulsePhase = Math.random() * Math.PI * 2;
      this.spawnPop = 1;

      // Synergy bonuses populated by computeSynergies
      this.synergyDmgBonus = 0;
      this.synergyRateBonus = 0;
      this.synergyRangeBonus = 0;
      this.synergySplashBonus = 0;
      this.hasShatter = false;
      this.hasFrostbite = false;
      this.activeSynergyTags = [];
    }

    getUpgradeCost() {
      if (this.level >= 3) return null;
      return this.def.upgrades[this.level - 1].cost;
    }

    getSellValue() {
      return Math.round(this.totalInvested * 0.72);
    }

    getDamage() {
      let dmg = this.def.damage;
      if (this.level > 1) {
        dmg *= this.def.upgrades[this.level - 2].damageMult;
      }
      return Math.round(dmg * (1 + this.synergyDmgBonus));
    }

    getFireRate() {
      let rate = this.def.fireRate;
      if (this.level > 1) {
        rate *= this.def.upgrades[this.level - 2].rateMult;
      }
      return +(rate * (1 + this.synergyRateBonus)).toFixed(2);
    }

    getRangeTiles() {
      let rng = this.def.range;
      if (this.level > 1) {
        rng += this.def.upgrades[this.level - 2].rangeAdd;
      }
      return +(rng * (1 + this.synergyRangeBonus)).toFixed(2);
    }

    getRangePixels() {
      return this.getRangeTiles() * this.tileSize;
    }

    getSplashRadius() {
      if (!this.def.splashRadius) return 0;
      let splash = this.def.splashRadius;
      if (this.level > 1 && this.def.upgrades[this.level - 2].splashAdd) {
        splash += this.def.upgrades[this.level - 2].splashAdd;
      }
      return splash * (1 + this.synergySplashBonus);
    }

    getSlowFactor() {
      if (!this.def.slowFactor) return 0;
      let slow = this.def.slowFactor;
      if (this.level > 1 && this.def.upgrades[this.level - 2].slowAdd) {
        slow += this.def.upgrades[this.level - 2].slowAdd;
      }
      return Math.min(0.68, slow);
    }

    upgrade() {
      const cost = this.getUpgradeCost();
      if (cost === null) return false;
      this.totalInvested += cost;
      this.level += 1;
      this.spawnPop = 1;
      return true;
    }

    cycleTargetMode() {
      const idx = TARGET_MODES.indexOf(this.targetMode);
      this.targetMode = TARGET_MODES[(idx + 1) % TARGET_MODES.length];
      return this.targetMode;
    }

    findTarget(enemies) {
      const rangePx = this.getRangePixels();
      let chosen = null;
      let bestMetric = -Infinity;

      for (const e of enemies) {
        if (e.dead || e.reachedBase) continue;
        const dist = Math.hypot(e.x - this.x, e.y - this.y);
        if (dist > rangePx) continue;

        let metric = 0;
        if (this.targetMode === 'first') {
          metric = e.progress;
        } else if (this.targetMode === 'strongest') {
          metric = e.hp * 1000 + e.progress;
        } else {
          metric = -dist;
        }

        // Ice tower prioritizes un-chilled targets slightly so slow spreads well
        if (this.type === 'ice' && e.slowTimer <= 0.1) {
          metric += 500;
        }

        if (metric > bestMetric) {
          bestMetric = metric;
          chosen = e;
        }
      }
      return chosen;
    }

    update(dt, enemies, projectiles, lightningArcs, particles, overdriveMult = 1) {
      this.pulsePhase += dt * 3;
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 5);
      if (this.spawnPop > 0) this.spawnPop = Math.max(0, this.spawnPop - dt * 3.5);

      this.cooldown -= dt * overdriveMult;
      if (this.cooldown > 0) return;

      const target = this.findTarget(enemies);
      if (!target) return;

      this.angle = Math.atan2(target.y - this.y, target.x - this.x);
      this.cooldown = 1 / this.getFireRate();
      this.recoil = 1;

      if (this.type === 'energy') {
        // Instant chain/arc lightning strike
        const dmg = this.getDamage();
        target.takeDamage(dmg, 'energy', this);
        lightningArcs.push({
          points: this._buildLightningPoints(this.x, this.y - 6, target.x, target.y),
          life: 0.18,
          maxLife: 0.18,
          color: '#fde047'
        });

        // Level 2+ Energy chains to 1 nearby secondary enemy
        if (this.level >= 2) {
          let secondary = null;
          let minD = 95;
          for (const e of enemies) {
            if (e === target || e.dead || e.reachedBase) continue;
            const d = Math.hypot(e.x - target.x, e.y - target.y);
            if (d < minD) {
              minD = d;
              secondary = e;
            }
          }
          if (secondary) {
            secondary.takeDamage(Math.round(dmg * 0.6), 'energy', this);
            lightningArcs.push({
              points: this._buildLightningPoints(target.x, target.y, secondary.x, secondary.y),
              life: 0.16,
              maxLife: 0.16,
              color: '#a78bfa'
            });
          }
        }

        particles.push({
          x: target.x,
          y: target.y,
          vx: 0,
          vy: 0,
          radius: 10,
          life: 0.2,
          maxLife: 0.2,
          color: '#fde047',
          ring: true
        });

        if (global.GameAudio) global.GameAudio.playEnergy();
      } else {
        // Spawn projectile
        projectiles.push(new Projectile(this, target));
        if (global.GameAudio) {
          if (this.type === 'archer') global.GameAudio.playArcher();
          else if (this.type === 'cannon') global.GameAudio.playCannon();
          else if (this.type === 'ice') global.GameAudio.playIce();
        }
      }
    }

    _buildLightningPoints(x1, y1, x2, y2) {
      const pts = [{ x: x1, y: y1 }];
      const steps = 4;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const jx = (Math.random() - 0.5) * 14;
        const jy = (Math.random() - 0.5) * 14;
        pts.push({
          x: x1 + (x2 - x1) * t + jx,
          y: y1 + (y2 - y1) * t + jy
        });
      }
      pts.push({ x: x2, y: y2 });
      return pts;
    }

    draw(ctx, isSelected, isHovered, isOverdrive = false) {
      const { x, y } = this;
      const scale = 1 + this.spawnPop * 0.16;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Selection or hover range ring
      if (isSelected || isHovered) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, this.getRangePixels() / scale, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? 'rgba(56, 189, 248, 0.13)' : 'rgba(255, 255, 255, 0.07)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = isSelected ? 'rgba(56, 189, 248, 0.9)' : 'rgba(255, 255, 255, 0.5)';
        ctx.stroke();
        ctx.restore();
      }

      // Overdrive golden shock ring
      if (isOverdrive) {
        const op = 0.5 + 0.5 * Math.sin(this.pulsePhase * 2.4);
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 + op * 0.45})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 25 + op * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Energy aura glow
      if (this.type === 'energy') {
        const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase);
        ctx.beginPath();
        ctx.arc(0, 0, 27 + pulse * 5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(250, 204, 21, ${0.12 + pulse * 0.1})`;
        ctx.fill();
      }

      // Ground drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 15, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // 3D Stone Pedestal (bottom bevel + top deck)
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-21, -15, 42, 37, 10);
      ctx.fill();

      const pedGrad = ctx.createLinearGradient(0, -19, 0, 19);
      pedGrad.addColorStop(0, '#334155');
      pedGrad.addColorStop(1, '#1e293b');
      ctx.fillStyle = pedGrad;
      ctx.strokeStyle = this.activeSynergyTags.length > 0 ? '#fbbf24' : '#64748b';
      ctx.lineWidth = this.activeSynergyTags.length > 0 ? 2.5 : 1.8;
      ctx.beginPath();
      ctx.roundRect(-20, -19, 40, 36, 9);
      ctx.fill();
      ctx.stroke();

      // Tower specific body & rotating turret
      if (this.type === 'archer') {
        // Emerald watchtower turret + dual-limb ballista
        ctx.fillStyle = '#064e3b';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(0, -1);
        ctx.rotate(this.angle);
        const pull = this.recoil * 4.5;
        // Crossbow stock
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-7, -2.5, 20, 5);
        // Bow limbs
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(4, 0, 12.5, -Math.PI * 0.44, Math.PI * 0.44);
        ctx.stroke();
        // String + glowing arrow
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(6, -11.5);
        ctx.lineTo(1 - pull, 0);
        ctx.lineTo(6, 11.5);
        ctx.stroke();
        ctx.strokeStyle = this.hasFrostbite ? '#7dd3fc' : '#6ee7b7';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(1 - pull, 0);
        ctx.lineTo(18 - pull, 0);
        ctx.stroke();
        ctx.restore();
      } else if (this.type === 'cannon') {
        // Heavy crimson/iron bastion with brass trim
        ctx.fillStyle = '#7f1d1d';
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 15.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(0, -1);
        ctx.rotate(this.angle);
        const kick = this.recoil * 5.5;
        // Side armor plates
        ctx.fillStyle = '#475569';
        ctx.fillRect(-10, -9, 14, 18);
        // Heavy barrel
        const barGrad = ctx.createLinearGradient(0, -7, 0, 7);
        barGrad.addColorStop(0, '#64748b');
        barGrad.addColorStop(0.5, '#1e293b');
        barGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = barGrad;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-4 - kick, -6.5, 25, 13, 3);
        ctx.fill();
        ctx.stroke();
        // Brass muzzle ring + recoil flash
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(16 - kick, -7.5, 4.5, 15);
        if (this.recoil > 0.65) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(23 - kick, 0, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (this.type === 'ice') {
        // Glacial base + orbiting crystal shards
        ctx.fillStyle = '#0c4a6e';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 14.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (let i = 0; i < 3; i++) {
          const oa = this.pulsePhase * 0.7 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.arc(Math.cos(oa) * 14, -1 + Math.sin(oa) * 14, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rotating faceted crystal core
        ctx.save();
        ctx.translate(0, -2);
        ctx.rotate(this.pulsePhase * 0.45);
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#f0f9ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(10.5, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-10.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (this.type === 'energy') {
        // Tesla coil base + spinning rings + plasma orb
        ctx.fillStyle = '#3b0764';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(0, -2);
        ctx.rotate(this.pulsePhase);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        const glowR = 8.5 + Math.sin(this.pulsePhase * 1.6) * 1.6;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, -2, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2, -4, glowR * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Level stars at bottom of pedestal
      for (let i = 0; i < this.level; i++) {
        const sx = (i - (this.level - 1) / 2) * 10;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(sx, 14, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Synergy badge dot at top-right
      if (this.activeSynergyTags.length > 0) {
        ctx.fillStyle = '#9333ea';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(16, -15, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  class Projectile {
    constructor(tower, target) {
      this.tower = tower;
      this.type = tower.type;
      this.target = target;
      this.x = tower.x;
      this.y = tower.y;
      this.tx = target.x;
      this.ty = target.y;
      this.speed = tower.def.projectileSpeed;
      this.damage = tower.getDamage();
      this.splash = tower.getSplashRadius();
      this.slowFactor = tower.getSlowFactor();
      this.slowDuration = tower.def.slowDuration || 0;
      this.hasShatter = tower.hasShatter;
      this.hasFrostbite = tower.hasFrostbite;
      this.angle = Math.atan2(this.ty - this.y, this.tx - this.x);
      this.done = false;
    }

    update(dt, enemies, particles, floatingTexts) {
      if (this.target && !this.target.dead && !this.target.reachedBase) {
        this.tx = this.target.x;
        this.ty = this.target.y;
      }
      const dx = this.tx - this.x;
      const dy = this.ty - this.y;
      const dist = Math.hypot(dx, dy);
      this.angle = Math.atan2(dy, dx);

      const step = this.speed * dt;
      if (dist <= step + 6) {
        this.hit(enemies, particles, floatingTexts);
        this.done = true;
      } else {
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      }
    }

    hit(enemies, particles, floatingTexts) {
      if (this.type === 'cannon') {
        // AoE Splash Explosion
        particles.push({
          x: this.tx,
          y: this.ty,
          vx: 0,
          vy: 0,
          radius: this.splash,
          life: 0.28,
          maxLife: 0.28,
          color: '#fb923c',
          ring: true
        });
        for (let i = 0; i < 8; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 40 + Math.random() * 90;
          particles.push({
            x: this.tx,
            y: this.ty,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            radius: 3 + Math.random() * 3,
            life: 0.35,
            maxLife: 0.35,
            color: i % 2 === 0 ? '#f97316' : '#fde047',
            ring: false
          });
        }

        for (const e of enemies) {
          if (e.dead || e.reachedBase) continue;
          const d = Math.hypot(e.x - this.tx, e.y - this.ty);
          if (d <= this.splash) {
            const falloff = d < this.splash * 0.45 ? 1 : 0.72;
            let dmg = Math.round(this.damage * falloff);
            let isCrit = false;
            if (this.hasShatter && e.slowTimer > 0) {
              dmg = Math.round(dmg * 1.35);
              isCrit = true;
            }
            e.takeDamage(dmg, 'cannon', this.tower);
            if (isCrit) {
              floatingTexts.push({
                x: e.x,
                y: e.y - 18,
                text: `SHATTER -${dmg}`,
                color: '#fb923c',
                life: 0.65
              });
            }
          }
        }
      } else if (this.type === 'ice') {
        // Frost bolt + micro AoE chill
        particles.push({
          x: this.tx,
          y: this.ty,
          vx: 0,
          vy: 0,
          radius: 30,
          life: 0.24,
          maxLife: 0.24,
          color: '#7dd3fc',
          ring: true
        });
        for (const e of enemies) {
          if (e.dead || e.reachedBase) continue;
          const d = Math.hypot(e.x - this.tx, e.y - this.ty);
          if (d <= 34) {
            e.applySlow(this.slowFactor, this.slowDuration);
            if (d <= 20 || e === this.target) {
              e.takeDamage(this.damage, 'ice', this.tower);
            }
          }
        }
      } else {
        // Archer single target
        if (this.target && !this.target.dead && !this.target.reachedBase) {
          let dmg = this.damage;
          if (this.hasFrostbite && this.target.slowTimer > 0) {
            dmg = Math.round(dmg * 1.22);
            this.target.applySlow(0.22, 1.0);
          }
          this.target.takeDamage(dmg, 'archer', this.tower);
        }
        for (let i = 0; i < 4; i++) {
          const ang = Math.random() * Math.PI * 2;
          particles.push({
            x: this.tx,
            y: this.ty,
            vx: Math.cos(ang) * 45,
            vy: Math.sin(ang) * 45,
            radius: 2.2,
            life: 0.2,
            maxLife: 0.2,
            color: '#6ee7b7',
            ring: false
          });
        }
      }
    }

    draw(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle);

      if (this.type === 'archer') {
        ctx.strokeStyle = this.hasFrostbite ? '#7dd3fc' : '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(8, 0);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(4, -3);
        ctx.lineTo(4, 3);
        ctx.closePath();
        ctx.fill();
      } else if (this.type === 'cannon') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (this.type === 'ice') {
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(8, 0);
        ctx.lineTo(0, -4);
        ctx.lineTo(-7, 0);
        ctx.lineTo(0, 4);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  /**
   * Draw animated synergy beams between connected towers.
   */
  function drawSynergyLinks(ctx, links, timeSec) {
    for (const link of links) {
      const { a, b, meta } = link;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = meta.glow;
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -timeSec * 28;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Traveling spark
      const t = (timeSec * 0.9 + (a.id * 0.17)) % 1;
      const sx = a.x + (b.x - a.x) * t;
      const sy = a.y + (b.y - a.y) * t;
      ctx.setLineDash([]);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  global.GameTowers = {
    TOWER_DEFS,
    SYNERGY_META,
    SYNERGY_RANGE_TILES,
    Tower,
    Projectile,
    computeSynergies,
    previewSynergiesAt,
    drawSynergyLinks
  };
})(window);
