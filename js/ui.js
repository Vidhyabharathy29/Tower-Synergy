/* ==========================================================================
   TOWER SYNERGY - UI, Persistence & Menus (js/ui.js)
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'tower_synergy_save_v1';

  const DEFAULT_SAVE = {
    unlockedLevel: 1,
    completedLevels: {},
    bestScores: {},
    bestStars: {},
    settings: {
      soundEnabled: true,
      showSynergyBeams: true,
      showTutorial: true,
      defaultFast: false
    }
  };

  class UIManager {
    constructor() {
      this.saveData = this.loadSave();
      this.game = null;
      this.resetArmed = false;
      this.toastTimer = null;

      this.els = {
        screens: {
          menu: document.getElementById('screen-menu'),
          levels: document.getElementById('screen-levels'),
          game: document.getElementById('screen-game')
        },
        menuClearedCount: document.getElementById('menu-cleared-count'),
        menuTotalScore: document.getElementById('menu-total-score'),
        menuSoundIcon: document.getElementById('menu-sound-icon'),
        menuSoundLabel: document.getElementById('menu-sound-label'),
        levelsGrid: document.getElementById('levels-grid'),

        // HUD
        hudLevelName: document.getElementById('hud-level-name'),
        hudWaveText: document.getElementById('hud-wave-text'),
        hudWaveProgress: document.getElementById('hud-wave-progress'),
        hudCoins: document.getElementById('hud-coins'),
        hudHp: document.getElementById('hud-hp'),
        hudHpBar: document.getElementById('hud-hp-bar'),
        hudScore: document.getElementById('hud-score'),
        hudSynergyCount: document.getElementById('hud-synergy-count'),
        btnPowerMeteor: document.getElementById('btn-power-meteor'),
        btnPowerFrost: document.getElementById('btn-power-frost'),
        btnPowerOverdrive: document.getElementById('btn-power-overdrive'),
        cdMeteor: document.getElementById('cd-meteor'),
        cdFrost: document.getElementById('cd-frost'),
        cdOverdrive: document.getElementById('cd-overdrive'),
        powerStatusHint: document.getElementById('power-status-hint'),
        btnNextWave: document.getElementById('btn-next-wave'),
        btnNextWaveLabel: document.getElementById('btn-next-wave-label'),
        btnSpeed: document.getElementById('btn-speed'),
        btnPause: document.getElementById('btn-pause'),
        btnHudSound: document.getElementById('btn-hud-sound'),
        btnLevelsSound: document.getElementById('btn-levels-sound'),
        btnPauseSound: document.getElementById('btn-pause-sound'),

        // Dock & Inspector
        towerButtonsGrid: document.getElementById('tower-buttons-grid'),
        btnCancelBuild: document.getElementById('btn-cancel-build'),
        inspectorEmpty: document.getElementById('inspector-empty'),
        inspectorActive: document.getElementById('inspector-active'),
        inspName: document.getElementById('insp-name'),
        inspLevel: document.getElementById('insp-level'),
        inspDmg: document.getElementById('insp-dmg'),
        inspSpd: document.getElementById('insp-spd'),
        inspRng: document.getElementById('insp-rng'),
        inspKills: document.getElementById('insp-kills'),
        inspSynergies: document.getElementById('insp-synergies'),
        inspUpgradeCost: document.getElementById('insp-upgrade-cost'),
        inspSellVal: document.getElementById('insp-sell-val'),
        btnUpgradeTower: document.getElementById('btn-upgrade-tower'),
        btnSellTower: document.getElementById('btn-sell-tower'),
        btnTargetMode: document.getElementById('btn-target-mode'),

        // Banners / Tooltips
        tutorialBanner: document.getElementById('tutorial-banner'),
        tutorialText: document.getElementById('tutorial-text'),
        waveToast: document.getElementById('wave-toast'),
        tooltip: document.getElementById('canvas-tooltip'),

        // Settings Inputs
        setSound: document.getElementById('set-sound'),
        setSynergyBeams: document.getElementById('set-synergy-beams'),
        setTutorial: document.getElementById('set-tutorial'),
        setFastDefault: document.getElementById('set-fast-default'),
        btnResetProgress: document.getElementById('btn-reset-progress'),
        resetConfirmMsg: document.getElementById('reset-confirm-msg'),

        // Overlays
        overlayPause: document.getElementById('overlay-pause'),
        overlayVictory: document.getElementById('overlay-victory'),
        overlayGameover: document.getElementById('overlay-gameover'),
        victoryTitle: document.getElementById('victory-title'),
        victoryStars: document.getElementById('victory-stars'),
        victorySubtitle: document.getElementById('victory-subtitle'),
        vicScore: document.getElementById('vic-score'),
        vicBest: document.getElementById('vic-best'),
        vicHp: document.getElementById('vic-hp'),
        vicKills: document.getElementById('vic-kills'),
        btnNextLevel: document.getElementById('btn-next-level'),
        gameoverTitle: document.getElementById('gameover-title'),
        goWave: document.getElementById('go-wave'),
        goScore: document.getElementById('go-score'),
        goKills: document.getElementById('go-kills'),
        goBest: document.getElementById('go-best')
      };
    }

    attachGame(gameInstance) {
      this.game = gameInstance;
      this.buildTowerButtons();
      this.bindEvents();
      this.syncSettingsUI();
      this.refreshSoundButtons();
      this.refreshMenuSummary();
      this.renderLevelSelect();
    }

    loadSave() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return JSON.parse(JSON.stringify(DEFAULT_SAVE));
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Math.min(4, Number(parsed.unlockedLevel) || 1)),
          completedLevels: parsed.completedLevels || {},
          bestScores: parsed.bestScores || {},
          bestStars: parsed.bestStars || {},
          settings: Object.assign({}, DEFAULT_SAVE.settings, parsed.settings || {})
        };
      } catch (e) {
        return JSON.parse(JSON.stringify(DEFAULT_SAVE));
      }
    }

    persistSave() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saveData));
      } catch (e) {
        // Ignore storage quota errors safely
      }
    }

    recordLevelWin(levelId, score, stars) {
      this.saveData.completedLevels[levelId] = true;
      if (levelId < 4 && this.saveData.unlockedLevel < levelId + 1) {
        this.saveData.unlockedLevel = levelId + 1;
      }
      const prevScore = this.saveData.bestScores[levelId] || 0;
      if (score > prevScore) {
        this.saveData.bestScores[levelId] = score;
      }
      const prevStars = this.saveData.bestStars[levelId] || 0;
      if (stars > prevStars) {
        this.saveData.bestStars[levelId] = stars;
      }
      this.persistSave();
      this.refreshMenuSummary();
      this.renderLevelSelect();
    }

    recordBestScore(levelId, score) {
      const prevScore = this.saveData.bestScores[levelId] || 0;
      if (score > prevScore) {
        this.saveData.bestScores[levelId] = score;
        this.persistSave();
        this.refreshMenuSummary();
        this.renderLevelSelect();
      }
    }

    showScreen(name) {
      Object.entries(this.els.screens).forEach(([key, el]) => {
        el.classList.toggle('active', key === name);
      });
      if (name === 'menu') this.refreshMenuSummary();
      if (name === 'levels') this.renderLevelSelect();
    }

    openModal(id) {
      const el = document.getElementById(id);
      if (el) el.classList.remove('hidden');
    }

    closeModal(id) {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    }

    closeAllOverlays() {
      ['overlay-pause', 'overlay-victory', 'overlay-gameover', 'modal-howto', 'modal-settings'].forEach((id) => {
        this.closeModal(id);
      });
    }

    refreshMenuSummary() {
      const cleared = Object.keys(this.saveData.completedLevels).filter((k) => this.saveData.completedLevels[k]).length;
      const totalScore = Object.values(this.saveData.bestScores).reduce((sum, v) => sum + (Number(v) || 0), 0);
      this.els.menuClearedCount.textContent = `${cleared} / 4`;
      this.els.menuTotalScore.textContent = totalScore.toLocaleString();
    }

    refreshSoundButtons() {
      const on = this.saveData.settings.soundEnabled;
      global.GameAudio.setEnabled(on);
      this.els.menuSoundIcon.textContent = on ? '🔊' : '🔇';
      this.els.menuSoundLabel.textContent = on ? 'Sound: ON' : 'Sound: OFF';
      this.els.btnHudSound.textContent = on ? '🔊' : '🔇';
      this.els.btnLevelsSound.textContent = on ? '🔊' : '🔇';
      this.els.btnPauseSound.textContent = on ? '🔊 Sound: ON' : '🔇 Sound: OFF';
      this.els.setSound.checked = on;
    }

    toggleSound() {
      this.saveData.settings.soundEnabled = !this.saveData.settings.soundEnabled;
      this.persistSave();
      this.refreshSoundButtons();
      if (this.saveData.settings.soundEnabled) {
        global.GameAudio.playClick();
      }
    }

    syncSettingsUI() {
      const s = this.saveData.settings;
      this.els.setSound.checked = s.soundEnabled;
      this.els.setSynergyBeams.checked = s.showSynergyBeams;
      this.els.setTutorial.checked = s.showTutorial;
      this.els.setFastDefault.checked = s.defaultFast;
    }

    renderLevelSelect() {
      const grid = this.els.levelsGrid;
      grid.innerHTML = '';

      for (const lvl of global.GameLevels.LEVELS) {
        const unlocked = lvl.id <= this.saveData.unlockedLevel;
        const completed = Boolean(this.saveData.completedLevels[lvl.id]);
        const bestScore = this.saveData.bestScores[lvl.id] || 0;
        const stars = this.saveData.bestStars[lvl.id] || 0;

        const card = document.createElement('div');
        card.className = `level-card${unlocked ? '' : ' locked'}`;

        const starStr = stars > 0
          ? '★'.repeat(stars) + '☆'.repeat(3 - stars)
          : '☆☆☆';

        card.innerHTML = `
          <div>
            <div class="level-banner ${lvl.themeClass}">
              <span class="level-num-badge">Level ${lvl.id} • ${lvl.difficulty}</span>
              <span class="level-emoji">${lvl.emoji}</span>
            </div>
            <h3 class="level-card-title" style="margin-top:10px;">${lvl.name}</h3>
            <p class="level-card-desc" style="margin-top:4px;">${lvl.subtitle}</p>
          </div>
          <div>
            <div class="level-meta-row">
              <span>Waves: <strong>${lvl.waves.length}</strong></span>
              <span>Best: <strong>${bestScore}</strong></span>
              <span class="level-stars" aria-label="${stars} stars">${starStr}</span>
            </div>
            <button
              class="btn ${unlocked ? (completed ? 'btn-secondary' : 'btn-primary') : 'btn-glass'}"
              style="width:100%; margin-top:10px;"
              type="button"
              ${unlocked ? '' : 'disabled'}
              data-level-id="${lvl.id}"
            >
              ${unlocked ? (completed ? '↻ Replay Level' : '▶ Play Level') : '🔒 Locked'}
            </button>
          </div>
        `;

        const playBtn = card.querySelector('button[data-level-id]');
        if (playBtn && unlocked) {
          playBtn.addEventListener('click', () => {
            global.GameAudio.playClick();
            this.startLevel(lvl.id);
          });
        }

        grid.appendChild(card);
      }
    }

    buildTowerButtons() {
      const grid = this.els.towerButtonsGrid;
      grid.innerHTML = '';

      Object.values(global.GameTowers.TOWER_DEFS).forEach((def) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tower-btn';
        btn.dataset.towerType = def.id;
        btn.title = `${def.name} (${def.cost} coins) [${def.key}] — ${def.description}`;
        btn.innerHTML = `
          <span class="tower-btn-key">[${def.key}]</span>
          <span class="tower-btn-icon">${def.icon}</span>
          <span class="tower-btn-name">${def.shortName}</span>
          <span class="tower-btn-cost">🪙 ${def.cost}</span>
        `;
        btn.addEventListener('click', () => {
          global.GameAudio.playClick();
          if (this.game) this.game.selectBuildType(def.id);
        });
        grid.appendChild(btn);
      });
    }

    updateBuildSelectionUI(selectedBuildType, coins) {
      const btns = this.els.towerButtonsGrid.querySelectorAll('.tower-btn');
      btns.forEach((btn) => {
        const type = btn.dataset.towerType;
        const cost = global.GameTowers.TOWER_DEFS[type].cost;
        btn.classList.toggle('selected', selectedBuildType === type);
        btn.classList.toggle('unaffordable', coins < cost);
      });
      this.els.btnCancelBuild.classList.toggle('hidden', !selectedBuildType);
    }

    updateHUD(state) {
      this.els.hudLevelName.textContent = `${state.level.id}. ${state.level.name}`;
      this.els.hudWaveText.textContent = `Wave ${state.waveNumber} / ${state.totalWaves}`;
      const pct = state.totalWaves > 0 ? Math.min(100, (state.waveNumber / state.totalWaves) * 100) : 0;
      this.els.hudWaveProgress.style.width = `${pct}%`;

      this.els.hudCoins.textContent = state.coins;
      this.els.hudHp.textContent = `${Math.max(0, state.hp)}/${state.maxHp}`;
      if (this.els.hudHpBar) {
        const hpPct = Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100));
        this.els.hudHpBar.style.width = `${hpPct}%`;
      }
      this.els.hudScore.textContent = state.score;
      this.els.hudSynergyCount.textContent = state.synergyCount;
      this.els.btnSpeed.textContent = `${state.speed}x`;
      this.els.btnPause.textContent = state.paused ? '▶' : '⏸';

      if (state.powers) {
        this._updatePowerButtons(state.powers, state.targetingPower);
      }

      if (state.allWavesSpawned) {
        this.els.btnNextWaveLabel.textContent = 'Final Wave!';
        this.els.btnNextWave.disabled = true;
      } else if (!state.waveInProgress) {
        const bonus = state.waveNumber > 0 ? ' (+15🪙)' : '';
        this.els.btnNextWaveLabel.textContent = `Start Wave ${state.waveNumber + 1}${bonus}`;
        this.els.btnNextWave.disabled = false;
      } else {
        this.els.btnNextWaveLabel.textContent = `Wave Active (${state.enemiesAlive})`;
        this.els.btnNextWave.disabled = true;
      }

      this.updateBuildSelectionUI(state.selectedBuildType, state.coins);
      this.updateInspector(state.selectedTower, state.coins);
    }

    _updatePowerButtons(powers, targetingPower) {
      const updateOne = (btn, cdEl, cdVal, isTarget, isBuff) => {
        if (!btn || !cdEl) return;
        btn.disabled = cdVal > 0;
        btn.classList.toggle('targeting', Boolean(isTarget));
        btn.classList.toggle('active-buff', Boolean(isBuff));
        cdEl.textContent = isBuff ? 'ACTIVE!' : isTarget ? 'AIM MAP' : cdVal > 0 ? `${Math.ceil(cdVal)}s` : 'READY';
      };
      updateOne(this.els.btnPowerMeteor, this.els.cdMeteor, powers.meteorCd, targetingPower === 'meteor', false);
      updateOne(this.els.btnPowerFrost, this.els.cdFrost, powers.frostCd, false, false);
      updateOne(this.els.btnPowerOverdrive, this.els.cdOverdrive, powers.overdriveCd, false, powers.overdriveActive > 0);
      if (this.els.powerStatusHint) {
        this.els.powerStatusHint.textContent = targetingPower === 'meteor'
          ? 'Tap battlefield to strike!'
          : powers.overdriveActive > 0
            ? `Overdrive ${powers.overdriveActive.toFixed(1)}s`
            : 'Tap to cast';
      }
    }

    updateInspector(tower, coins) {
      if (!tower) {
        this.els.inspectorEmpty.classList.remove('hidden');
        this.els.inspectorActive.classList.add('hidden');
        return;
      }

      this.els.inspectorEmpty.classList.add('hidden');
      this.els.inspectorActive.classList.remove('hidden');

      this.els.inspName.textContent = `${tower.def.icon} ${tower.def.name}`;
      this.els.inspLevel.textContent = `Lv. ${tower.level}`;
      this.els.inspDmg.textContent = tower.getDamage();
      this.els.inspSpd.textContent = `${tower.getFireRate()}/s`;
      this.els.inspRng.textContent = tower.getRangeTiles();
      this.els.inspKills.textContent = tower.kills;

      const modeNames = { first: 'First', strongest: 'Strongest', closest: 'Closest' };
      this.els.btnTargetMode.textContent = `Target: ${modeNames[tower.targetMode]}`;

      const synBox = this.els.inspSynergies;
      synBox.innerHTML = '';
      if (tower.activeSynergyTags.length === 0) {
        synBox.innerHTML = '<span style="font-size:0.72rem;color:var(--text-dim);">No active synergy. Place complementary towers nearby!</span>';
      } else {
        tower.activeSynergyTags.forEach((tag) => {
          const span = document.createElement('span');
          span.className = 'active-syn-badge';
          span.textContent = tag;
          synBox.appendChild(span);
        });
      }

      const upgCost = tower.getUpgradeCost();
      if (upgCost === null) {
        this.els.inspUpgradeCost.textContent = 'MAX';
        this.els.btnUpgradeTower.disabled = true;
      } else {
        this.els.inspUpgradeCost.textContent = `${upgCost}🪙`;
        this.els.btnUpgradeTower.disabled = coins < upgCost;
      }

      this.els.inspSellVal.textContent = `+${tower.getSellValue()}🪙`;
    }

    showWaveToast(text) {
      const el = this.els.waveToast;
      el.textContent = text;
      el.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        el.classList.add('hidden');
      }, 2100);
    }

    setTutorialHint(text) {
      if (!this.saveData.settings.showTutorial || !text) {
        this.els.tutorialBanner.classList.add('hidden');
        return;
      }
      this.els.tutorialText.textContent = text;
      this.els.tutorialBanner.classList.remove('hidden');
    }

    showTooltip(html, clientX, clientY, arenaRect) {
      const tt = this.els.tooltip;
      tt.innerHTML = html;
      tt.classList.remove('hidden');
      const relX = clientX - arenaRect.left + 14;
      const relY = clientY - arenaRect.top + 14;
      const maxX = Math.max(8, arenaRect.width - tt.offsetWidth - 10);
      const maxY = Math.max(8, arenaRect.height - tt.offsetHeight - 10);
      tt.style.left = `${Math.min(relX, maxX)}px`;
      tt.style.top = `${Math.min(relY, maxY)}px`;
    }

    hideTooltip() {
      this.els.tooltip.classList.add('hidden');
    }

    showVictoryScreen(stats) {
      const { level, score, hp, maxHp, kills, synergyCount } = stats;
      const hpRatio = hp / maxHp;
      const stars = hpRatio >= 0.85 ? 3 : hpRatio >= 0.45 ? 2 : 1;

      this.recordLevelWin(level.id, score, stars);
      const best = this.saveData.bestScores[level.id] || score;

      this.els.victoryTitle.textContent = level.id === 4
        ? 'Campaign Complete! Dark Citadel Saved!'
        : `${level.name} Secured`;
      this.els.victoryStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      this.els.victorySubtitle.textContent = level.id === 4
        ? 'You defeated the Abyssal Dreadlord and conquered all 4 realms!'
        : `Victory with ${synergyCount} active synergy links!`;

      this.els.vicScore.textContent = score.toLocaleString();
      this.els.vicBest.textContent = best.toLocaleString();
      this.els.vicHp.textContent = `${hp}/${maxHp}`;
      this.els.vicKills.textContent = kills;

      this.els.btnNextLevel.classList.toggle('hidden', level.id >= 4);
      this.openModal('overlay-victory');
    }

    showGameOverScreen(stats) {
      const { level, waveNumber, totalWaves, score, kills } = stats;
      this.recordBestScore(level.id, score);
      const best = this.saveData.bestScores[level.id] || score;

      this.els.gameoverTitle.textContent = `Defeat at ${level.name}`;
      this.els.goWave.textContent = `${waveNumber} / ${totalWaves}`;
      this.els.goScore.textContent = score.toLocaleString();
      this.els.goKills.textContent = kills;
      this.els.goBest.textContent = best.toLocaleString();

      this.openModal('overlay-gameover');
    }

    startLevel(levelId) {
      this.closeAllOverlays();
      this.showScreen('game');
      if (this.game) {
        this.game.loadLevel(levelId);
      }
    }

    bindEvents() {
      // Main Menu
      document.getElementById('btn-start-game').addEventListener('click', () => {
        global.GameAudio.playClick();
        const targetLvl = this.saveData.unlockedLevel || 1;
        this.startLevel(targetLvl);
      });

      document.getElementById('btn-level-select').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.showScreen('levels');
      });

      document.getElementById('btn-how-to-play').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.openModal('modal-howto');
      });

      document.getElementById('btn-settings').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.resetArmed = false;
        this.els.resetConfirmMsg.classList.add('hidden');
        this.openModal('modal-settings');
      });

      document.getElementById('btn-menu-sound').addEventListener('click', () => this.toggleSound());
      document.getElementById('btn-levels-sound').addEventListener('click', () => this.toggleSound());
      document.getElementById('btn-hud-sound').addEventListener('click', () => this.toggleSound());
      document.getElementById('btn-pause-sound').addEventListener('click', () => this.toggleSound());

      // Level Select Back
      document.getElementById('btn-levels-back').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.showScreen('menu');
      });

      // Modal Close Buttons
      document.querySelectorAll('.modal-close').forEach((btn) => {
        btn.addEventListener('click', () => {
          global.GameAudio.playClick();
          this.closeModal(btn.dataset.close);
        });
      });

      // Settings Toggles
      this.els.setSound.addEventListener('change', (e) => {
        this.saveData.settings.soundEnabled = e.target.checked;
        this.persistSave();
        this.refreshSoundButtons();
      });

      this.els.setSynergyBeams.addEventListener('change', (e) => {
        this.saveData.settings.showSynergyBeams = e.target.checked;
        this.persistSave();
      });

      this.els.setTutorial.addEventListener('change', (e) => {
        this.saveData.settings.showTutorial = e.target.checked;
        this.persistSave();
        if (!e.target.checked) this.setTutorialHint(null);
      });

      this.els.setFastDefault.addEventListener('change', (e) => {
        this.saveData.settings.defaultFast = e.target.checked;
        this.persistSave();
      });

      this.els.btnResetProgress.addEventListener('click', () => {
        if (!this.resetArmed) {
          this.resetArmed = true;
          this.els.resetConfirmMsg.classList.remove('hidden');
          return;
        }
        this.saveData = JSON.parse(JSON.stringify(DEFAULT_SAVE));
        this.persistSave();
        this.syncSettingsUI();
        this.refreshSoundButtons();
        this.refreshMenuSummary();
        this.renderLevelSelect();
        this.resetArmed = false;
        this.els.resetConfirmMsg.classList.add('hidden');
        this.closeModal('modal-settings');
      });

      // HUD Controls
      this.els.btnNextWave.addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game) this.game.startNextWave();
      });

      this.els.btnSpeed.addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game) this.game.toggleSpeed();
      });

      this.els.btnPause.addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game) this.game.togglePause();
      });

      document.getElementById('btn-hud-restart').addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game) this.game.restartLevel();
      });

      document.getElementById('btn-hud-menu').addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game && !this.game.ended) this.game.setPaused(true);
        else this.showScreen('levels');
      });

      // Dock & Inspector Controls
      this.els.btnCancelBuild.addEventListener('click', () => {
        if (this.game) this.game.selectBuildType(null);
      });

      document.getElementById('btn-close-inspector').addEventListener('click', () => {
        if (this.game) this.game.selectTower(null);
      });

      this.els.btnUpgradeTower.addEventListener('click', () => {
        if (this.game) this.game.upgradeSelectedTower();
      });

      this.els.btnSellTower.addEventListener('click', () => {
        if (this.game) this.game.sellSelectedTower();
      });

      this.els.btnTargetMode.addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game) this.game.cycleSelectedTargetMode();
      });

      document.getElementById('btn-dismiss-tutorial').addEventListener('click', () => {
        this.els.tutorialBanner.classList.add('hidden');
      });

      // Commander Power Buttons
      if (this.els.btnPowerMeteor) {
        this.els.btnPowerMeteor.addEventListener('click', () => {
          global.GameAudio.playClick();
          if (this.game) this.game.activatePower('meteor');
        });
      }
      if (this.els.btnPowerFrost) {
        this.els.btnPowerFrost.addEventListener('click', () => {
          if (this.game) this.game.activatePower('frost');
        });
      }
      if (this.els.btnPowerOverdrive) {
        this.els.btnPowerOverdrive.addEventListener('click', () => {
          if (this.game) this.game.activatePower('overdrive');
        });
      }

      // Pause Overlay
      document.getElementById('btn-resume').addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game) this.game.setPaused(false);
      });

      document.getElementById('btn-pause-restart').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-pause');
        if (this.game) this.game.restartLevel();
      });

      document.getElementById('btn-pause-levels').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-pause');
        if (this.game) this.game.stopGame();
        this.showScreen('levels');
      });

      document.getElementById('btn-pause-menu').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-pause');
        if (this.game) this.game.stopGame();
        this.showScreen('menu');
      });

      // Victory Overlay
      this.els.btnNextLevel.addEventListener('click', () => {
        global.GameAudio.playClick();
        if (this.game && this.game.level.id < 4) {
          this.startLevel(this.game.level.id + 1);
        }
      });

      document.getElementById('btn-victory-replay').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-victory');
        if (this.game) this.game.restartLevel();
      });

      document.getElementById('btn-victory-levels').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-victory');
        if (this.game) this.game.stopGame();
        this.showScreen('levels');
      });

      document.getElementById('btn-victory-menu').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-victory');
        if (this.game) this.game.stopGame();
        this.showScreen('menu');
      });

      // Game Over Overlay
      document.getElementById('btn-retry-level').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-gameover');
        if (this.game) this.game.restartLevel();
      });

      document.getElementById('btn-gameover-levels').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-gameover');
        if (this.game) this.game.stopGame();
        this.showScreen('levels');
      });

      document.getElementById('btn-gameover-menu').addEventListener('click', () => {
        global.GameAudio.playClick();
        this.closeModal('overlay-gameover');
        if (this.game) this.game.stopGame();
        this.showScreen('menu');
      });
    }
  }

  global.GameUI = new UIManager();
})(window);
