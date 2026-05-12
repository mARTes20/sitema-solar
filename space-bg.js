/* ═══════════════════════════════════════════════════════════
   COSMIC BIRTH · space-bg.js                          [v2]
   Módulo: CosmicBackground
   ───────────────────────────────────────────────────────────
   EXPANSIÓN MODULAR — no modifica script.js ni su API.
   Carga antes de script.js (ver index.html).

   RESPONSABILIDADES:
     · Campo estelar multicapa con parpadeo orgánico
       (estrellas lejanas, medias y cercanas con glow)
     · Polvo interestelar flotante muy tenue
     · Revelado progresivo del cielo estrellado
     · Destellos (glints) en estrellas cercanas brillantes

   CANVASES QUE CONTROLA (z-index propios del CSS):
     #deep-space-canvas  z-index: 0  — tres capas estelares
     #dust-canvas        z-index: 1  — polvo interestelar

   COMPATIBILIDAD:
     · No toca #cosmos-canvas (propiedad de ParticleSystem)
     · No toca el DOM de explosión ni del sol
     · No modifica CosmosConfig (tiene su propia config)
     · Funciona si script.js no está cargado (standalone-safe)

   CÓMO EXPANDIR:
     · Añadir capa estelar → StarField.addLayer(config)
     · Cambiar densidad   → BgConfig.layers[n].count
     · Nueva paleta       → BgConfig.nebulaColors
   ═══════════════════════════════════════════════════════════ */

'use strict';

/* ── BgConfig ────────────────────────────────────────────────
   Configuración exclusiva del fondo cósmico.
   Separada de CosmosConfig para independencia total.
   ─────────────────────────────────────────────────────────── */
const BgConfig = {

  /* Tres capas estelares — de más lejana (0) a más cercana (2) */
  starLayers: [
    {
      name:         'distant',    // estrellas muy lejanas
      count:        320,
      sizeMin:      0.25,
      sizeMax:      0.9,
      alphaMin:     0.15,
      alphaMax:     0.55,
      twinkleSpeed: 0.008,        // parpadeo muy lento
      twinkleMag:   0.25,         // magnitud del parpadeo
      color:        '#cce0ff',    // tinte azulado frío
      glint:        false,        // sin destello en lejanas
      parallaxFactor: 0.0,        // sin parallax
    },
    {
      name:         'mid',        // estrellas de distancia media
      count:        160,
      sizeMin:      0.8,
      sizeMax:      1.8,
      alphaMin:     0.30,
      alphaMax:     0.80,
      twinkleSpeed: 0.014,
      twinkleMag:   0.40,
      color:        '#eef4ff',    // blanco levemente cálido
      glint:        false,
      parallaxFactor: 0.0,
    },
    {
      name:         'near',       // estrellas cercanas brillantes
      count:        45,
      sizeMin:      1.6,
      sizeMax:      3.5,
      alphaMin:     0.55,
      alphaMax:     1.00,
      twinkleSpeed: 0.022,
      twinkleMag:   0.50,
      color:        '#ffffff',    // blanco puro
      glint:        true,         // destellos en cruz
      glintChance:  0.35,         // 35% de tener destello
      parallaxFactor: 0.0,
    },
  ],

  /* Polvo interestelar */
  dust: {
    count:       90,
    sizeMin:     0.6,
    sizeMax:     2.0,
    alphaMin:    0.02,
    alphaMax:    0.10,
    speedMin:    0.03,            // movimiento casi imperceptible
    speedMax:    0.18,
    color:       '#a0b8ff',       // polvo con tinte azulado
  },

  /* Revelado progresivo del campo estelar */
  reveal: {
    durationMs:  4500,            // 4.5s para aparecer desde negro
    delayMs:     200,             // pequeña pausa inicial
  },

  /* Destellos (glints) en estrella cercana */
  glint: {
    durationMin: 1800,            // ms
    durationMax: 4000,
    intervalMin: 3000,            // ms entre destellos de la misma estrella
    intervalMax: 12000,
    size:        8,               // tamaño del elemento div del glint
  },
};


/* ══════════════════════════════════════════════════════════ */
/* ── StarField ───────────────────────────────────────────── */
/* Motor de campo estelar sobre #deep-space-canvas           */
/* ══════════════════════════════════════════════════════════ */
const StarField = (() => {
  let canvas, ctx;
  let W, H;
  let layerData  = [];  // array de arrays de objetos estrella
  let frameCount = 0;
  let revealAlpha = 0;  // 0→1 durante el revelado progresivo
  let revealDone  = false;

  /* Utilidades */
  const rand    = (a, b) => Math.random() * (b - a) + a;
  const randInt = (a, b) => Math.floor(rand(a, b));

  /* ── init: conectar canvas, crear estrellas, arrancar loop ── */
  function init() {
    canvas = document.getElementById('deep-space-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    _resize();
    window.addEventListener('resize', _resize);
    _buildLayers();
    _startReveal();
    _loop();
  }

  function _resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    // Rebuild en resize para redistribuir estrellas
    if (layerData.length) _buildLayers();
  }

  /* ── Construir las tres capas estelares ── */
  function _buildLayers() {
    layerData = BgConfig.starLayers.map(cfg => {
      return Array.from({ length: cfg.count }, () => _createStar(cfg));
    });
  }

  /* ── Crear objeto estrella con propiedades aleatorias ── */
  function _createStar(cfg) {
    const phase = rand(0, Math.PI * 2);
    return {
      x:            rand(0, W),
      y:            rand(0, H),
      r:            rand(cfg.sizeMin, cfg.sizeMax),
      baseAlpha:    rand(cfg.alphaMin, cfg.alphaMax),
      alpha:        0,                        // crece con reveal
      phase,
      twinkleSpeed: rand(cfg.twinkleSpeed * 0.6, cfg.twinkleSpeed * 1.4),
      twinkleMag:   cfg.twinkleMag,
      color:        cfg.color,
      // Destellos: solo en capa 'near' con glint:true
      hasGlint:     cfg.glint && Math.random() < (cfg.glintChance || 0),
      glintActive:  false,
      glintTimer:   rand(BgConfig.glint.intervalMin, BgConfig.glint.intervalMax),
      glintAge:     0,
      glintDur:     rand(BgConfig.glint.durationMin, BgConfig.glint.durationMax),
      // Flag de aparición progresiva
      appearFrame:  randInt(0, 180),          // frame en el que empieza a aparecer
    };
  }

  /* ── Revelado progresivo suave ── */
  function _startReveal() {
    const cfg      = BgConfig.reveal;
    const start    = performance.now() + cfg.delayMs;
    const duration = cfg.durationMs;

    function tick(now) {
      if (revealDone) return;
      const t = Math.max(0, (now - start) / duration);
      revealAlpha = Math.min(1, t);           // 0→1 lineal (CSS fade hace el ease)
      if (t < 1) requestAnimationFrame(tick);
      else revealDone = true;
    }
    requestAnimationFrame(tick);
  }

  /* ── Loop de render ── */
  function _loop() {
    requestAnimationFrame(_loop);
    _render();
  }

  function _render() {
    // Limpiar sin trail (el campo estelar es estático + parpadeo)
    ctx.clearRect(0, 0, W, H);

    if (revealAlpha <= 0) { frameCount++; return; }

    // Dibujar cada capa
    layerData.forEach((stars, layerIdx) => {
      const cfg = BgConfig.starLayers[layerIdx];
      stars.forEach(s => {
        // Aparición escalonada por estrella
        if (frameCount < s.appearFrame) return;

        // Parpadeo orgánico: seno con fase individual
        const twinkle = 1 - s.twinkleMag * 0.5 +
                        s.twinkleMag * 0.5 * Math.sin(frameCount * s.twinkleSpeed + s.phase);

        s.alpha = s.baseAlpha * twinkle * revealAlpha;

        ctx.save();
        ctx.globalAlpha = s.alpha;

        // Estrellas cercanas: glow radial suave
        if (cfg.name === 'near' && s.r > 2) {
          const grd = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r * 4);
          grd.addColorStop(0, 'rgba(255,255,255,0.5)');
          grd.addColorStop(1, 'transparent');
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r * 4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Núcleo de la estrella
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Gestionar destellos en cruz (solo capa near)
        if (s.hasGlint) _updateGlint(s, cfg);
      });
    });

    frameCount++;
  }

  /* ── Destellos: cruz de luz en estrellas brillantes cercanas ── */
  function _updateGlint(star, cfg) {
    // Countdown al próximo destello
    if (!star.glintActive) {
      star.glintTimer -= 16;   // ~1 frame a 60fps
      if (star.glintTimer <= 0) {
        star.glintActive = true;
        star.glintAge    = 0;
        star.glintDur    = rand(BgConfig.glint.durationMin, BgConfig.glint.durationMax);
        star.glintTimer  = rand(BgConfig.glint.intervalMin, BgConfig.glint.intervalMax);
      }
      return;
    }

    // Animar destello en canvas directamente (cruz de luz)
    star.glintAge += 16;
    const t      = star.glintAge / star.glintDur;           // 0→1
    const curve  = Math.sin(t * Math.PI);                   // campana suave
    const size   = BgConfig.glint.size * star.r * 0.8;
    const alpha  = curve * 0.7 * revealAlpha;

    if (alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = alpha;

      // Rayo horizontal
      const gH = ctx.createLinearGradient(star.x - size, star.y, star.x + size, star.y);
      gH.addColorStop(0,   'transparent');
      gH.addColorStop(0.5, '#ffffff');
      gH.addColorStop(1,   'transparent');
      ctx.fillStyle = gH;
      ctx.fillRect(star.x - size, star.y - 0.6, size * 2, 1.2);

      // Rayo vertical
      const gV = ctx.createLinearGradient(star.x, star.y - size, star.x, star.y + size);
      gV.addColorStop(0,   'transparent');
      gV.addColorStop(0.5, '#ffffff');
      gV.addColorStop(1,   'transparent');
      ctx.fillStyle = gV;
      ctx.fillRect(star.x - 0.6, star.y - size, 1.2, size * 2);

      ctx.restore();
    }

    if (star.glintAge >= star.glintDur) {
      star.glintActive = false;
    }
  }

  return { init };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── DustField ───────────────────────────────────────────── */
/* Polvo interestelar flotante sobre #dust-canvas            */
/* ══════════════════════════════════════════════════════════ */
const DustField = (() => {
  let canvas, ctx;
  let W, H;
  let motes = [];         // partículas de polvo
  let active = false;

  const rand = (a, b) => Math.random() * (b - a) + a;

  function init() {
    canvas = document.getElementById('dust-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    _resize();
    window.addEventListener('resize', _resize);
    _buildMotes();

    // El polvo aparece con un delay para no competir con el reveal estelar
    setTimeout(() => {
      active = true;
      _loop();
    }, BgConfig.reveal.delayMs + 1000);
  }

  function _resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    if (motes.length) _buildMotes();
  }

  function _buildMotes() {
    const cfg = BgConfig.dust;
    motes = Array.from({ length: cfg.count }, () => _createMote());
  }

  function _createMote() {
    const cfg   = BgConfig.dust;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(cfg.speedMin, cfg.speedMax);
    return {
      x:     rand(0, W),
      y:     rand(0, H),
      r:     rand(cfg.sizeMin, cfg.sizeMax),
      alpha: rand(cfg.alphaMin, cfg.alphaMax),
      vx:    Math.cos(angle) * speed,
      vy:    Math.sin(angle) * speed,
      color: cfg.color,
      // Oscilación de opacidad independiente
      phase:      rand(0, Math.PI * 2),
      floatSpeed: rand(0.003, 0.008),
    };
  }

  let frame = 0;

  function _loop() {
    requestAnimationFrame(_loop);
    if (!active) return;
    _render();
  }

  function _render() {
    // Limpieza con fade muy suave para microsestelas
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, 0, W, H);

    motes.forEach(m => {
      // Movimiento
      m.x += m.vx;
      m.y += m.vy;

      // Wrap-around: si sale de pantalla, reaparece al otro lado
      if (m.x < -5)  m.x = W + 5;
      if (m.x > W+5) m.x = -5;
      if (m.y < -5)  m.y = H + 5;
      if (m.y > H+5) m.y = -5;

      // Oscilación de opacidad (respiración)
      const breathe = 0.6 + 0.4 * Math.sin(frame * m.floatSpeed + m.phase);
      const a = m.alpha * breathe;

      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle   = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    frame++;
  }

  return { init };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── CosmicBackground · API pública ─────────────────────── */
/* Punto de entrada único del módulo space-bg.js             */
/* ══════════════════════════════════════════════════════════ */
const CosmicBackground = (() => {

  function init() {
    StarField.init();
    DustField.init();
  }

  return { init };
})();


/* ══════════════════════════════════════════════════════════ */
/* ── ARRANQUE AUTOMÁTICO ─────────────────────────────────── */
/* Se ejecuta al cargar space-bg.js, antes que script.js.    */
/* DOMContentLoaded garantiza que los canvas existen ya.     */
/* ══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  CosmicBackground.init();
});
