(() => {
  const flight = document.getElementById('christmasFlight');
  const trail = document.getElementById('christmasFlightTrail');
  const trailLayer = document.getElementById('christmasFlightLayer');
  const toggle = document.getElementById('christmasFlightToggle');
  const atlas = document.getElementById('world');
  if (!flight || !atlas) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches;
  let inView = false;
  let elapsed = 0;
  let pausedRotation = null;
  const labels = {
    en: {pause:"Pause Santa’s flight",play:"Play Santa’s flight"},
    de: {pause:'Weihnachtsmann-Flug pausieren',play:'Weihnachtsmann-Flug starten'},
    fr: {pause:'Mettre le vol du Père Noël en pause',play:'Lancer le vol du Père Noël'},
    es: {pause:'Pausar el vuelo de Papá Noel',play:'Iniciar el vuelo de Papá Noel'}
  };

  const updateToggle = () => {
    if (!toggle) return;
    const language = window.TST_I18N?.getLanguage?.() || document.documentElement.lang || 'en';
    const text = labels[language] || labels.en;
    toggle.textContent = paused ? text.play : text.pause;
    toggle.setAttribute('aria-pressed', String(paused));
    flight.dataset.paused = String(paused);
  };
  toggle?.addEventListener('click', () => { paused = !paused; updateToggle(); });
  motion.addEventListener('change', event => { paused = event.matches; updateToggle(); });
  window.addEventListener('tst:languagechange', updateToggle);
  document.addEventListener('DOMContentLoaded', updateToggle);
  updateToggle();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; }, {rootMargin:'80px'}).observe(atlas);
  } else {
    inView = true;
  }

  // Use the Earth renderer's rotation and camera, so the sleigh passes behind it.
  const point = (angle, rotation, size, scale) => {
    const radius = 1.23;
    const x = radius * Math.sin(angle);
    const y = radius * Math.cos(angle) * .38;
    const z = radius * Math.cos(angle) * Math.sqrt(1 - .38 * .38);
    const px = rotation[0]*x + rotation[3]*y + rotation[6]*z;
    const py = rotation[1]*x + rotation[4]*y + rotation[7]*z;
    const pz = rotation[2]*x + rotation[5]*y + rotation[8]*z;
    const cameraZ = 3.05 - pz;
    const sx = size.width / 2 + px / cameraZ * scale;
    const sy = size.height / 2 - py / cameraZ * scale;
    const earthRadius = scale / Math.sqrt(3.05 * 3.05 - 1);
    const distance = Math.hypot(sx - size.width / 2, sy - size.height / 2);
    return {x:sx,y:sy,z:pz,visible:pz >= 0 || distance > earthRadius + 8};
  };

  window.TST_CHRISTMAS_FLIGHT = {
    render({dt,rot,size,scale,dragging}) {
      if (paused) {
        if (!pausedRotation) pausedRotation = Array.from(rot);
        rot = pausedRotation;
      } else {
        pausedRotation = null;
      }
      if (!paused && inView && !document.hidden && !dragging) elapsed += dt;
      const angle = .72 + elapsed / 48000 * Math.PI * 2;
      const p = point(angle,rot,size,scale);
      const next = point(angle + .015,rot,size,scale);
      const dx = next.x - p.x;
      const dy = next.y - p.y;
      const tilt = Math.max(-24, Math.min(24, Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI));
      const depth = Math.max(.72, Math.min(1.04, .86 + p.z * .14));
      flight.style.transform = `translate3d(${p.x}px,${p.y}px,0) translate(-50%,-50%) rotate(${tilt}deg) scale(${depth}) scaleX(${dx < 0 ? -1 : 1})`;
      flight.style.opacity = p.visible ? '.94' : '0';
      flight.dataset.flight = paused ? 'paused' : 'playing';

      if (trail && trailLayer) {
        trailLayer.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
        let path = '';
        let penDown = false;
        for (let i = 0; i <= 18; i++) {
          const tail = point(angle - .40 + i * .02,rot,size,scale);
          if (!tail.visible) { penDown = false; continue; }
          path += `${penDown ? 'L' : 'M'}${tail.x.toFixed(1)} ${tail.y.toFixed(1)} `;
          penDown = true;
        }
        trail.setAttribute('d',path);
      }
    }
  };

  // Keep the same quiet orbit when a device displays the static Earth instead.
  document.addEventListener('DOMContentLoaded', () => {
    const shell = document.getElementById('earth3dShell');
    const stage = document.getElementById('earth3dStage');
    const fallback = document.getElementById('earthFallback');
    if (!shell?.classList.contains('no-webgl') || !stage || !fallback) return;
    const rot = [1,0,0,0,1,0,0,0,1];
    let size;
    let scale;
    const resizeFallback = () => {
      size = {width:stage.clientWidth,height:stage.clientHeight};
      scale = fallback.clientWidth / 2 * Math.sqrt(3.05 * 3.05 - 1);
    };
    resizeFallback();
    if ('ResizeObserver' in window) new ResizeObserver(resizeFallback).observe(stage);
    else window.addEventListener('resize',resizeFallback,{passive:true});
    let lastTime = performance.now();
    const renderFallback = time => {
      const dt = Math.min(50,time - lastTime);
      lastTime = time;
      window.TST_CHRISTMAS_FLIGHT.render({dt,rot,size,scale,dragging:false});
      requestAnimationFrame(renderFallback);
    };
    requestAnimationFrame(renderFallback);
  });
})();
