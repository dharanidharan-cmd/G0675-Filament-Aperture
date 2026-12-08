(() => {
  'use strict';

  const CANVAS_W = 1200;
  const CANVAS_H = 720;
  const NUM_RAYS = 19;
  const MAX_BOUNCES = 4;
  const STORAGE_KEY = 'filament_aperture_progress_v1';

  // Optical Focus Zone Constants
  const FOCUS_MIN = 0.22;
  const FOCUS_MAX = 0.48;
  const FOCUS_OPTIMAL = 0.35;

  const sound = new window.SoundEngine();
  const LEVELS = window.FILAMENT_LEVELS;

  // ==================== DOM REFERENCES ====================
  const screens = {
    menu: document.getElementById('screen-menu'),
    levels: document.getElementById('screen-levels'),
    howto: document.getElementById('screen-howto'),
    game: document.getElementById('screen-game')
  };

  const bgCanvas = document.getElementById('bgCanvas');
  const bgCtx = bgCanvas.getContext('2d');

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Menu & Level Select UI
  const btnPlay = document.getElementById('btn-play');
  const btnLevelSelect = document.getElementById('btn-level-select');
  const btnHowToPlay = document.getElementById('btn-how-to-play');
  const btnLevelsBack = document.getElementById('btn-levels-back');
  const btnHowtoBack = document.getElementById('btn-howto-back');
  const btnStartL1 = document.getElementById('btn-start-level-1');
  const btnStartL2 = document.getElementById('btn-start-level-2');
  const cardL2 = document.getElementById('card-level-2');
  const badgeL2 = document.getElementById('badge-level-2');
  const bestL1 = document.getElementById('best-level-1');
  const bestL2 = document.getElementById('best-level-2');

  // HUD UI
  const hudLevelLabel = document.getElementById('hud-level-label');
  const hudTimer = document.getElementById('hud-timer');
  const barTimer = document.getElementById('bar-timer');
  const hudIntensity = document.getElementById('hud-intensity');
  const barIntensity = document.getElementById('bar-intensity');
  const hudAperture = document.getElementById('hud-aperture');
  const sliderAperture = document.getElementById('slider-aperture');
  const hudHeat = document.getElementById('hud-heat');
  const barHeat = document.getElementById('bar-heat');
  const hudTargets = document.getElementById('hud-targets');
  const hudTargetCount = document.getElementById('hud-target-count');
  const btnMute = document.getElementById('btn-mute');
  const btnHudRestart = document.getElementById('btn-hud-restart');
  const btnHudPause = document.getElementById('btn-hud-pause');

  // Tutorial UI
  const tutorialBox = document.getElementById('tutorial-box');
  const btnTutorialHide = document.getElementById('btn-tutorial-hide');
  const tutSteps = [
    document.getElementById('tut-step-1'),
    document.getElementById('tut-step-2'),
    document.getElementById('tut-step-3'),
    document.getElementById('tut-step-4')
  ];

  // Overlays
  const overlayPause = document.getElementById('overlay-pause');
  const overlayVictory = document.getElementById('overlay-victory');
  const overlayGameOver = document.getElementById('overlay-gameover');

  const btnResume = document.getElementById('btn-resume');
  const btnPauseRestart = document.getElementById('btn-pause-restart');
  const btnPauseLevels = document.getElementById('btn-pause-levels');
  const btnPauseMenu = document.getElementById('btn-pause-menu');

  const vicTargets = document.getElementById('vic-targets');
  const vicTime = document.getElementById('vic-time');
  const vicScore = document.getElementById('vic-score');
  const vicUnlockNote = document.getElementById('vic-unlock-note');
  const btnNextLevel = document.getElementById('btn-next-level');
  const btnVicReplay = document.getElementById('btn-vic-replay');
  const btnVicMenu = document.getElementById('btn-vic-menu');

  const goTitle = document.getElementById('go-title');
  const goReason = document.getElementById('go-reason');
  const goTargets = document.getElementById('go-targets');
  const goScore = document.getElementById('go-score');
  const btnRetry = document.getElementById('btn-retry');
  const btnGoMenu = document.getElementById('btn-go-menu');

  // ==================== PROGRESSION STORAGE ====================
  const progress = loadProgress();

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: Math.max(1, Number(parsed.unlockedLevel) || 1),
          bestScores: parsed.bestScores || {},
          bestTimes: parsed.bestTimes || {}
        };
      }
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
    return { unlockedLevel: 1, bestScores: {}, bestTimes: {} };
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {
      // Ignore storage errors
    }
  }

  // ==================== GAME STATE ====================
  let currentScreen = 'menu';
  let currentLevelIdx = 0;
  let playState = 'idle'; // 'idle' | 'playing' | 'paused' | 'victory' | 'gameover'

  let state = null;
  let particles = [];
  let floatingPopups = [];
  let beamSegments = [];
  let sparkPoints = [];
  let keys = {};
  let dragMode = null; // null | 'aim' | 'focus'
  let mouseCanvasPos = { x: 0, y: 0 };
  let isHoveringFocusRing = false;
  let lastFrameTime = performance.now();
  let screenFlash = { alpha: 0, color: '#ffd37a' };
  let tutorialDismissed = false;
  let tutFlags = { focused: false, aimedBumper: false, bounced: false, captured: false };

  // Ambient backdrop particles
  const bgMotes = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1 + Math.random() * 2.4,
    vy: -0.008 - Math.random() * 0.015,
    vx: (Math.random() - 0.5) * 0.006,
    phase: Math.random() * Math.PI * 2
  }));

  // ==================== SCREEN & MENU NAVIGATION ====================
  function showScreen(name) {
    currentScreen = name;
    Object.keys(screens).forEach((key) => {
      screens[key].classList.toggle('screen--active', key === name);
    });
    if (name === 'levels') {
      refreshLevelSelectUI();
    }
  }

  function refreshLevelSelectUI() {
    const l2Unlocked = progress.unlockedLevel >= 2;
    cardL2.classList.toggle('level-card--locked', !l2Unlocked);
    badgeL2.textContent = l2Unlocked ? 'UNLOCKED' : 'LOCKED';
    badgeL2.className = `lock-badge ${l2Unlocked ? 'lock-badge--unlocked' : 'lock-badge--locked'}`;
    btnStartL2.disabled = !l2Unlocked;
    btnStartL2.textContent = l2Unlocked ? 'ENTER CHAMBER 2' : 'LOCKED';

    if (progress.bestScores[1] !== undefined) {
      bestL1.textContent = `Best Score: ${progress.bestScores[1].toLocaleString()} • Best Time: ${progress.bestTimes[1].toFixed(1)}s`;
    } else {
      bestL1.textContent = 'Not yet cleared';
    }

    if (l2Unlocked) {
      if (progress.bestScores[2] !== undefined) {
        bestL2.textContent = `Best Score: ${progress.bestScores[2].toLocaleString()} • Best Time: ${progress.bestTimes[2].toFixed(1)}s`;
      } else {
        bestL2.textContent = 'Ready for calibration';
      }
    } else {
      bestL2.textContent = 'Complete Level 1 to unlock';
    }
  }

  function startLevel(levelIdx) {
    currentLevelIdx = levelIdx;
    const def = LEVELS[levelIdx];
    tutorialDismissed = false;
    tutFlags = { focused: false, aimedBumper: false, bounced: false, captured: false };

    state = {
      level: def,
      timeLeft: def.timeLimit,
      elapsed: 0,
      score: 0,
      aperture: {
        x: def.aperture.x,
        y: def.aperture.y,
        angle: def.aperture.initialAngle,
        opening: def.aperture.initialOpening,
        targetOpening: def.aperture.initialOpening,
        savedOpenValue: def.aperture.initialOpening
      },
      bumpers: def.bumpers.map((b) => ({ ...b, hitGlow: 0 })),
      baffles: def.baffles.map((b) => ({ ...b })),
      anodes: def.anodes.map((a) => ({
        ...a,
        temp: 0,
        hitFraction: 0
      })),
      targets: def.targets.map((t) => ({
        ...t,
        captured: false,
        captureProgress: 0,
        captureFlash: 0,
        directHits: 0,
        reflectedHits: 0,
        focusQuality: 0,
        effectiveIntensity: 0,
        statusText: ''
      })),
      lightFadeFactor: 1,
      beamPower: 1,
      focusQuality: 0,
      maxAnodeTemp: 0,
      capturedCount: 0
    };

    particles = [];
    floatingPopups = [];
    beamSegments = [];
    sparkPoints = [];
    screenFlash = { alpha: 0, color: '#ffd37a' };
    playState = 'playing';

    // Hide overlays & configure HUD
    overlayPause.hidden = true;
    overlayVictory.hidden = true;
    overlayGameOver.hidden = true;
    hudLevelLabel.textContent = `${def.code} — ${def.name}`;
    sliderAperture.value = Math.round(state.aperture.targetOpening * 100);
    tutorialBox.hidden = !def.hasTutorial;

    buildTargetPips();
    updateTutorialUI();
    syncHUD();
    showScreen('game');
  }

  function buildTargetPips() {
    hudTargets.innerHTML = '';
    state.targets.forEach((t) => {
      const pip = document.createElement('span');
      pip.className = 'target-pip' + (t.captured ? ' target-pip--done' : '');
      pip.title = t.label;
      hudTargets.appendChild(pip);
    });
  }

  function pauseGame() {
    if (playState !== 'playing') return;
    playState = 'paused';
    overlayPause.hidden = false;
    sound.playClick();
  }

  function resumeGame() {
    if (playState !== 'paused') return;
    playState = 'playing';
    overlayPause.hidden = true;
    lastFrameTime = performance.now();
    sound.playClick();
  }

  function triggerVictory() {
    playState = 'victory';
    sound.playVictory();

    const lvl = state.level;
    const totalTargets = state.targets.length;
    const timeBonus = Math.round(state.timeLeft * 25);
    const coolBonus = Math.round((1 - state.maxAnodeTemp) * 350);
    const finalScore = state.score + timeBonus + coolBonus;
    state.score = finalScore;

    let newlyUnlocked = false;
    if (lvl.id === 1 && progress.unlockedLevel < 2) {
      progress.unlockedLevel = 2;
      newlyUnlocked = true;
    }

    if (!progress.bestScores[lvl.id] || finalScore > progress.bestScores[lvl.id]) {
      progress.bestScores[lvl.id] = finalScore;
    }
    if (!progress.bestTimes[lvl.id] || state.elapsed < progress.bestTimes[lvl.id]) {
      progress.bestTimes[lvl.id] = state.elapsed;
    }
    saveProgress();

    vicTargets.textContent = `${state.capturedCount} / ${totalTargets}`;
    vicTime.textContent = `${state.elapsed.toFixed(1)}s`;
    vicScore.textContent = finalScore.toLocaleString();
    vicUnlockNote.hidden = !newlyUnlocked;

    const hasNext = currentLevelIdx + 1 < LEVELS.length;
    btnNextLevel.hidden = !hasNext;

    syncHUD();
    overlayVictory.hidden = false;
    screenFlash = { alpha: 0.45, color: '#ffd982' };
  }

  function triggerGameOver(reason) {
    playState = 'gameover';
    const isHeat = reason === 'overheat';
    sound.playGameOver(isHeat);

    goTitle.textContent = isHeat ? 'ANODE OVERHEATED' : 'LIGHT FADED';
    goReason.textContent = isHeat
      ? 'A glass anode exceeded critical thermal load. Redirect your beam or shut the iris with Space to cool anodes.'
      : 'The tungsten filament faded out before all silhouettes were sharply captured.';
    goTargets.textContent = `${state.capturedCount} / ${state.targets.length}`;
    goScore.textContent = state.score.toLocaleString();

    syncHUD();
    overlayGameOver.hidden = false;
    screenFlash = { alpha: 0.55, color: isHeat ? '#ff2c2c' : '#10182b' };
  }

  // ==================== APERTURE OPTICAL MODEL ====================
  function computeFocusQuality(opening) {
    if (opening <= 0.03) return 0;
    if (opening >= FOCUS_MIN && opening <= FOCUS_MAX) {
      // Smooth dome inside sweet spot: 0.78 at edges, 1.0 at FOCUS_OPTIMAL
      const dist = Math.abs(opening - FOCUS_OPTIMAL) / (FOCUS_MAX - FOCUS_OPTIMAL);
      return 1 - 0.24 * (dist * dist);
    }
    if (opening < FOCUS_MIN) {
      const t = Math.max(0, (opening - 0.03) / (FOCUS_MIN - 0.03));
      return 0.1 + 0.64 * (t * t);
    }
    // Wide (> FOCUS_MAX): gradually becomes blurred
    const t = Math.min(1, (opening - FOCUS_MAX) / (1 - FOCUS_MAX));
    return Math.max(0.18, 0.74 - 0.56 * Math.pow(t, 0.85));
  }

  function computeApertureTransmission(opening) {
    if (opening <= 0.02) return 0;
    if (opening >= 0.22) return 1;
    return Math.pow((opening - 0.02) / 0.2, 0.75);
  }

  function setTargetOpening(val, remember = true) {
    if (!state) return;
    const clamped = Math.max(0, Math.min(1, val));
    state.aperture.targetOpening = clamped;
    if (remember && clamped >= 0.12) {
      state.aperture.savedOpenValue = clamped;
    }
    sliderAperture.value = Math.round(clamped * 100);
  }

  function toggleShutter() {
    if (!state || playState !== 'playing') return;
    if (state.aperture.targetOpening > 0.08) {
      state.aperture.savedOpenValue = state.aperture.targetOpening;
      setTargetOpening(0, false);
      sound.playShutter(false);
    } else {
      const restore = state.aperture.savedOpenValue >= 0.12 ? state.aperture.savedOpenValue : 0.36;
      setTargetOpening(restore, true);
      sound.playShutter(true);
    }
  }

  // ==================== 2D RAYCASTING & REFLECTION ====================
  function raySegmentIntersect(rx, ry, dx, dy, x1, y1, x2, y2) {
    const sx = x2 - x1;
    const sy = y2 - y1;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-7) return null;

    const qpx = x1 - rx;
    const qpy = y1 - ry;
    const t = (qpx * sy - qpy * sx) / denom;
    const u = (qpx * dy - qpy * dx) / denom;

    if (t > 0.6 && u >= 0 && u <= 1) {
      return { t, u, x: rx + t * dx, y: ry + t * dy };
    }
    return null;
  }

  function rayCircleIntersect(rx, ry, dx, dy, cx, cy, r) {
    const fx = rx - cx;
    const fy = ry - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) * 0.5;
    const t2 = (-b + sqrtD) * 0.5;
    const t = t1 > 0.6 ? t1 : (t2 > 0.6 ? t2 : -1);
    if (t < 0) return null;
    return { t, x: rx + t * dx, y: ry + t * dy };
  }

  function traceLightBeams() {
    beamSegments = [];
    sparkPoints = [];

    const ap = state.aperture;
    state.bumpers.forEach((b) => { b.hitGlow = Math.max(0, b.hitGlow - 0.12); });
    state.anodes.forEach((a) => { a.hitFraction = 0; });
    state.targets.forEach((t) => {
      t.directHits = 0;
      t.reflectedHits = 0;
    });

    if (ap.opening <= 0.02 || state.beamPower <= 0.01) {
      return;
    }

    const halfSpread = 0.008 + Math.pow(ap.opening, 1.5) * 0.145;
    const emitHalfWidth = ap.opening * 10;
    const perpX = -Math.sin(ap.angle);
    const perpY = Math.cos(ap.angle);
    const startOffset = 22;

    const chamberBounds = [
      { x1: 0, y1: 0, x2: CANVAS_W, y2: 0 },
      { x1: CANVAS_W, y1: 0, x2: CANVAS_W, y2: CANVAS_H },
      { x1: CANVAS_W, y1: CANVAS_H, x2: 0, y2: CANVAS_H },
      { x1: 0, y1: CANVAS_H, x2: 0, y2: 0 }
    ];

    for (let i = 0; i < NUM_RAYS; i++) {
      const frac = NUM_RAYS === 1 ? 0 : (i / (NUM_RAYS - 1)) * 2 - 1; // [-1, 1]
      const rayAngle = ap.angle + frac * halfSpread;
      let dx = Math.cos(rayAngle);
      let dy = Math.sin(rayAngle);
      let rx = ap.x + Math.cos(ap.angle) * startOffset + perpX * (frac * emitHalfWidth);
      let ry = ap.y + Math.sin(ap.angle) * startOffset + perpY * (frac * emitHalfWidth);
      let bounces = 0;

      for (let step = 0; step <= MAX_BOUNCES; step++) {
        let best = { t: Infinity, type: 'none', x: rx + dx * 2000, y: ry + dy * 2000, obj: null };

        // Chamber walls
        for (let w = 0; w < chamberBounds.length; w++) {
          const wall = chamberBounds[w];
          const hit = raySegmentIntersect(rx, ry, dx, dy, wall.x1, wall.y1, wall.x2, wall.y2);
          if (hit && hit.t < best.t) {
            best = { t: hit.t, type: 'wall', x: hit.x, y: hit.y, obj: wall };
          }
        }

        // Opaque Baffles
        for (let k = 0; k < state.baffles.length; k++) {
          const baf = state.baffles[k];
          const hit = raySegmentIntersect(rx, ry, dx, dy, baf.x1, baf.y1, baf.x2, baf.y2);
          if (hit && hit.t < best.t) {
            best = { t: hit.t, type: 'baffle', x: hit.x, y: hit.y, obj: baf };
          }
        }

        // Metallic Bumper Walls (Reflective)
        for (let b = 0; b < state.bumpers.length; b++) {
          const bmp = state.bumpers[b];
          const hit = raySegmentIntersect(rx, ry, dx, dy, bmp.x1, bmp.y1, bmp.x2, bmp.y2);
          if (hit && hit.t < best.t) {
            best = { t: hit.t, type: 'bumper', x: hit.x, y: hit.y, obj: bmp };
          }
        }

        // Glass Anodes
        for (let a = 0; a < state.anodes.length; a++) {
          const an = state.anodes[a];
          const hit = rayCircleIntersect(rx, ry, dx, dy, an.x, an.y, an.radius * 0.92);
          if (hit && hit.t < best.t) {
            best = { t: hit.t, type: 'anode', x: hit.x, y: hit.y, obj: an };
          }
        }

        // Silhouette Targets
        for (let g = 0; g < state.targets.length; g++) {
          const tgt = state.targets[g];
          const hit = rayCircleIntersect(rx, ry, dx, dy, tgt.x, tgt.y, tgt.radius);
          if (hit && hit.t < best.t) {
            best = { t: hit.t, type: 'target', x: hit.x, y: hit.y, obj: tgt };
          }
        }

        beamSegments.push({
          x1: rx,
          y1: ry,
          x2: best.x,
          y2: best.y,
          bounces,
          isCore: Math.abs(frac) < 0.2
        });

        if (best.type === 'bumper') {
          const bmp = best.obj;
          bmp.hitGlow = Math.min(1, bmp.hitGlow + 0.14);
          if (i % 4 === 0) {
            sparkPoints.push({ x: best.x, y: best.y });
          }

          // Compute surface normal facing incoming ray
          const sx = bmp.x2 - bmp.x1;
          const sy = bmp.y2 - bmp.y1;
          const len = Math.hypot(sx, sy) || 1;
          let nx = -sy / len;
          let ny = sx / len;
          if (dx * nx + dy * ny > 0) {
            nx = -nx;
            ny = -ny;
          }

          const dot = dx * nx + dy * ny;
          dx = dx - 2 * dot * nx;
          dy = dy - 2 * dot * ny;
          const rLen = Math.hypot(dx, dy) || 1;
          dx /= rLen;
          dy /= rLen;

          rx = best.x + nx * 0.8;
          ry = best.y + ny * 0.8;
          bounces += 1;
          if (bounces >= 1) tutFlags.aimedBumper = true;
        } else if (best.type === 'anode') {
          best.obj.hitFraction += 1 / NUM_RAYS;
          break;
        } else if (best.type === 'target') {
          if (bounces >= 1) {
            best.obj.reflectedHits += 1;
            tutFlags.bounced = true;
          } else {
            best.obj.directHits += 1;
          }
          break;
        } else {
          break;
        }
      }
    }
  }

  // ==================== UPDATE SIMULATION ====================
  function updateSimulation(dt) {
    const lvl = state.level;
    const ap = state.aperture;

    // Keyboard controls
    const rotSpeed = 1.45; // rad/s
    if (keys['KeyA'] || keys['ArrowLeft']) {
      ap.angle -= rotSpeed * dt;
    }
    if (keys['KeyD'] || keys['ArrowRight']) {
      ap.angle += rotSpeed * dt;
    }
    const irisSpeed = 0.55;
    if (keys['KeyW'] || keys['ArrowUp']) {
      setTargetOpening(ap.targetOpening + irisSpeed * dt);
    }
    if (keys['KeyS'] || keys['ArrowDown']) {
      setTargetOpening(ap.targetOpening - irisSpeed * dt);
    }

    // Smooth aperture blade interpolation
    ap.opening += (ap.targetOpening - ap.opening) * Math.min(1, dt * 12);

    // Timer & Light Fade
    state.elapsed += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    const timeRatio = state.timeLeft / lvl.timeLimit;
    state.lightFadeFactor = state.timeLeft <= 0
      ? 0
      : lvl.fadeFloor + (1 - lvl.fadeFloor) * Math.pow(timeRatio, 0.78);

    state.focusQuality = computeFocusQuality(ap.opening);
    const transmission = computeApertureTransmission(ap.opening);
    state.beamPower = transmission * state.lightFadeFactor;

    if (state.focusQuality >= 0.72 && ap.opening > 0.1) {
      tutFlags.focused = true;
    }

    // Trace physics rays
    traceLightBeams();

    // Update Glass Anodes heat
    let peakTemp = 0;
    for (let i = 0; i < state.anodes.length; i++) {
      const an = state.anodes[i];
      if (an.hitFraction > 0 && state.beamPower > 0.05) {
        // Concentration bonus: hitting with intense beam heats faster
        const load = Math.min(1.5, an.hitFraction * 2.4) * state.beamPower;
        an.temp = Math.min(1, an.temp + an.heatRate * load * dt);
        if (Math.random() < an.temp * 0.45) {
          spawnParticle(
            an.x + (Math.random() - 0.5) * an.radius,
            an.y + (Math.random() - 0.5) * an.radius,
            (Math.random() - 0.5) * 28,
            -25 - Math.random() * 45,
            2 + Math.random() * 2.5,
            an.temp > 0.7 ? '#ff3c2e' : '#ff9f2e',
            0.6
          );
        }
      } else {
        an.temp = Math.max(0, an.temp - an.coolRate * dt);
      }
      if (an.temp > peakTemp) peakTemp = an.temp;
    }
    state.maxAnodeTemp = peakTemp;

    if (peakTemp >= 1) {
      triggerGameOver('overheat');
      return;
    }
    if (peakTemp >= 0.65) {
      sound.playHeatWarning(peakTemp);
    }

    // Update Silhouette Targets
    let capturedNow = 0;
    for (let i = 0; i < state.targets.length; i++) {
      const tgt = state.targets[i];
      tgt.captureFlash = Math.max(0, tgt.captureFlash - dt * 1.8);

      if (tgt.captured) {
        capturedNow += 1;
        tgt.statusText = 'CAPTURED';
        continue;
      }

      const hasReflected = tgt.reflectedHits >= 3;
      const hasDirectOnly = !hasReflected && tgt.directHits >= 3;

      if (hasReflected) {
        tgt.focusQuality = state.focusQuality;
        tgt.effectiveIntensity = state.beamPower;

        if (state.focusQuality >= 0.70 && state.beamPower >= 0.34) {
          tgt.statusText = 'SHARP FOCUS — LOCKING';
          tgt.captureProgress = Math.min(1, tgt.captureProgress + 0.74 * dt);
          sound.playFocusCharge(tgt.captureProgress);

          if (tgt.captureProgress >= 1) {
            tgt.captured = true;
            tgt.captureFlash = 1;
            capturedNow += 1;
            tutFlags.captured = true;
            state.score += 1000;
            sound.playCapture();
            screenFlash = { alpha: 0.25, color: '#ffd982' };

            floatingPopups.push({
              x: tgt.x,
              y: tgt.y - tgt.radius - 34,
              text: 'CAPTURED! +1000',
              color: '#ffe89c',
              life: 1.8,
              maxLife: 1.8
            });

            for (let p = 0; p < 34; p++) {
              const a = (Math.PI * 2 * p) / 34 + Math.random() * 0.2;
              const sp = 60 + Math.random() * 140;
              spawnParticle(tgt.x, tgt.y, Math.cos(a) * sp, Math.sin(a) * sp, 2.5 + Math.random() * 3, '#ffd97a', 0.9);
            }
          }
        } else {
          tgt.captureProgress = Math.max(0, tgt.captureProgress - 0.24 * dt);
          if (ap.opening < FOCUS_MIN) {
            tgt.statusText = 'TOO DIM — OPEN IRIS';
          } else {
            tgt.statusText = 'BLURRED — NARROW IRIS';
          }
        }
      } else if (hasDirectOnly) {
        tgt.focusQuality = 0.25;
        tgt.captureProgress = Math.max(0, tgt.captureProgress - 0.3 * dt);
        tgt.statusText = 'DIRECT BEAM — USE BUMPER';
      } else {
        tgt.focusQuality = 0;
        tgt.captureProgress = Math.max(0, tgt.captureProgress - 0.22 * dt);
        tgt.statusText = '';
      }
    }

    state.capturedCount = capturedNow;
    buildTargetPips();

    // Ambient beam motes & bounce sparks
    if (beamSegments.length > 0 && state.beamPower > 0.08) {
      if (Math.random() < 0.65) {
        const seg = beamSegments[Math.floor(Math.random() * beamSegments.length)];
        const u = Math.random();
        spawnParticle(
          seg.x1 + (seg.x2 - seg.x1) * u,
          seg.y1 + (seg.y2 - seg.y1) * u,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 18,
          1.2 + Math.random() * 1.8,
          '#ffe49e',
          0.55
        );
      }
      if (sparkPoints.length > 0 && Math.random() < 0.5) {
        const sp = sparkPoints[Math.floor(Math.random() * sparkPoints.length)];
        spawnParticle(
          sp.x,
          sp.y,
          (Math.random() - 0.5) * 55,
          (Math.random() - 0.5) * 55,
          1.5 + Math.random() * 2,
          '#ffb547',
          0.35
        );
      }
    }

    updateParticles(dt);

    if (state.level.hasTutorial && !tutorialDismissed) {
      updateTutorialUI();
    }

    // Check win/loss
    if (state.capturedCount >= state.targets.length) {
      triggerVictory();
      return;
    }

    if (state.timeLeft <= 0) {
      triggerGameOver('faded');
      return;
    }

    syncHUD();
  }

  function spawnParticle(x, y, vx, vy, size, color, life) {
    if (particles.length > 180) return;
    particles.push({ x, y, vx, vy, size, color, life, maxLife: life });
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = floatingPopups.length - 1; i >= 0; i--) {
      const fp = floatingPopups[i];
      fp.y -= 24 * dt;
      fp.life -= dt;
      if (fp.life <= 0) floatingPopups.splice(i, 1);
    }

    if (screenFlash.alpha > 0) {
      screenFlash.alpha = Math.max(0, screenFlash.alpha - dt * 1.2);
    }
  }

  function updateTutorialUI() {
    const flags = [tutFlags.focused, tutFlags.aimedBumper, tutFlags.bounced, tutFlags.captured];
    let firstPending = flags.findIndex((f) => !f);
    if (firstPending === -1) firstPending = 4;

    tutSteps.forEach((el, idx) => {
      el.classList.remove('tut-step--active', 'tut-step--done');
      if (flags[idx]) {
        el.classList.add('tut-step--done');
      } else if (idx === firstPending) {
        el.classList.add('tut-step--active');
      }
    });
  }

  function syncHUD() {
    if (!state) return;

    const secs = Math.ceil(state.timeLeft);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    hudTimer.textContent = `${mm}:${ss}`;
    hudTimer.classList.toggle('timer-urgent', state.timeLeft <= 15);
    barTimer.style.width = `${Math.max(0, (state.timeLeft / state.level.timeLimit) * 100)}%`;

    const intensityPct = Math.round(state.beamPower * 100);
    hudIntensity.textContent = `${intensityPct}%`;
    barIntensity.style.width = `${intensityPct}%`;

    const apPct = Math.round(state.aperture.opening * 100);
    let apTag = 'WIDE';
    if (state.aperture.opening <= 0.04) apTag = 'CLOSED';
    else if (state.aperture.opening < FOCUS_MIN) apTag = 'DIM';
    else if (state.aperture.opening <= FOCUS_MAX) apTag = 'FOCUSED';
    hudAperture.textContent = `${apPct}% ${apTag}`;
    hudAperture.style.color = apTag === 'FOCUSED' ? '#5ce69b' : (apTag === 'CLOSED' ? '#9aa7c0' : '#ffd37a');

    const heatPct = Math.round(state.maxAnodeTemp * 100);
    hudHeat.textContent = `${heatPct}%`;
    hudHeat.classList.toggle('heat-urgent', heatPct >= 70);
    barHeat.style.width = `${heatPct}%`;

    hudTargetCount.textContent = `${state.capturedCount} / ${state.targets.length}`;
  }

  // ==================== RENDERING: BACKDROP MENU CANVAS ====================
  function resizeBgCanvas() {
    bgCanvas.width = window.innerWidth;
    bgCanvas.height = window.innerHeight;
  }

  function renderMenuBackdrop(nowSec) {
    const w = bgCanvas.width;
    const h = bgCanvas.height;
    bgCtx.clearRect(0, 0, w, h);

    // Subtle ambient radial glow
    const grad = bgCtx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.45, Math.max(w, h) * 0.65);
    grad.addColorStop(0, 'rgba(255, 145, 35, 0.08)');
    grad.addColorStop(0.5, 'rgba(20, 40, 85, 0.14)');
    grad.addColorStop(1, 'rgba(4, 7, 15, 0)');
    bgCtx.fillStyle = grad;
    bgCtx.fillRect(0, 0, w, h);

    // Blueprint grid
    bgCtx.strokeStyle = 'rgba(115, 175, 255, 0.045)';
    bgCtx.lineWidth = 1;
    const step = 48;
    bgCtx.beginPath();
    for (let x = 0; x < w; x += step) {
      bgCtx.moveTo(x, 0);
      bgCtx.lineTo(x, h);
    }
    for (let y = 0; y < h; y += step) {
      bgCtx.moveTo(0, y);
      bgCtx.lineTo(w, y);
    }
    bgCtx.stroke();

    // Decorative side vacuum tubes on menu
    if (currentScreen !== 'game') {
      const tubePositions = [w * 0.12, w * 0.88];
      tubePositions.forEach((tx, idx) => {
        const pulse = 0.55 + 0.25 * Math.sin(nowSec * 1.8 + idx * 1.4);
        const ty = h * 0.5;
        bgCtx.save();
        bgCtx.strokeStyle = 'rgba(130, 210, 255, 0.18)';
        bgCtx.fillStyle = 'rgba(20, 35, 65, 0.32)';
        bgCtx.lineWidth = 2;
        roundRect(bgCtx, tx - 22, ty - 110, 44, 220, 22);
        bgCtx.fill();
        bgCtx.stroke();

        // Inner glowing tungsten filament
        bgCtx.strokeStyle = `rgba(255, 165, 50, ${pulse})`;
        bgCtx.shadowColor = '#ff8c1a';
        bgCtx.shadowBlur = 18;
        bgCtx.lineWidth = 3;
        bgCtx.beginPath();
        for (let y = ty - 70; y <= ty + 70; y += 10) {
          const ox = Math.sin((y - ty) * 0.25) * 9;
          if (y === ty - 70) bgCtx.moveTo(tx + ox, y);
          else bgCtx.lineTo(tx + ox, y);
        }
        bgCtx.stroke();
        bgCtx.restore();
      });
    }

    // Floating dust motes
    bgMotes.forEach((m) => {
      m.y += m.vy * 0.016;
      m.x += m.vx * 0.016;
      if (m.y < -0.02) m.y = 1.02;
      if (m.x < -0.02) m.x = 1.02;
      if (m.x > 1.02) m.x = -0.02;
      const alpha = 0.18 + 0.18 * Math.sin(nowSec * 2 + m.phase);
      bgCtx.fillStyle = `rgba(255, 200, 110, ${alpha})`;
      bgCtx.beginPath();
      bgCtx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      bgCtx.fill();
    });
  }

  // ==================== RENDERING: MAIN GAME CANVAS ====================
  function renderGame(nowSec) {
    if (!state) return;

    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    drawLabBackground(nowSec);
    drawLaneLabels();
    drawBaffles();
    drawBumpers();
    drawBeams();
    drawAnodes(nowSec);
    drawTargets(nowSec);
    drawLightSourceAndIris(nowSec);
    drawParticlesAndPopups();

    if (screenFlash.alpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = screenFlash.alpha;
      ctx.fillStyle = screenFlash.color;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.restore();
    }
  }

  function drawLabBackground(nowSec) {
    const bgGrad = ctx.createRadialGradient(
      state.aperture.x,
      state.aperture.y,
      30,
      CANVAS_W * 0.55,
      CANVAS_H * 0.5,
      900
    );
    bgGrad.addColorStop(0, `rgba(38, 28, 18, ${0.25 * state.lightFadeFactor})`);
    bgGrad.addColorStop(0.45, '#0b1224');
    bgGrad.addColorStop(1, '#040710');

    ctx.fillStyle = '#060a15';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Blueprint grid
    ctx.strokeStyle = 'rgba(115, 175, 255, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 40; x < CANVAS_W; x += 40) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
    }
    for (let y = 40; y < CANVAS_H; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
    }
    ctx.stroke();

    // Chamber metallic inner border & corner rivets
    ctx.strokeStyle = 'rgba(255, 172, 68, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 14, CANVAS_W - 28, CANVAS_H - 28);

    // Decorative ambient vacuum tubes
    state.level.decorTubes.forEach((dtube, idx) => {
      const pulse = (0.35 + 0.25 * Math.sin(nowSec * 2.4 + idx)) * state.lightFadeFactor;
      const w = 26;
      const h = dtube.h;
      ctx.save();
      ctx.fillStyle = 'rgba(14, 24, 48, 0.72)';
      ctx.strokeStyle = 'rgba(130, 210, 255, 0.28)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, dtube.x - w / 2, dtube.y - h / 2, w, h, 13);
      ctx.fill();
      ctx.stroke();

      // Metal end caps
      ctx.fillStyle = '#5a432b';
      ctx.fillRect(dtube.x - w / 2 - 2, dtube.y - h / 2, w + 4, 8);
      ctx.fillRect(dtube.x - w / 2 - 2, dtube.y + h / 2 - 8, w + 4, 8);

      // Glowing tungsten core
      ctx.strokeStyle = `rgba(255, 155, 42, ${pulse})`;
      ctx.shadowColor = '#ff8c1a';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dtube.x, dtube.y - h / 2 + 14);
      ctx.lineTo(dtube.x, dtube.y + h / 2 - 14);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawLaneLabels() {
    if (!state.level.laneLabels) return;
    ctx.save();
    ctx.font = '700 11px Consolas, monospace';
    ctx.fillStyle = 'rgba(154, 178, 214, 0.42)';
    ctx.textAlign = 'left';
    state.level.laneLabels.forEach((lbl) => {
      ctx.fillText(lbl.text, lbl.x, lbl.y);
    });
    ctx.restore();
  }

  function drawBaffles() {
    state.baffles.forEach((baf) => {
      ctx.save();
      // Heavy non-reflective laboratory bulkhead
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#1b2336';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(baf.x1, baf.y1);
      ctx.lineTo(baf.x2, baf.y2);
      ctx.stroke();

      ctx.strokeStyle = '#384663';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(baf.x1, baf.y1);
      ctx.lineTo(baf.x2, baf.y2);
      ctx.stroke();

      // Dashed amber centerline
      ctx.strokeStyle = 'rgba(255, 150, 50, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(baf.x1 + 12, baf.y1);
      ctx.lineTo(baf.x2 - 12, baf.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // End brackets
      [
        { x: baf.x1, y: baf.y1 },
        { x: baf.x2, y: baf.y2 }
      ].forEach((pt) => {
        ctx.fillStyle = '#6a5233';
        ctx.strokeStyle = '#c89b54';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      ctx.font = '700 10px Consolas, monospace';
      ctx.fillStyle = 'rgba(170, 185, 210, 0.55)';
      ctx.textAlign = 'center';
      ctx.fillText(baf.label, (baf.x1 + baf.x2) / 2, (baf.y1 + baf.y2) / 2 - 14);
      ctx.restore();
    });
  }

  function drawBumpers() {
    state.bumpers.forEach((bmp) => {
      ctx.save();
      const glow = bmp.hitGlow;

      // Outer backing housing
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#303b54';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(bmp.x1, bmp.y1);
      ctx.lineTo(bmp.x2, bmp.y2);
      ctx.stroke();

      // Polished metallic reflective plate
      ctx.shadowColor = glow > 0.05 ? '#ffbe55' : '#7ad6ff';
      ctx.shadowBlur = 10 + glow * 22;
      ctx.strokeStyle = glow > 0.1
        ? `rgb(${Math.round(190 + 65 * glow)}, ${Math.round(220 + 30 * glow)}, ${Math.round(255 - 80 * glow)})`
        : '#b9d8ef';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(bmp.x1, bmp.y1);
      ctx.lineTo(bmp.x2, bmp.y2);
      ctx.stroke();

      // Specular bright inner line
      ctx.shadowBlur = 0;
      ctx.strokeStyle = glow > 0.1 ? '#fff7d6' : '#eff8ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bmp.x1, bmp.y1);
      ctx.lineTo(bmp.x2, bmp.y2);
      ctx.stroke();

      // Brass end mounts
      [
        { x: bmp.x1, y: bmp.y1 },
        { x: bmp.x2, y: bmp.y2 }
      ].forEach((pt) => {
        ctx.fillStyle = '#8b632f';
        ctx.strokeStyle = '#ffcf7d';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Label
      const mx = (bmp.x1 + bmp.x2) / 2;
      const my = (bmp.y1 + bmp.y2) / 2;
      const labelY = my < 240 ? my - 18 : my + 24;
      ctx.font = '700 11px Consolas, monospace';
      ctx.fillStyle = glow > 0.1 ? '#ffe39f' : 'rgba(185, 220, 245, 0.72)';
      ctx.textAlign = 'center';
      ctx.fillText(bmp.label, mx, labelY);
      ctx.restore();
    });
  }

  function drawBeams() {
    if (beamSegments.length === 0 || state.beamPower <= 0.01) return;

    const power = state.beamPower;
    const isSharp = state.focusQuality >= 0.70;
    const beamColorOuter = isSharp
      ? `rgba(255, 162, 42, ${0.14 * power})`
      : `rgba(255, 125, 30, ${0.1 * power})`;
    const beamColorMid = isSharp
      ? `rgba(255, 214, 118, ${0.22 * power})`
      : `rgba(255, 170, 75, ${0.12 * power})`;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // Outer volumetric glow pass
    ctx.strokeStyle = beamColorOuter;
    ctx.lineWidth = isSharp ? 13 : 18;
    ctx.beginPath();
    for (let i = 0; i < beamSegments.length; i++) {
      const seg = beamSegments[i];
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();

    // Inner concentrated rays pass
    ctx.strokeStyle = beamColorMid;
    ctx.lineWidth = isSharp ? 4.5 : 6;
    ctx.beginPath();
    for (let i = 0; i < beamSegments.length; i++) {
      const seg = beamSegments[i];
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();

    // Bright incandescent core rays (extra crisp when focused)
    ctx.strokeStyle = isSharp
      ? `rgba(255, 250, 224, ${0.55 * power})`
      : `rgba(255, 225, 165, ${0.2 * power})`;
    ctx.lineWidth = isSharp ? 2.2 : 1.5;
    ctx.beginPath();
    for (let i = 0; i < beamSegments.length; i++) {
      const seg = beamSegments[i];
      if (seg.isCore || seg.bounces >= 1) {
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
      }
    }
    ctx.stroke();

    // Bounce point flares
    for (let i = 0; i < sparkPoints.length; i++) {
      const sp = sparkPoints[i];
      const rad = ctx.createRadialGradient(sp.x, sp.y, 1, sp.x, sp.y, 18);
      rad.addColorStop(0, `rgba(255, 248, 210, ${0.75 * power})`);
      rad.addColorStop(0.5, `rgba(255, 168, 52, ${0.35 * power})`);
      rad.addColorStop(1, 'rgba(255, 120, 20, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawAnodes(nowSec) {
    state.anodes.forEach((an) => {
      const t = an.temp;
      const pulse = t > 0.65 ? 0.5 + 0.5 * Math.sin(nowSec * 14) : 0;

      ctx.save();

      // Thermal aura
      if (t > 0.04) {
        const auraR = an.radius * (1.5 + t * 0.9 + pulse * 0.25);
        const aura = ctx.createRadialGradient(an.x, an.y, an.radius * 0.3, an.x, an.y, auraR);
        aura.addColorStop(0, t > 0.65 ? `rgba(255, 45, 45, ${0.65 * t})` : `rgba(255, 130, 30, ${0.45 * t})`);
        aura.addColorStop(1, 'rgba(255, 30, 20, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(an.x, an.y, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glass bulb body
      ctx.fillStyle = t > 0.5
        ? `rgba(${Math.round(80 + 170 * t)}, ${Math.round(60 - 30 * t)}, 45, 0.36)`
        : 'rgba(95, 180, 235, 0.14)';
      ctx.strokeStyle = t > 0.65
        ? `rgba(255, ${Math.round(90 - 60 * pulse)}, 70, 0.95)`
        : 'rgba(135, 215, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(an.x, an.y, an.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top & bottom copper anode caps
      ctx.fillStyle = '#9c6334';
      ctx.strokeStyle = '#e5a96b';
      ctx.lineWidth = 1.2;
      roundRect(ctx, an.x - 10, an.y - an.radius - 5, 20, 8, 3);
      ctx.fill();
      ctx.stroke();
      roundRect(ctx, an.x - 10, an.y + an.radius - 3, 20, 8, 3);
      ctx.fill();
      ctx.stroke();

      // Inner spiral electrode coil
      ctx.strokeStyle = t > 0.6
        ? '#ff3d2e'
        : (t > 0.25 ? '#ff9f2e' : '#74c8f8');
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 8 + t * 18;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let y = -an.radius * 0.55; y <= an.radius * 0.55; y += 3) {
        const ox = Math.sin(y * 0.45) * 7;
        if (y === -an.radius * 0.55) ctx.moveTo(an.x + ox, an.y + y);
        else ctx.lineTo(an.x + ox, an.y + y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Specular glass crescent highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(an.x, an.y, an.radius - 5, -Math.PI * 0.82, -Math.PI * 0.42);
      ctx.stroke();

      // Temperature Ring Gauge
      if (t > 0.02) {
        ctx.strokeStyle = t > 0.7 ? '#ff3636' : '#ffab3d';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(an.x, an.y, an.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * t);
        ctx.stroke();
      }

      // Label & warning
      ctx.font = '700 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = t > 0.7 ? '#ff6464' : 'rgba(155, 215, 250, 0.8)';
      const status = t > 0.7 ? `OVERHEAT ${Math.round(t * 100)}%` : `${an.label} (${Math.round(t * 100)}%)`;
      ctx.fillText(status, an.x, an.y + an.radius + 20);

      ctx.restore();
    });
  }

  function drawTargets(nowSec) {
    state.targets.forEach((tgt) => {
      ctx.save();

      const hasReflected = tgt.reflectedHits >= 3;
      const sharpNow = tgt.captured || (hasReflected && tgt.focusQuality >= 0.70 && state.beamPower >= 0.34);
      const blurredNow = !tgt.captured && hasReflected && !sharpNow;
      const directOnly = !tgt.captured && !hasReflected && tgt.directHits >= 3;

      // Outer projection chamber ring
      ctx.fillStyle = tgt.captured
        ? 'rgba(255, 196, 80, 0.24)'
        : (sharpNow ? 'rgba(255, 185, 70, 0.16)' : 'rgba(12, 20, 40, 0.86)');
      ctx.strokeStyle = tgt.captured
        ? '#ffe596'
        : (sharpNow ? '#ffb84d' : 'rgba(130, 175, 225, 0.42)');
      ctx.lineWidth = tgt.captured ? 3 : 2;
      if (tgt.captured || sharpNow) {
        ctx.shadowColor = '#ffa733';
        ctx.shadowBlur = tgt.captured ? 24 : 16;
      }
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, tgt.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner phosphor screen plate
      ctx.save();
      ctx.beginPath();
      ctx.arc(tgt.x, tgt.y, tgt.radius - 5, 0, Math.PI * 2);
      ctx.clip();

      if (tgt.captured || sharpNow) {
        const scrGrad = ctx.createRadialGradient(tgt.x, tgt.y, 4, tgt.x, tgt.y, tgt.radius);
        scrGrad.addColorStop(0, 'rgba(255, 240, 185, 0.92)');
        scrGrad.addColorStop(0.75, 'rgba(255, 165, 45, 0.65)');
        scrGrad.addColorStop(1, 'rgba(140, 62, 10, 0.5)');
        ctx.fillStyle = scrGrad;
        ctx.fillRect(tgt.x - tgt.radius, tgt.y - tgt.radius, tgt.radius * 2, tgt.radius * 2);
      } else if (blurredNow) {
        const blurGrad = ctx.createRadialGradient(tgt.x, tgt.y, 6, tgt.x, tgt.y, tgt.radius);
        blurGrad.addColorStop(0, 'rgba(255, 175, 70, 0.42)');
        blurGrad.addColorStop(1, 'rgba(30, 20, 15, 0.25)');
        ctx.fillStyle = blurGrad;
        ctx.fillRect(tgt.x - tgt.radius, tgt.y - tgt.radius, tgt.radius * 2, tgt.radius * 2);
      } else if (directOnly) {
        ctx.fillStyle = 'rgba(255, 95, 65, 0.16)';
        ctx.fillRect(tgt.x - tgt.radius, tgt.y - tgt.radius, tgt.radius * 2, tgt.radius * 2);
      }

      // Draw silhouette specimen inside plate
      if (blurredNow) {
        // Visually blurred multi-offset ghosting
        for (let b = 0; b < 4; b++) {
          const ox = Math.cos(nowSec * 6 + b * 1.57) * 5;
          const oy = Math.sin(nowSec * 6 + b * 1.57) * 5;
          drawSpecimenSilhouette(tgt.x + ox, tgt.y + oy, tgt.shape, 'rgba(20, 12, 6, 0.28)', 'rgba(255, 195, 110, 0.18)');
        }
      } else if (sharpNow) {
        // Razor-sharp high-contrast silhouette
        drawSpecimenSilhouette(tgt.x, tgt.y, tgt.shape, '#130b04', '#fff2c2');
      } else {
        // Dim unlit latent silhouette
        drawSpecimenSilhouette(tgt.x, tgt.y, tgt.shape, 'rgba(60, 85, 125, 0.25)', 'rgba(120, 170, 220, 0.22)');
      }
      ctx.restore();

      // Capture Progress Lock Arc
      if (!tgt.captured && tgt.captureProgress > 0.01) {
        ctx.strokeStyle = '#5ce69b';
        ctx.shadowColor = '#5ce69b';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(tgt.x, tgt.y, tgt.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * tgt.captureProgress);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Capture flash burst ring
      if (tgt.captureFlash > 0.01) {
        ctx.strokeStyle = `rgba(255, 240, 175, ${tgt.captureFlash})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tgt.x, tgt.y, tgt.radius + (1 - tgt.captureFlash) * 34, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Target Label & Live Optical Feedback
      ctx.font = '700 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = tgt.captured ? '#7cf2b0' : 'rgba(215, 228, 248, 0.85)';
      ctx.fillText(tgt.label, tgt.x, tgt.y - tgt.radius - 13);

      if (tgt.statusText) {
        ctx.fillStyle = tgt.captured
          ? '#7cf2b0'
          : (sharpNow ? '#ffe694' : (directOnly ? '#ff7c6b' : '#ffb85c'));
        ctx.fillText(tgt.statusText, tgt.x, tgt.y + tgt.radius + 20);
      }

      ctx.restore();
    });
  }

  function drawSpecimenSilhouette(cx, cy, shape, fillColor, strokeColor) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.6;

    if (shape === 'triode') {
      // Vintage vacuum triode silhouette
      ctx.beginPath();
      ctx.arc(0, -6, 13, Math.PI, 0);
      ctx.lineTo(13, 12);
      ctx.lineTo(-13, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-10, 13, 20, 6);
      ctx.strokeRect(-10, 13, 20, 6);
      // Pins
      [-6, 0, 6].forEach((px) => {
        ctx.beginPath();
        ctx.moveTo(px, 19);
        ctx.lineTo(px, 25);
        ctx.stroke();
      });
    } else if (shape === 'coil') {
      // Tesla coil tower silhouette
      ctx.beginPath();
      ctx.ellipse(0, -14, 15, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-5, -8, 10, 22);
      ctx.strokeRect(-5, -8, 10, 22);
      ctx.beginPath();
      ctx.moveTo(-14, 21);
      ctx.lineTo(-9, 14);
      ctx.lineTo(9, 14);
      ctx.lineTo(14, 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Orrery precision gear silhouette
      const teeth = 8;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const r = i % 2 === 0 ? 19 : 13;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawLightSourceAndIris(nowSec) {
    const ap = state.aperture;
    const isSharp = state.focusQuality >= 0.70 && ap.opening > 0.05;

    ctx.save();
    ctx.translate(ap.x, ap.y);

    // Focus Ring Hover / Interactive Ring Halo
    const ringRadius = 56;
    ctx.save();
    ctx.strokeStyle = dragMode === 'focus' || isHoveringFocusRing
      ? 'rgba(92, 230, 155, 0.85)'
      : (isSharp ? 'rgba(92, 230, 155, 0.42)' : 'rgba(255, 175, 72, 0.26)');
    ctx.lineWidth = dragMode === 'focus' || isHoveringFocusRing ? 3 : 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Vacuum Tube Filament Source housing behind iris
    const filGlow = (0.35 + 0.65 * state.lightFadeFactor) * (0.94 + 0.06 * Math.sin(nowSec * 9));
    const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
    coreGrad.addColorStop(0, `rgba(255, 248, 214, ${filGlow})`);
    coreGrad.addColorStop(0.45, `rgba(255, 165, 45, ${0.82 * filGlow})`);
    coreGrad.addColorStop(1, 'rgba(255, 90, 15, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();

    // Rotate assembly toward aim angle
    ctx.save();
    ctx.rotate(ap.angle);

    // Emitter projector nozzle barrel
    ctx.fillStyle = '#182238';
    ctx.strokeStyle = '#d39b52';
    ctx.lineWidth = 2;
    roundRect(ctx, 18, -14, 18, 28, 5);
    ctx.fill();
    ctx.stroke();

    // Aim pointer chevron
    ctx.fillStyle = isSharp ? '#5ce69b' : '#ffbe5c';
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(36, -6);
    ctx.lineTo(36, 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Outer brass iris housing ring
    ctx.fillStyle = '#10182b';
    ctx.strokeStyle = '#c48d46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Vernier scale ticks
    ctx.strokeStyle = 'rgba(255, 208, 128, 0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
      ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
      ctx.stroke();
    }

    // 10-Blade Mechanical Shutter Iris (smoothly animated!)
    const irisRadius = 31;
    const holeRadius = 2 + ap.opening * 24;

    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, irisRadius, 0, Math.PI * 2);
    ctx.clip();

    // Bright tungsten filament glow visible through aperture hole
    const innerGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, irisRadius);
    innerGlow.addColorStop(0, `rgba(255, 250, 224, ${filGlow})`);
    innerGlow.addColorStop(0.55, `rgba(255, 162, 42, ${0.9 * filGlow})`);
    innerGlow.addColorStop(1, `rgba(180, 62, 8, ${0.7 * filGlow})`);
    ctx.fillStyle = innerGlow;
    ctx.fillRect(-irisRadius, -irisRadius, irisRadius * 2, irisRadius * 2);

    // Draw 10 interlocking curved shutter blades around holeRadius
    const numBlades = 10;
    const bladeClosure = 1 - ap.opening; // 1 = fully closed, 0 = wide open
    for (let i = 0; i < numBlades; i++) {
      const baseAngle = (i * Math.PI * 2) / numBlades + ap.opening * 0.45;
      ctx.save();
      ctx.rotate(baseAngle);

      // Each blade pivots from the outer rim inward based on closure
      ctx.fillStyle = i % 2 === 0 ? '#1d273e' : '#263350';
      ctx.strokeStyle = 'rgba(255, 194, 102, 0.35)';
      ctx.lineWidth = 1.1;

      const innerX = holeRadius * 0.92;
      ctx.beginPath();
      ctx.moveTo(irisRadius + 4, -14);
      ctx.lineTo(irisRadius + 4, 22);
      ctx.lineTo(innerX, 16 + bladeClosure * 8);
      ctx.quadraticCurveTo(innerX - 4, 0, innerX + 2, -12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    // Center pinhole blackout when fully closed
    if (ap.opening <= 0.03) {
      ctx.fillStyle = '#0f1626';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Status caption beneath Iris
    ctx.font = '700 10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = isSharp ? '#5ce69b' : '#ffd27d';
    const irisLabel = ap.opening <= 0.03
      ? 'IRIS CLOSED'
      : (isSharp ? 'IRIS FOCUSED' : 'DRAG RING TO FOCUS');
    ctx.fillText(irisLabel, 0, 72);

    ctx.restore();
  }

  function drawParticlesAndPopups() {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.save();
    ctx.font = '800 14px Consolas, monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < floatingPopups.length; i++) {
      const fp = floatingPopups[i];
      const alpha = Math.max(0, Math.min(1, fp.life / fp.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fp.color;
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 6;
      ctx.fillText(fp.text, fp.x, fp.y);
    }
    ctx.restore();
  }

  function roundRect(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  // ==================== INPUT HANDLING ====================
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((clientY - rect.top) / rect.height) * CANVAS_H
    };
  }

  function handlePointerDown(e) {
    if (currentScreen !== 'game' || playState !== 'playing') return;
    sound.ensureContext();
    const pos = getCanvasCoords(e.clientX, e.clientY);
    mouseCanvasPos = pos;

    const dist = Math.hypot(pos.x - state.aperture.x, pos.y - state.aperture.y);
    if (e.button === 2 || e.shiftKey || (dist >= 32 && dist <= 72)) {
      dragMode = 'focus';
      updateFocusFromPointer(pos);
    } else {
      dragMode = 'aim';
      updateAimFromPointer(pos);
    }
  }

  function handlePointerMove(e) {
    if (currentScreen !== 'game' || !state) return;
    const pos = getCanvasCoords(e.clientX, e.clientY);
    mouseCanvasPos = pos;

    const dist = Math.hypot(pos.x - state.aperture.x, pos.y - state.aperture.y);
    isHoveringFocusRing = dist >= 32 && dist <= 72;
    canvas.style.cursor = isHoveringFocusRing ? 'ns-resize' : 'crosshair';

    if (playState !== 'playing' || !dragMode) return;
    if (dragMode === 'aim') {
      updateAimFromPointer(pos);
    } else if (dragMode === 'focus') {
      updateFocusFromPointer(pos);
    }
  }

  function handlePointerUp() {
    dragMode = null;
  }

  function updateAimFromPointer(pos) {
    const dx = pos.x - state.aperture.x;
    const dy = pos.y - state.aperture.y;
    if (Math.hypot(dx, dy) > 8) {
      state.aperture.angle = Math.atan2(dy, dx);
    }
  }

  function updateFocusFromPointer(pos) {
    const dist = Math.hypot(pos.x - state.aperture.x, pos.y - state.aperture.y);
    const normalized = (dist - 16) / 72;
    setTargetOpening(normalized);
  }

  canvas.addEventListener('mousedown', handlePointerDown);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mousemove', handlePointerMove);
  window.addEventListener('mouseup', handlePointerUp);

  canvas.addEventListener('wheel', (e) => {
    if (currentScreen !== 'game' || playState !== 'playing') return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.045 : -0.045;
    setTargetOpening(state.aperture.targetOpening + delta);
  }, { passive: false });

  sliderAperture.addEventListener('input', () => {
    if (!state || playState !== 'playing') return;
    setTargetOpening(Number(sliderAperture.value) / 100);
  });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (currentScreen !== 'game') return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (playState === 'playing') toggleShutter();
    } else if (e.code === 'KeyR') {
      e.preventDefault();
      if (playState === 'playing' || playState === 'paused' || playState === 'victory' || playState === 'gameover') {
        sound.playClick();
        startLevel(currentLevelIdx);
      }
    } else if (e.code === 'Escape') {
      e.preventDefault();
      if (playState === 'playing') pauseGame();
      else if (playState === 'paused') resumeGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // ==================== BUTTON WIRING ====================
  btnPlay.addEventListener('click', () => {
    sound.playClick();
    const targetIdx = Math.min(LEVELS.length - 1, Math.max(0, progress.unlockedLevel - 1));
    startLevel(targetIdx);
  });

  btnLevelSelect.addEventListener('click', () => {
    sound.playClick();
    showScreen('levels');
  });

  btnHowToPlay.addEventListener('click', () => {
    sound.playClick();
    showScreen('howto');
  });

  btnLevelsBack.addEventListener('click', () => {
    sound.playClick();
    showScreen('menu');
  });

  btnHowtoBack.addEventListener('click', () => {
    sound.playClick();
    showScreen('menu');
  });

  btnStartL1.addEventListener('click', () => {
    sound.playClick();
    startLevel(0);
  });

  btnStartL2.addEventListener('click', () => {
    if (progress.unlockedLevel < 2) return;
    sound.playClick();
    startLevel(1);
  });

  btnMute.addEventListener('click', () => {
    const muted = sound.toggleMute();
    btnMute.textContent = muted ? '🔇' : '🔊';
  });

  btnHudRestart.addEventListener('click', () => {
    sound.playClick();
    startLevel(currentLevelIdx);
  });

  btnHudPause.addEventListener('click', () => {
    if (playState === 'playing') pauseGame();
    else if (playState === 'paused') resumeGame();
  });

  btnTutorialHide.addEventListener('click', () => {
    tutorialDismissed = true;
    tutorialBox.hidden = true;
  });

  btnResume.addEventListener('click', resumeGame);
  btnPauseRestart.addEventListener('click', () => {
    sound.playClick();
    startLevel(currentLevelIdx);
  });
  btnPauseLevels.addEventListener('click', () => {
    sound.playClick();
    playState = 'idle';
    showScreen('levels');
  });
  btnPauseMenu.addEventListener('click', () => {
    sound.playClick();
    playState = 'idle';
    showScreen('menu');
  });

  btnNextLevel.addEventListener('click', () => {
    sound.playClick();
    if (currentLevelIdx + 1 < LEVELS.length) {
      startLevel(currentLevelIdx + 1);
    }
  });
  btnVicReplay.addEventListener('click', () => {
    sound.playClick();
    startLevel(currentLevelIdx);
  });
  btnVicMenu.addEventListener('click', () => {
    sound.playClick();
    playState = 'idle';
    showScreen('menu');
  });

  btnRetry.addEventListener('click', () => {
    sound.playClick();
    startLevel(currentLevelIdx);
  });
  btnGoMenu.addEventListener('click', () => {
    sound.playClick();
    playState = 'idle';
    showScreen('menu');
  });

  // ==================== MAIN ANIMATION LOOP ====================
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    const nowSec = now / 1000;

    renderMenuBackdrop(nowSec);

    if (currentScreen === 'game' && state) {
      if (playState === 'playing') {
        updateSimulation(dt);
      } else {
        updateParticles(dt);
      }
      renderGame(nowSec);
    }

    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resizeBgCanvas);
  resizeBgCanvas();
  refreshLevelSelectUI();
  requestAnimationFrame(loop);
})();
