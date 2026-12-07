/* ==========================================================================
   TOWER SYNERGY - Core Engine, Canvas Renderer & Loop (js/game.js)
   ========================================================================== */

(function (global) {
  'use strict';

  // Safe fallback for older mobile WebViews lacking CanvasRenderingContext2D.roundRect
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const radius = Math.min(Number(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2);
      this.moveTo(x + radius, y);
      this.arcTo(x + w, y, x + w, y + h, radius);
      this.arcTo(x + w, y + h, x, y + h, radius);
      this.arcTo(x, y + h, x, y, radius);
      this.arcTo(x, y, x + w, y, radius);
      this.closePath();
      return this;
    };
  }

  const { GRID_COLS, GRID_ROWS, TILE_SIZE, THEMES, LEVELS, computePathCells, toPixelPath } = global.GameLevels;
  const { TOWER_DEFS, Tower, computeSynergies, previewSynergiesAt, drawSynergyLinks } = global.GameTowers;
  const { Enemy } = global.GameEnemies;

  const LOGICAL_W = GRID_COLS * TILE_SIZE; // 896
  const LOGICAL_H = GRID_ROWS * TILE_SIZE; // 576

  /**
   * Animated live mini-battlefield behind the Main Menu.
   */
  class MenuBackdrop {
    constructor(canvas) {
      this.canvas = canvas;
      if (!canvas) return;
      this.ctx = canvas.getContext('2d');
      this.nodes = [];
      this.sparks = [];
      this.time = 0;
      this.initNodes();
      this.resize();
      window.addEventListener('resize', () => this.resize());
      requestAnimationFrame((ts) => this.loop(ts));
    }

    initNodes() {
      const colors = ['#34d399', '#facc15', '#38bdf8', '#fb7185', '#c084fc'];
      for (let i = 0; i < 14; i++) {
        this.nodes.push({
          x: Math.random(),
          y: Math.random(),
          vx: (Math.random() - 0.5) * 0.04,
          vy: (Math.random() - 0.5) * 0.04,
          r: 4 + Math.random() * 4,
          color: colors[i % colors.length]
        });
      }
      for (let i = 0; i < 36; i++) {
        this.sparks.push({
          x: Math.random(),
          y: Math.random(),
          speed: 0.02 + Math.random() * 0.05,
          size: 1.5 + Math.random() * 2
        });
      }
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = window.innerWidth;
      this.h = window.innerHeight;
      this.canvas.width = Math.round(this.w * dpr);
      this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    loop(ts) {
      const menuEl = document.getElementById('screen-menu');
      if (menuEl && menuEl.classList.contains('active') && this.canvas) {
        this.time = ts * 0.001;
        this.draw();
      }
      requestAnimationFrame((t) => this.loop(t));
    }

    draw() {
      const { ctx, w, h, time } = this;
      ctx.clearRect(0, 0, w, h);

      // Move nodes gently
      for (const n of this.nodes) {
        n.x += n.vx * 0.016;
        n.y += n.vy * 0.016;
        if (n.x < 0.05 || n.x > 0.95) n.vx *= -1;
        if (n.y < 0.05 || n.y > 0.95) n.vy *= -1;
      }

      // Draw animated synergy network lines between nearby nodes
      for (let i = 0; i < this.nodes.length; i++) {
        for (let j = i + 1; j < this.nodes.length; j++) {
          const a = this.nodes[i];
          const b = this.nodes[j];
          const dx = (a.x - b.x) * w;
          const dy = (a.y - b.y) * h;
          const dist = Math.hypot(dx, dy);
          if (dist < 240) {
            const alpha = (1 - dist / 240) * 0.45;
            ctx.save();
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.lineWidth = 1.6;
            ctx.setLineDash([6, 6]);
            ctx.lineDashOffset = -time * 24;
            ctx.beginPath();
            ctx.moveTo(a.x * w, a.y * h);
            ctx.lineTo(b.x * w, b.y * h);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Draw glowing nodes
      for (const n of this.nodes) {
        const px = n.x * w;
        const py = n.y * h;
        ctx.fillStyle = n.color;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(px, py, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.2;
        ctx.beginPath();
        ctx.arc(px, py, n.r * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating embers/sparks
      ctx.fillStyle = 'rgba(251, 191, 36, 0.5)';
      for (const s of this.sparks) {
        s.y -= s.speed * 0.016;
        if (s.y < -0.05) {
          s.y = 1.05;
          s.x = Math.random();
        }
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  class TowerSynergyGame {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ui = ui;
      this.arena = document.getElementById('arena-container');

      this.dpr = 1;
      this.displayW = LOGICAL_W;
      this.displayH = LOGICAL_H;

      this.rafId = null;
      this.lastTime = 0;
      this.elapsedSec = 0;
      this.running = false;
      this.paused = false;
      this.ended = false;

      // Level State
      this.level = null;
      this.theme = null;
      this.pathCells = new Set();
      this.obstacleCells = new Set();
      this.pixelPaths = [];
      this.terrainDetails = [];
      this.ambientParticles = [];

      // Economy & Battle State
      this.coins = 0;
      this.hp = 20;
      this.maxHp = 20;
      this.score = 0;
      this.kills = 0;
      this.speed = 1;

      // Commander Powers
      this.powers = {
        meteorCd: 0,
        frostCd: 0,
        overdriveCd: 0,
        overdriveActive: 0
      };
      this.targetingPower = null; // 'meteor' | null

      // Screen Shake
      this.shakeTime = 0;
      this.shakeAmp = 0;

      // Entities
      this.towers = [];
      this.synergyLinks = [];
      this.enemies = [];
      this.projectiles = [];
      this.lightningArcs = [];
      this.particles = [];
      this.floatingTexts = [];

      // Wave Management
      this.waveNumber = 0;
      this.waveInProgress = false;
      this.spawnQueue = [];
      this.waveElapsed = 0;
      this.allWavesSpawned = false;

      // Interaction State
      this.selectedBuildType = null;
      this.selectedTower = null;
      this.hoverCell = null;
      this.hoverLogical = null;
      this.tutorialStep = 0;

      this._setupResize();
      this._bindCanvasInput();
      this._bindKeyboard();
    }

    _setupResize() {
      const resize = () => {
        if (!this.arena) return;
        const rect = this.arena.getBoundingClientRect();
        const availW = Math.max(240, rect.width - 12);
        const availH = Math.max(160, rect.height - 12);
        const aspect = LOGICAL_W / LOGICAL_H;

        let w = availW;
        let h = w / aspect;
        if (h > availH) {
          h = availH;
          w = h * aspect;
        }

        this.displayW = Math.floor(w);
        this.displayH = Math.floor(h);
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);

        this.canvas.style.width = `${this.displayW}px`;
        this.canvas.style.height = `${this.displayH}px`;
        this.canvas.width = Math.round(LOGICAL_W * this.dpr);
        this.canvas.height = Math.round(LOGICAL_H * this.dpr);
      };

      window.addEventListener('resize', resize);
      window.addEventListener('orientationchange', () => setTimeout(resize, 120));
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(resize).observe(this.arena);
      }
      this._resizeFn = resize;
      resize();
    }

    _clientToGrid(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const lx = ((clientX - rect.left) / rect.width) * LOGICAL_W;
      const ly = ((clientY - rect.top) / rect.height) * LOGICAL_H;
      const col = Math.floor(lx / TILE_SIZE);
      const row = Math.floor(ly / TILE_SIZE);
      if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
      return { col, row, lx, ly };
    }

    _bindCanvasInput() {
      this.canvas.addEventListener('pointermove', (e) => {
        if (!this.running || this.paused || this.ended) return;
        if (e.pointerType === 'touch') return;
        const cell = this._clientToGrid(e.clientX, e.clientY);
        this.hoverCell = cell;
        this.hoverLogical = cell ? { x: cell.lx, y: cell.ly } : null;
        this._updateHoverTooltip(cell, e.clientX, e.clientY);
      });

      this.canvas.addEventListener('pointerleave', () => {
        this.hoverCell = null;
        this.hoverLogical = null;
        this.ui.hideTooltip();
      });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.running || this.paused || this.ended) return;
        global.GameAudio.init();
        const cell = this._clientToGrid(e.clientX, e.clientY);
        if (!cell) return;
        this.hoverCell = cell;
        this.hoverLogical = { x: cell.lx, y: cell.ly };

        if (this.targetingPower === 'meteor') {
          this._castMeteorAt(cell.lx, cell.ly);
          return;
        }

        this._handleCellActivate(cell.col, cell.row);
      });
    }

    _bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        if (!this.running) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

        const key = e.key.toLowerCase();
        if (key === '1') this.selectBuildType('archer');
        else if (key === '2') this.selectBuildType('cannon');
        else if (key === '3') this.selectBuildType('ice');
        else if (key === '4') this.selectBuildType('energy');
        else if (key === 'q') this.activatePower('meteor');
        else if (key === 'e') this.activatePower('frost');
        else if (key === 't') this.activatePower('overdrive');
        else if (key === 'w') {
          if (!this.paused && !this.ended) this.startNextWave();
        } else if (key === ' ' || key === 'p') {
          e.preventDefault();
          if (!this.ended) this.togglePause();
        } else if (key === 'f') {
          if (!this.ended) this.toggleSpeed();
        } else if (key === 'u') {
          if (!this.paused && !this.ended && this.selectedTower) this.upgradeSelectedTower();
        } else if (key === 's' || key === 'delete' || key === 'backspace') {
          if (!this.paused && !this.ended && this.selectedTower) this.sellSelectedTower();
        } else if (key === 'r') {
          this.restartLevel();
        } else if (key === 'escape') {
          if (this.paused) {
            this.setPaused(false);
          } else if (this.targetingPower) {
            this.targetingPower = null;
            this._syncHUD();
          } else if (this.selectedBuildType) {
            this.selectBuildType(null);
          } else if (this.selectedTower) {
            this.selectTower(null);
          }
        }
      });
    }

    _updateHoverTooltip(cell, clientX, clientY) {
      if (!cell) {
        this.ui.hideTooltip();
        return;
      }
      const arenaRect = this.arena.getBoundingClientRect();

      if (this.targetingPower === 'meteor') {
        this.ui.showTooltip(
          `<strong style="color:#fb7185;">☄️ Meteor Strike Ready</strong><br>Click to unleash 190 AoE fire damage!`,
          clientX,
          clientY,
          arenaRect
        );
        return;
      }

      // Check hovered enemy
      const hoveredEnemy = this.enemies.find((e) => Math.hypot(e.x - cell.lx, e.y - cell.ly) <= e.radius + 8);
      if (hoveredEnemy && !this.selectedBuildType) {
        const armorTxt = hoveredEnemy.armor > 0 ? ` • Armor: ${Math.round(hoveredEnemy.armor * 100)}%` : '';
        this.ui.showTooltip(
          `<strong>${hoveredEnemy.def.name}</strong><br>HP: ${hoveredEnemy.hp}/${hoveredEnemy.maxHp}${armorTxt}`,
          clientX,
          clientY,
          arenaRect
        );
        return;
      }

      const existing = this.getTowerAt(cell.col, cell.row);
      if (existing) {
        const synHtml = existing.activeSynergyTags.length
          ? `<div style="color:#fde047;margin-top:3px;">${existing.activeSynergyTags.join('<br>')}</div>`
          : '<div style="color:#94a3b8;margin-top:3px;">No synergy links yet</div>';
        this.ui.showTooltip(
          `<strong>${existing.def.icon} ${existing.def.name} (Lv.${existing.level})</strong><br>
           DMG: ${existing.getDamage()} • SPD: ${existing.getFireRate()}/s • RNG: ${existing.getRangeTiles()}
           ${synHtml}`,
          clientX,
          clientY,
          arenaRect
        );
        return;
      }

      if (this.selectedBuildType && this.canBuildAt(cell.col, cell.row)) {
        const previews = previewSynergiesAt(cell.col, cell.row, this.selectedBuildType, this.towers);
        if (previews.length > 0) {
          const names = [...new Set(previews.map((p) => p.meta.label))].join(', ');
          this.ui.showTooltip(
            `<strong style="color:#fde047;">🔗 Synergy Preview!</strong><br>${names}`,
            clientX,
            clientY,
            arenaRect
          );
          return;
        }
      }

      this.ui.hideTooltip();
    }

    _generateTerrainDetails() {
      this.terrainDetails = [];
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          const seed = (c * 31 + r * 17 + this.level.id * 13) % 11;
          if (seed < 4 && !this.pathCells.has(`${c},${r}`)) {
            this.terrainDetails.push({
              x: c * TILE_SIZE + 14 + (seed * 9),
              y: r * TILE_SIZE + 16 + ((seed * 7) % 30),
              size: 3 + (seed % 3),
              variant: seed
            });
          }
        }
      }

      this.ambientParticles = [];
      for (let i = 0; i < 24; i++) {
        this.ambientParticles.push({
          x: Math.random() * LOGICAL_W,
          y: Math.random() * LOGICAL_H,
          vx: (Math.random() - 0.5) * 18,
          vy: this.level.themeKey === 'dark' ? -18 - Math.random() * 18 : 10 + Math.random() * 16,
          size: 1.8 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    triggerShake(amp, duration) {
      this.shakeAmp = Math.max(this.shakeAmp, amp);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    loadLevel(levelId) {
      const lvl = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
      this.level = lvl;
      this.theme = THEMES[lvl.themeKey];
      this.pathCells = computePathCells(lvl.paths);
      this.obstacleCells = new Set(lvl.obstacles.map(([c, r]) => `${c},${r}`));
      this.pixelPaths = lvl.paths.map((p) => toPixelPath(p));
      this._generateTerrainDetails();

      this.coins = lvl.startCoins;
      this.hp = lvl.baseHp;
      this.maxHp = lvl.baseHp;
      this.score = 0;
      this.kills = 0;
      this.speed = this.ui.saveData.settings.defaultFast ? 2 : 1;

      this.powers = { meteorCd: 0, frostCd: 0, overdriveCd: 0, overdriveActive: 0 };
      this.targetingPower = null;
      this.shakeTime = 0;
      this.shakeAmp = 0;

      this.towers = [];
      this.synergyLinks = [];
      this.enemies = [];
      this.projectiles = [];
      this.lightningArcs = [];
      this.particles = [];
      this.floatingTexts = [];

      this.waveNumber = 0;
      this.waveInProgress = false;
      this.spawnQueue = [];
      this.waveElapsed = 0;
      this.allWavesSpawned = false;

      this.selectedBuildType = null;
      this.selectedTower = null;
      this.hoverCell = null;
      this.hoverLogical = null;
      this.paused = false;
      this.ended = false;
      this.running = true;

      this._resizeFn();
      this.ui.hideTooltip();

      if (lvl.id === 1) {
        this.tutorialStep = 1;
        this.ui.setTutorialHint('Step 1: Select Archer Tower (60🪙) below and tap/click any open tile near the path!');
      } else {
        this.tutorialStep = 0;
        this.ui.setTutorialHint(null);
      }

      this.ui.showWaveToast(`${lvl.emoji} ${lvl.name}`);
      this._syncHUD();

      if (!this.rafId) {
        this.lastTime = performance.now();
        this.rafId = requestAnimationFrame((ts) => this._loop(ts));
      }
    }

    restartLevel() {
      if (!this.level) return;
      this.ui.closeAllOverlays();
      this.loadLevel(this.level.id);
    }

    stopGame() {
      this.running = false;
      this.paused = false;
      this.ui.hideTooltip();
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    setPaused(val) {
      if (this.ended) return;
      this.paused = Boolean(val);
      if (this.paused) {
        this.ui.openModal('overlay-pause');
      } else {
        this.ui.closeModal('overlay-pause');
        this.lastTime = performance.now();
      }
      this._syncHUD();
    }

    togglePause() {
      this.setPaused(!this.paused);
    }

    toggleSpeed() {
      this.speed = this.speed === 1 ? 2 : 1;
      this._syncHUD();
    }

    selectBuildType(type) {
      this.targetingPower = null;
      if (this.selectedBuildType === type || !type) {
        this.selectedBuildType = null;
      } else {
        this.selectedBuildType = type;
        this.selectedTower = null;
      }
      this._syncHUD();
    }

    selectTower(tower) {
      this.targetingPower = null;
      this.selectedTower = tower;
      if (tower) this.selectedBuildType = null;
      this._syncHUD();
    }

    activatePower(powerName) {
      if (!this.running || this.paused || this.ended) return;

      if (powerName === 'meteor') {
        if (this.powers.meteorCd > 0) return;
        if (this.targetingPower === 'meteor') {
          this.targetingPower = null;
        } else {
          this.targetingPower = 'meteor';
          this.selectedBuildType = null;
        }
        this._syncHUD();
        return;
      }

      if (powerName === 'frost') {
        if (this.powers.frostCd > 0) return;
        this.powers.frostCd = 20;
        global.GameAudio.playFrostNova();
        this.triggerShake(4, 0.25);

        // Full-map frost ring & chill
        this.particles.push({
          x: LOGICAL_W / 2,
          y: LOGICAL_H / 2,
          vx: 0,
          vy: 0,
          radius: 500,
          life: 0.55,
          maxLife: 0.55,
          color: '#7dd3fc',
          ring: true
        });
        for (const e of this.enemies) {
          if (e.dead || e.reachedBase) continue;
          e.applySlow(0.65, 3.8);
          e.takeDamage(35, 'ice', null);
          this.floatingTexts.push({
            x: e.x,
            y: e.y - 18,
            text: 'FROZEN!',
            color: '#7dd3fc',
            life: 0.75
          });
        }
        this.ui.showWaveToast('❄️ FROST NOVA!');
        this._syncHUD();
        return;
      }

      if (powerName === 'overdrive') {
        if (this.powers.overdriveCd > 0) return;
        this.powers.overdriveCd = 22;
        this.powers.overdriveActive = 6.5;
        global.GameAudio.playOverdrive();
        this.ui.showWaveToast('⚡ SYNERGY OVERDRIVE!');
        for (const t of this.towers) {
          this.particles.push({
            x: t.x,
            y: t.y,
            vx: 0,
            vy: 0,
            radius: 36,
            life: 0.4,
            maxLife: 0.4,
            color: '#facc15',
            ring: true
          });
        }
        this._syncHUD();
      }
    }

    _castMeteorAt(lx, ly) {
      this.targetingPower = null;
      this.powers.meteorCd = 18;
      global.GameAudio.playMeteor();
      this.triggerShake(8, 0.35);

      const radius = 115;
      this.particles.push({
        x: lx,
        y: ly,
        vx: 0,
        vy: 0,
        radius,
        life: 0.45,
        maxLife: 0.45,
        color: '#f97316',
        ring: true
      });

      for (let i = 0; i < 18; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 50 + Math.random() * 140;
        this.particles.push({
          x: lx,
          y: ly,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          radius: 3.5 + Math.random() * 3.5,
          life: 0.48,
          maxLife: 0.48,
          color: i % 2 === 0 ? '#ef4444' : '#fde047',
          ring: false
        });
      }

      let hitCount = 0;
      for (const e of this.enemies) {
        if (e.dead || e.reachedBase) continue;
        if (Math.hypot(e.x - lx, e.y - ly) <= radius) {
          e.takeDamage(190, 'cannon', null);
          hitCount++;
        }
      }

      this.floatingTexts.push({
        x: lx,
        y: ly - 24,
        text: hitCount > 0 ? `☄️ METEOR (${hitCount} HIT!)` : '☄️ METEOR!',
        color: '#fb923c',
        life: 1.0
      });

      this._syncHUD();
    }

    getTowerAt(col, row) {
      return this.towers.find((t) => t.col === col && t.row === row) || null;
    }

    canBuildAt(col, row) {
      const key = `${col},${row}`;
      if (this.pathCells.has(key)) return false;
      if (this.obstacleCells.has(key)) return false;
      const [bc, br] = this.level.basePos;
      if (col === bc && row === br) return false;
      if (this.getTowerAt(col, row)) return false;
      return true;
    }

    _handleCellActivate(col, row) {
      const existing = this.getTowerAt(col, row);
      if (existing) {
        global.GameAudio.playClick();
        this.selectTower(existing);
        return;
      }

      if (!this.selectedBuildType) {
        this.selectTower(null);
        return;
      }

      if (!this.canBuildAt(col, row)) {
        this.floatingTexts.push({
          x: col * TILE_SIZE + TILE_SIZE / 2,
          y: row * TILE_SIZE + TILE_SIZE / 2,
          text: 'Blocked!',
          color: '#fb7185',
          life: 0.7
        });
        return;
      }

      const def = TOWER_DEFS[this.selectedBuildType];
      if (this.coins < def.cost) {
        this.floatingTexts.push({
          x: col * TILE_SIZE + TILE_SIZE / 2,
          y: row * TILE_SIZE + TILE_SIZE / 2,
          text: `Need ${def.cost}🪙`,
          color: '#fbbf24',
          life: 0.8
        });
        return;
      }

      // Place Tower with pop ring
      this.coins -= def.cost;
      const tower = new Tower(col, row, this.selectedBuildType, TILE_SIZE);
      this.towers.push(tower);
      this.particles.push({
        x: tower.x,
        y: tower.y,
        vx: 0,
        vy: 0,
        radius: 34,
        life: 0.28,
        maxLife: 0.28,
        color: def.accent,
        ring: true
      });

      const prevLinks = this.synergyLinks.length;
      this.synergyLinks = computeSynergies(this.towers);
      const formedNewSynergy = this.synergyLinks.length > prevLinks;

      if (formedNewSynergy) {
        global.GameAudio.playSynergy();
        this.floatingTexts.push({
          x: tower.x,
          y: tower.y - 24,
          text: '🔗 SYNERGY ACTIVE!',
          color: '#fde047',
          life: 1.25
        });
      } else {
        global.GameAudio.playPlace();
      }

      // Tutorial advancement on Level 1
      if (this.tutorialStep === 1) {
        this.tutorialStep = 2;
        this.ui.setTutorialHint("Step 2: Great! Press 'Start Wave 1' (or [W]) — and try Meteor [Q] or Frost [E]!");
      } else if (this.tutorialStep === 3 && formedNewSynergy) {
        this.tutorialStep = 4;
        this.ui.setTutorialHint('Awesome Synergy! Tap/click any tower anytime to Upgrade or change Target Priority.');
      }

      if (this.coins < def.cost) {
        this.selectedBuildType = null;
        this.selectedTower = tower;
      }

      this._syncHUD();
    }

    upgradeSelectedTower() {
      if (!this.selectedTower) return;
      const cost = this.selectedTower.getUpgradeCost();
      if (cost === null || this.coins < cost) return;

      this.coins -= cost;
      this.selectedTower.upgrade();
      this.synergyLinks = computeSynergies(this.towers);
      global.GameAudio.playUpgrade();

      this.particles.push({
        x: this.selectedTower.x,
        y: this.selectedTower.y,
        vx: 0,
        vy: 0,
        radius: 38,
        life: 0.34,
        maxLife: 0.34,
        color: '#38bdf8',
        ring: true
      });

      this.floatingTexts.push({
        x: this.selectedTower.x,
        y: this.selectedTower.y - 24,
        text: `LV.${this.selectedTower.level}!`,
        color: '#38bdf8',
        life: 0.9
      });

      if (this.tutorialStep === 4) {
        this.tutorialStep = 5;
        this.ui.setTutorialHint(null);
      }

      this._syncHUD();
    }

    sellSelectedTower() {
      if (!this.selectedTower) return;
      const refund = this.selectedTower.getSellValue();
      const idx = this.towers.indexOf(this.selectedTower);
      if (idx !== -1) {
        this.towers.splice(idx, 1);
      }
      this.coins += refund;
      global.GameAudio.playSell();
      this.floatingTexts.push({
        x: this.selectedTower.x,
        y: this.selectedTower.y - 18,
        text: `+${refund}🪙`,
        color: '#fbbf24',
        life: 0.85
      });
      this.selectedTower = null;
      this.synergyLinks = computeSynergies(this.towers);
      this._syncHUD();
    }

    cycleSelectedTargetMode() {
      if (!this.selectedTower) return;
      this.selectedTower.cycleTargetMode();
      this._syncHUD();
    }

    startNextWave() {
      if (this.ended || this.waveInProgress || this.allWavesSpawned) return;

      if (this.waveNumber > 0) {
        this.coins += 15;
      }

      const waveIdx = this.waveNumber;
      const waveDef = this.level.waves[waveIdx];
      if (!waveDef) return;

      this.waveNumber += 1;
      this.waveInProgress = true;
      this.waveElapsed = 0;
      this.spawnQueue = [];

      for (const group of waveDef.groups) {
        let t = group.delay || 0;
        for (let i = 0; i < group.count; i++) {
          this.spawnQueue.push({
            time: t,
            type: group.type,
            pathIndex: group.pathIndex || 0
          });
          t += group.interval;
        }
      }
      this.spawnQueue.sort((a, b) => a.time - b.time);

      global.GameAudio.playWaveStart();
      if (waveDef.isBossWave) {
        this.ui.showWaveToast('⚠️ BOSS WAVE: ABYSSAL DREADLORD!');
        this.triggerShake(6, 0.35);
      } else {
        this.ui.showWaveToast(`Wave ${this.waveNumber} / ${this.level.waves.length}`);
      }

      if (this.tutorialStep === 2) {
        this.tutorialStep = 3;
        this.ui.setTutorialHint('Tip: Place an Ice, Cannon, or Energy tower within 2 tiles of another tower for Synergy!');
      }

      if (this.waveNumber >= this.level.waves.length) {
        this.allWavesSpawned = true;
      }

      this._syncHUD();
    }

    _spawnEnemy(type, pathIndex) {
      const path = this.pixelPaths[pathIndex % this.pixelPaths.length];
      const enemy = new Enemy(type, path, this.level.id, this.waveNumber - 1, {
        onKilled: (e) => {
          this.coins += e.reward;
          this.score += e.scoreValue;
          this.kills += 1;
          global.GameAudio.playKill();
          this.floatingTexts.push({
            x: e.x,
            y: e.y - 12,
            text: `+${e.reward}🪙`,
            color: '#fde047',
            life: 0.75
          });
          for (let i = 0; i < 7; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 40 + Math.random() * 75;
            this.particles.push({
              x: e.x,
              y: e.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              radius: 2.8,
              life: 0.34,
              maxLife: 0.34,
              color: e.def.accent,
              ring: false
            });
          }
        },
        onReachedBase: (e) => {
          this.hp = Math.max(0, this.hp - e.baseDamage);
          global.GameAudio.playBaseHit();
          this.triggerShake(6, 0.25);
          this.floatingTexts.push({
            x: e.x,
            y: e.y - 14,
            text: `-${e.baseDamage}❤️`,
            color: '#fb7185',
            life: 0.9
          });
          if (this.hp <= 0 && !this.ended) {
            this._triggerGameOver();
          }
        },
        onBossPulse: (boss) => {
          this.triggerShake(5, 0.28);
          this.particles.push({
            x: boss.x,
            y: boss.y,
            vx: 0,
            vy: 0,
            radius: 120,
            life: 0.45,
            maxLife: 0.45,
            color: '#c084fc',
            ring: true
          });
          this.floatingTexts.push({
            x: boss.x,
            y: boss.y - 32,
            text: 'ABYSSAL SURGE!',
            color: '#f43f5e',
            life: 1.0
          });
        }
      });
      this.enemies.push(enemy);
    }

    _triggerVictory() {
      this.ended = true;
      this.running = false;
      this.score += this.hp * 25 + Math.round(this.coins * 0.5);
      global.GameAudio.playVictory();
      this._syncHUD();
      this.ui.showVictoryScreen({
        level: this.level,
        score: this.score,
        hp: this.hp,
        maxHp: this.maxHp,
        kills: this.kills,
        synergyCount: this.synergyLinks.length
      });
    }

    _triggerGameOver() {
      this.ended = true;
      this.running = false;
      global.GameAudio.playGameOver();
      this._syncHUD();
      this.ui.showGameOverScreen({
        level: this.level,
        waveNumber: this.waveNumber,
        totalWaves: this.level.waves.length,
        score: this.score,
        kills: this.kills
      });
    }

    _syncHUD() {
      if (!this.level) return;
      this.ui.updateHUD({
        level: this.level,
        waveNumber: this.waveNumber,
        totalWaves: this.level.waves.length,
        waveInProgress: this.waveInProgress,
        allWavesSpawned: this.allWavesSpawned,
        enemiesAlive: this.enemies.length,
        coins: this.coins,
        hp: this.hp,
        maxHp: this.maxHp,
        score: this.score,
        synergyCount: this.synergyLinks.length,
        speed: this.speed,
        paused: this.paused,
        selectedBuildType: this.selectedBuildType,
        selectedTower: this.selectedTower,
        powers: this.powers,
        targetingPower: this.targetingPower
      });
    }

    _loop(timestamp) {
      if (!this.running) {
        this.rafId = null;
        return;
      }
      const rawDt = Math.min(0.05, Math.max(0, (timestamp - this.lastTime) / 1000));
      this.lastTime = timestamp;

      if (!this.paused && !this.ended) {
        const dt = rawDt * this.speed;
        this.elapsedSec += dt;
        this._update(dt, rawDt);
      }

      this._render();
      this.rafId = requestAnimationFrame((ts) => this._loop(ts));
    }

    _update(dt, rawDt) {
      let hudDirty = false;

      // Power Cooldowns & Overdrive
      const prevCdSum = Math.ceil(this.powers.meteorCd) + Math.ceil(this.powers.frostCd) + Math.ceil(this.powers.overdriveCd);
      if (this.powers.meteorCd > 0) this.powers.meteorCd = Math.max(0, this.powers.meteorCd - dt);
      if (this.powers.frostCd > 0) this.powers.frostCd = Math.max(0, this.powers.frostCd - dt);
      if (this.powers.overdriveCd > 0) this.powers.overdriveCd = Math.max(0, this.powers.overdriveCd - dt);
      if (this.powers.overdriveActive > 0) {
        this.powers.overdriveActive = Math.max(0, this.powers.overdriveActive - dt);
        hudDirty = true;
      }
      const newCdSum = Math.ceil(this.powers.meteorCd) + Math.ceil(this.powers.frostCd) + Math.ceil(this.powers.overdriveCd);
      if (newCdSum !== prevCdSum) hudDirty = true;

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - rawDt);
        if (this.shakeTime === 0) this.shakeAmp = 0;
      }

      // Ambient weather motion
      for (const ap of this.ambientParticles) {
        ap.phase += rawDt * 2;
        ap.x += (ap.vx + Math.sin(ap.phase) * 8) * rawDt;
        ap.y += ap.vy * rawDt;
        if (ap.y < -10) ap.y = LOGICAL_H + 10;
        if (ap.y > LOGICAL_H + 10) ap.y = -10;
        if (ap.x < -10) ap.x = LOGICAL_W + 10;
        if (ap.x > LOGICAL_W + 10) ap.x = -10;
      }

      // Spawn queue
      if (this.waveInProgress) {
        this.waveElapsed += dt;
        while (this.spawnQueue.length > 0 && this.spawnQueue[0].time <= this.waveElapsed) {
          const next = this.spawnQueue.shift();
          this._spawnEnemy(next.type, next.pathIndex);
          hudDirty = true;
        }
      }

      // Update Towers
      const overdriveMult = this.powers.overdriveActive > 0 ? 1.65 : 1;
      for (const t of this.towers) {
        t.update(dt, this.enemies, this.projectiles, this.lightningArcs, this.particles, overdriveMult);
      }

      // Update Projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.update(dt, this.enemies, this.particles, this.floatingTexts);
        if (p.done) this.projectiles.splice(i, 1);
      }

      // Update Enemies
      const prevCount = this.enemies.length;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        e.update(dt, this.enemies);
        if (e.dead || e.reachedBase) {
          this.enemies.splice(i, 1);
          hudDirty = true;
        }
      }
      if (this.enemies.length !== prevCount) hudDirty = true;

      // Update Lightning Arcs
      for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
        this.lightningArcs[i].life -= dt;
        if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
      }

      // Update Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (!pt.ring) {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
        }
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // Update Floating Texts
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y -= 24 * dt;
        if (ft.life <= 0) this.floatingTexts.splice(i, 1);
      }

      // Check Wave End / Victory
      if (this.waveInProgress && this.spawnQueue.length === 0 && this.enemies.length === 0 && !this.ended) {
        this.waveInProgress = false;
        const clearBonus = 20 + this.waveNumber * 5;
        this.coins += clearBonus;
        this.score += 100;
        hudDirty = true;

        if (this.waveNumber >= this.level.waves.length) {
          this._triggerVictory();
          return;
        } else {
          this.ui.showWaveToast(`Wave Cleared! +${clearBonus}🪙`);
        }
      }

      if (hudDirty) {
        this._syncHUD();
      }
    }

    _render() {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);

      // Subtle screen shake offset
      if (this.shakeTime > 0 && this.shakeAmp > 0) {
        const sx = (Math.random() - 0.5) * this.shakeAmp * 2;
        const sy = (Math.random() - 0.5) * this.shakeAmp * 2;
        ctx.translate(sx, sy);
      }

      this._drawTerrain(ctx);
      this._drawPaths(ctx);
      this._drawBase(ctx);
      this._drawBuildHighlights(ctx);

      if (this.ui.saveData.settings.showSynergyBeams) {
        drawSynergyLinks(ctx, this.synergyLinks, this.elapsedSec);
      }

      // Towers
      const overdriveOn = this.powers.overdriveActive > 0;
      for (const t of this.towers) {
        const isSelected = this.selectedTower === t;
        const isHovered = this.hoverCell && this.hoverCell.col === t.col && this.hoverCell.row === t.row;
        t.draw(ctx, isSelected, isHovered, overdriveOn);
      }

      // Enemies sorted by Y
      const sortedEnemies = this.enemies.slice().sort((a, b) => a.y - b.y);
      for (const e of sortedEnemies) {
        e.draw(ctx);
      }

      // Projectiles & Lightning
      for (const p of this.projectiles) p.draw(ctx);
      for (const arc of this.lightningArcs) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, arc.life / arc.maxLife);
        ctx.strokeStyle = arc.color;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        arc.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (const pt of this.particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (pt.ring) {
          const prog = 1 - alpha;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(4, pt.radius * (0.35 + prog * 0.65)), 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Ambient Weather Particles
      this._drawAmbientWeather(ctx);

      // Meteor Targeting Reticle
      if (this.targetingPower === 'meteor' && this.hoverLogical) {
        const { x, y } = this.hoverLogical;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, 115, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = '#fb923c';
        ctx.stroke();
        ctx.restore();
      }

      // Floating Texts
      for (const ft of this.floatingTexts) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.font = 'bold 13px Segoe UI, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 3.2;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // Boss Health Banner
      const boss = this.enemies.find((e) => e.type === 'boss');
      if (boss) {
        this._drawBossBanner(ctx, boss);
      }

      ctx.restore();
    }

    _drawTerrain(ctx) {
      const th = this.theme;
      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          const x = c * TILE_SIZE;
          const y = r * TILE_SIZE;
          ctx.fillStyle = (c + r) % 2 === 0 ? th.grassA : th.grassB;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);

          if (this.obstacleCells.has(`${c},${r}`)) {
            this._drawObstacle(ctx, x + TILE_SIZE / 2, y + TILE_SIZE / 2, th.propType);
          }
        }
      }

      // Subtle thematic ground accents (tufts/stones/cracks)
      ctx.save();
      ctx.fillStyle = th.grassAccent;
      for (const d of this.terrainDetails) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawAmbientWeather(ctx) {
      const tk = this.level.themeKey;
      ctx.save();
      for (const ap of this.ambientParticles) {
        if (tk === 'forest') {
          ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
        } else if (tk === 'desert') {
          ctx.fillStyle = 'rgba(253, 230, 138, 0.35)';
        } else if (tk === 'frozen') {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
        } else {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
        }
        ctx.beginPath();
        ctx.arc(ap.x, ap.y, ap.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawObstacle(ctx, cx, cy, propType) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (propType === 'tree') {
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(-4, 2, 8, 13);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(0, -4, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(-4, -9, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (propType === 'palm') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-3, -4, 6, 18);
        ctx.fillStyle = '#65a30d';
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 11, -6 + Math.sin(a) * 7, 11, 4, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (propType === 'crystal') {
        ctx.fillStyle = '#0284c7';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -19);
        ctx.lineTo(12, 4);
        ctx.lineTo(0, 15);
        ctx.lineTo(-12, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -19);
        ctx.lineTo(14, 10);
        ctx.lineTo(-14, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPaths(ctx) {
      const th = this.theme;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (const path of this.level.paths) {
        ctx.beginPath();
        path.forEach(([c, r], idx) => {
          const x = c * TILE_SIZE + TILE_SIZE / 2;
          const y = r * TILE_SIZE + TILE_SIZE / 2;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.strokeStyle = th.pathEdge;
        ctx.lineWidth = 46;
        ctx.stroke();

        ctx.strokeStyle = th.pathFill;
        ctx.lineWidth = 36;
        ctx.stroke();

        // Animated route chevrons / dashed center trail
        ctx.save();
        ctx.setLineDash([4, 24]);
        ctx.lineDashOffset = -this.elapsedSec * 22;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // Swirling Spawn Portals
      for (const path of this.level.paths) {
        const [sc, sr] = path[0];
        const sx = sc * TILE_SIZE + TILE_SIZE / 2;
        const sy = sr * TILE_SIZE + TILE_SIZE / 2;

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(this.elapsedSec * 1.8);
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
        ctx.beginPath();
        ctx.arc(sx, sy, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fecdd3';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('IN', sx, sy);
      }

      ctx.restore();
    }

    _drawBase(ctx) {
      const [bc, br] = this.level.basePos;
      const bx = bc * TILE_SIZE + TILE_SIZE / 2;
      const by = br * TILE_SIZE + TILE_SIZE / 2;
      const th = this.theme;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 3);

      ctx.save();
      ctx.translate(bx, by);

      // Shield aura
      ctx.fillStyle = th.bgGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 31 + pulse * 4, 0, Math.PI * 2);
      ctx.fill();

      // Citadel walls
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-24, -20, 48, 44, 10);
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = th.baseColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-22, -23, 44, 44, 10);
      ctx.fill();
      ctx.stroke();

      // Corner towers
      const corners = [[-19, -20], [19, -20], [-19, 17], [19, 17]];
      ctx.fillStyle = '#334155';
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Core crystal + HP readout
      ctx.fillStyle = th.baseColor;
      ctx.beginPath();
      ctx.arc(0, -1, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${this.hp}`, 0, 0);

      ctx.restore();
    }

    _drawBuildHighlights(ctx) {
      if (!this.selectedBuildType) return;

      for (let r = 0; r < GRID_ROWS; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (this.canBuildAt(c, r)) {
            ctx.fillStyle = 'rgba(52, 211, 153, 0.09)';
            ctx.fillRect(c * TILE_SIZE + 3, r * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
          }
        }
      }

      if (this.hoverCell) {
        const { col, row } = this.hoverCell;
        const valid = this.canBuildAt(col, row);
        const def = TOWER_DEFS[this.selectedBuildType];
        const cx = col * TILE_SIZE + TILE_SIZE / 2;
        const cy = row * TILE_SIZE + TILE_SIZE / 2;

        ctx.save();
        ctx.fillStyle = valid ? 'rgba(52, 211, 153, 0.28)' : 'rgba(239, 68, 68, 0.32)';
        ctx.strokeStyle = valid ? '#34d399' : '#ef4444';
        ctx.lineWidth = 2;
        ctx.fillRect(col * TILE_SIZE + 2, row * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        ctx.strokeRect(col * TILE_SIZE + 2, row * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);

        if (valid) {
          ctx.beginPath();
          ctx.arc(cx, cy, def.range * TILE_SIZE, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.1)';
          ctx.fill();
          ctx.setLineDash([6, 5]);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
          ctx.stroke();

          const previews = previewSynergiesAt(col, row, this.selectedBuildType, this.towers);
          for (const pv of previews) {
            ctx.beginPath();
            ctx.setLineDash([5, 5]);
            ctx.moveTo(cx, cy);
            ctx.lineTo(pv.target.x, pv.target.y);
            ctx.strokeStyle = pv.meta.color;
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    _drawBossBanner(ctx, boss) {
      const w = 340;
      const h = 28;
      const x = (LOGICAL_W - w) / 2;
      const y = 12;
      const pct = Math.max(0, boss.hp / boss.maxHp);

      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 16, (w - 8) * pct, 8, 4);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`👹 ABYSSAL DREADLORD  ${boss.hp} / ${boss.maxHp}`, LOGICAL_W / 2, y + 12);
      ctx.restore();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    new MenuBackdrop(document.getElementById('menu-bg-canvas'));
    const canvas = document.getElementById('game-canvas');
    const game = new TowerSynergyGame(canvas, global.GameUI);
    global.GameUI.attachGame(game);
    global.TowerSynergyApp = game;
  });
})(window);
