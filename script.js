/* ═══════════════════════════════════════════════════════════
   COSMIC BIRTH · script.js
   Escena I: El Vacío → La Explosión Cósmica → El Sol

   ARQUITECTURA MODULAR:
   ┌─────────────────────────────────────────────────────┐
   │  CosmosConfig     — parámetros globales editables   │
   │  ParticleSystem   — motor de partículas en canvas   │
   │  ExplosionFX      — orquesta la explosión CSS       │
   │  SunFX            — gestiona el nacimiento solar    │
   │  HUD              — indicador de estado de escena   │
   │  SceneDirector    — orquesta el timeline completo   │
   └─────────────────────────────────────────────────────┘

   CÓMO EXPANDIR:
   - Añadir escena nueva → crear módulo SceneXFX y
     registrarlo en SceneDirector.timeline
   - Cambiar densidad de partículas → CosmosConfig.particles
   - Ajustar ritmo → CosmosConfig.timing
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ── CosmosConfig ────────────────────────────────────────────
   Fuente única de verdad para todos los parámetros.
   Editar aquí para cambiar comportamiento sin tocar lógica.
   ─────────────────────────────────────────────────────────── */
const CosmosConfig = {
  timing: {
    voidDuration:       1800,  // ms de negro antes de explotar
    explosionDuration:  1200,  // ms de la explosión
    compressionDelay:   800,   // ms entre explosión y compresión
    sunAppearDuration:  2000,  // ms del fade-in solar
    hudDelay:           500,   // ms antes de mostrar HUD
  },
  particles: {
    // Partículas de explosión: estrellas que salen disparadas
    explosion: {
      count:         180,
      speedMin:      2.5,
      speedMax:      9.0,
      sizeMin:       1.2,
      sizeMax:       4.5,
      lifespanMin:   60,   // frames
      lifespanMax:   140,
      colors: [
        '#ffffff', '#fff5c0', '#ffdd88',
        '#ffaa33', '#ff7700', '#ff4400',
        '#ff2200', '#cc6600',
      ],
    },
    // Partículas ambientales: estrellas de fondo
    stars: {
      count:  200,
      sizeMin: 0.4,
      sizeMax: 2.2,
      twinkleSpeed: 0.015,
    },
  },
};


/* ══════════════════════════════════════════════════════════ */
/* ── ParticleSystem ──────────────────────────────────────── */
/* ══════════════════════════════════════════════════════════ */
const ParticleSystem = (() => {
  let canvas, ctx;
  let W, H, CX, CY;
  let particles     = [];
  let stars         = [];
  let animFrameId   = null;
  let isRunning     = false;

  /* ── Utilidades internas ── */
  const rand   = (a, b) => Math.random() * (b - a) + a;
  const randInt = (a, b) => Math.floor(rand(a, b));
  const randFrom = arr => arr[randInt(0, arr.length)];

  /* ── Inicialización ── */
  function init() {
    canvas = document.getElementById('cosmos-canvas');
    ctx    = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    _buildStars();
    _startLoop();
  }

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    CX = W / 2;
    CY = H / 2;
  }

  /* ── Estrellas de fondo ── */
  function _buildStars() {
    const cfg = CosmosConfig.particles.stars;
    stars = Array.from({ length: cfg.count }, () => ({
      x:       rand(0, W),
      y:       rand(0, H),
      r:       rand(cfg.sizeMin, cfg.sizeMax),
      alpha:   rand(0.2, 1.0),
      phase:   rand(0, Math.PI * 2),   // fase de parpadeo
      speed:   rand(0.005, cfg.twinkleSpeed),
      visible: false,  // aparecen progresivamente
      appearAt: rand(0, 200), // frame en el que aparecen
    }));
  }

  /* ── Crear ráfaga de partículas de explosión ── */
  function emitExplosion() {
    const cfg = CosmosConfig.particles.explosion;
    for (let i = 0; i < cfg.count; i++) {
      const angle    = rand(0, Math.PI * 2);
      const speed    = rand(cfg.speedMin, cfg.speedMax);
      const lifespan = randInt(cfg.lifespanMin, cfg.lifespanMax);
      particles.push({
        x:       CX,
        y:       CY,
        vx:      Math.cos(angle) * speed,
        vy:      Math.sin(angle) * speed,
        r:       rand(cfg.sizeMin, cfg.sizeMax),
        color:   randFrom(cfg.colors),
        alpha:   rand(0.7, 1.0),
        life:    lifespan,
        maxLife: lifespan,
        // trail: rastro de estela
        trail:   [],
        trailLen: randInt(3, 8),
        // algunas partículas tienen brillo extra
        glow:    Math.random() < 0.3,
      });
    }
  }

  /* ── Emitir partículas de llamarada (post-sol) ── */
  function emitSolarWind(cx, cy, intensity = 1) {
    const count = Math.floor(rand(1, 4) * intensity);
    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(0.5, 2.5);
      particles.push({
        x:       cx + Math.cos(angle) * rand(80, 140),
        y:       cy + Math.sin(angle) * rand(80, 140),
        vx:      Math.cos(angle) * speed,
        vy:      Math.sin(angle) * speed,
        r:       rand(0.8, 2.5),
        color:   randFrom(['#ffee88', '#ffcc44', '#ff9900', '#ff6600']),
        alpha:   rand(0.4, 0.9),
        life:    randInt(30, 80),
        maxLife: 80,
        trail:   [],
        trailLen: 3,
        glow:    true,
      });
    }
  }

  /* ── Loop de render ── */
  let frameCount = 0;
  let solarWindActive = false;

  function _startLoop() {
    isRunning = true;
    function loop() {
      animFrameId = requestAnimationFrame(loop);
      _render();
    }
    loop();
  }

  function _render() {
    // Limpiar con fade para crear estelas
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(0, 0, W, H);

    // Dibujar estrellas de fondo
    _drawStars();

    // Dibujar y actualizar partículas
    _updateParticles();

    // Viento solar continuo tras nacer el sol
    if (solarWindActive && frameCount % 3 === 0) {
      emitSolarWind(CX, CY, 0.5);
    }

    frameCount++;
  }

  function _drawStars() {
    stars.forEach(s => {
      if (frameCount < s.appearAt) return;
      s.visible = true;
      // Parpadeo suave
      s.alpha = 0.4 + 0.5 * Math.sin(frameCount * s.speed + s.phase);
      ctx.save();
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle   = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  function _updateParticles() {
    particles = particles.filter(p => p.life > 0);

    particles.forEach(p => {
      // Física
      p.vx  *= 0.97;   // fricción
      p.vy  *= 0.97;
      p.x   += p.vx;
      p.y   += p.vy;
      p.life--;

      // Guardar posición en la estela
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > p.trailLen) p.trail.shift();

      const t = p.life / p.maxLife; // 1→0 (vida restante normalizada)
      p.alpha = t * 0.95;

      // Dibujar estela
      if (p.trail.length > 1) {
        ctx.save();
        for (let i = 1; i < p.trail.length; i++) {
          const ta = (i / p.trail.length) * p.alpha * 0.5;
          ctx.globalAlpha = ta;
          ctx.strokeStyle = p.color;
          ctx.lineWidth   = p.r * (i / p.trail.length);
          ctx.beginPath();
          ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
          ctx.lineTo(p.trail[i].x, p.trail[i].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Dibujar partícula
      ctx.save();
      ctx.globalAlpha = p.alpha;

      if (p.glow) {
        // Halo de brillo
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
        grad.addColorStop(0, p.color);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  /* ── API pública ── */
  return {
    init,
    emitExplosion,
    activateSolarWind: () => { solarWindActive = true; },
  };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── ExplosionFX ─────────────────────────────────────────── */
/* ══════════════════════════════════════════════════════════ */
const ExplosionFX = (() => {
  const EL = id => document.getElementById(id);

  /* Dispara la animación CSS de un elemento */
  function _animate(el, keyframe, duration, delay = 0, easing = 'ease-out') {
    el.style.animation = `${keyframe} ${duration}ms ${delay}ms ${easing} forwards`;
  }

  /* Activa la secuencia completa de explosión */
  function trigger() {
    return new Promise(resolve => {
      const duration = CosmosConfig.timing.explosionDuration;

      // 1. Flash del núcleo
      _animate(EL('explosion-core'), 'coreBlast', duration * 1.5, 0, 'ease-out');

      // 2. Onda de choque
      _animate(EL('shockwave'), 'shockwaveExpand', duration * 2, 50, 'ease-out');

      // 3. Anillos escalonados
      _animate(EL('explosion-ring-1'), 'ringBlast1', duration * 1.8, 0,   'ease-out');
      _animate(EL('explosion-ring-2'), 'ringBlast2', duration * 2.0, 80,  'ease-out');
      _animate(EL('explosion-ring-3'), 'ringBlast3', duration * 2.2, 160, 'ease-out');

      // 4. Emitir partículas desde canvas
      ParticleSystem.emitExplosion();

      // Resolver al finalizar la fase de explosión
      setTimeout(resolve, duration * 2.2 + CosmosConfig.timing.compressionDelay);
    });
  }

  function reset() {
    ['explosion-core', 'shockwave', 'explosion-ring-1',
     'explosion-ring-2', 'explosion-ring-3'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.animation = '';
    });
  }

  return { trigger, reset };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── SunFX ───────────────────────────────────────────────── */
/* ══════════════════════════════════════════════════════════ */
const SunFX = (() => {
  const sunLayer = document.getElementById('sun-layer');
  const sunBody  = document.getElementById('sun-body');

  /* Hace aparecer el sol con animación de nacimiento */
  function birth() {
    return new Promise(resolve => {
      const duration = CosmosConfig.timing.sunAppearDuration;

      // Mostrar capa y animar entrada
      sunLayer.style.opacity  = '1';
      sunBody.style.animation =
        `sunBorn ${duration}ms cubic-bezier(0.22, 1, 0.36, 1) forwards, ` +
        `sunPulse 3.5s ${duration}ms ease-in-out infinite`;

      // Activar viento solar en canvas
      setTimeout(() => {
        ParticleSystem.activateSolarWind();
      }, duration * 0.6);

      setTimeout(resolve, duration);
    });
  }

  return { birth };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── HUD ─────────────────────────────────────────────────── */
/* Indicador narrativo de estado de escena                   */
/* ══════════════════════════════════════════════════════════ */
const HUD = (() => {
  const hud    = document.getElementById('scene-hud');
  const status = document.getElementById('scene-status');

  function show() {
    hud.classList.add('visible');
  }

  function setState(text) {
    status.style.opacity = '0';
    setTimeout(() => {
      status.textContent  = text;
      status.style.opacity = '1';
    }, 300);
  }

  return { show, setState };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── SceneDirector ───────────────────────────────────────── */
/* Orquesta el timeline completo de la Escena I.             */
/* Para añadir escenas: crear módulo FX y enlazarlo aquí.    */
/* ══════════════════════════════════════════════════════════ */
const SceneDirector = (() => {

  async function playSceneI() {
    const T = CosmosConfig.timing;

    /* === ACTO 1: EL VACÍO === */
    HUD.show();
    HUD.setState('VOID');

    // Pausa dramática en negro
    await _wait(T.voidDuration);

    /* === ACTO 2: LA EXPLOSIÓN === */
    HUD.setState('SINGULARITY BREACH');
    await ExplosionFX.trigger();

    /* === ACTO 3: EL SOL === */
    HUD.setState('STELLAR FORMATION');
    await SunFX.birth();

    /* === ESTADO FINAL: SOL VIVO === */
    HUD.setState('STAR BORN');

    // Escena I completa — punto de expansión para Escena II
    _onSceneComplete();
  }

  /* Callback para encadenar la siguiente escena */
  function _onSceneComplete() {
    // TODO (Escena II): SceneDirector.playSceneII();
    console.log('[SceneDirector] Escena I completada. Lista para Escena II.');
  }

  /* Utilidad: promise con setTimeout */
  function _wait(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  return { playSceneI };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── PUNTO DE ENTRADA ────────────────────────────────────── */
/* ══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  // 1. Iniciar motor de partículas
  ParticleSystem.init();

  // 2. Lanzar Escena I
  SceneDirector.playSceneI();
});
/* ═══════════════════════════════════════
   AUDIO CINEMATOGRÁFICO
   ═══════════════════════════════════════ */

window.addEventListener('click', () => {

  const audio = document.getElementById('space-audio');

  if (audio && audio.paused) {

    audio.volume = 0.35;

    audio.play().catch(err => {
      console.log('Audio bloqueado:', err);
    });

  }

}, { once: true });