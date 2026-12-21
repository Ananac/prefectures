type Point = { x: number; y: number };
type Spark = Point & {
    vx: number; vy: number; color: string; alpha: number; decay: number; r: number;
};
type Firework = Point & {
    vy: number; targetY: number; color: string; trail: Point[]; sparks: Spark[] | null;
};

export function startFireworks(reducedMotion: MediaQueryList) {
    const fw2d = document.createElement('canvas');
    fw2d.style.position = 'fixed';
    fw2d.style.top = '0';
    fw2d.style.left = '0';
    fw2d.style.zIndex = '0';
    fw2d.style.pointerEvents = 'none';
    document.body.insertBefore(fw2d, document.body.firstChild);

    function resizeCanvas() {
      fw2d.width  = window.innerWidth;
      fw2d.height = window.innerHeight;
      fw2d.style.width  = window.innerWidth  + 'px';
      fw2d.style.height = window.innerHeight + 'px';
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const ctx = fw2d.getContext('2d')!;

    const FW_COLORS = [
      '#FF3333', '#FF7700', '#FFDD00', '#44DDFF',
      '#FF44BB', '#88FF44', '#FF88FF', '#FFFFAA',
      '#FF4455', '#FFAA00',
    ];

    const fireworks: Firework[] = [];
    let nextLaunch = performance.now() + 800;

    function launchFirework() {
      const color = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      const x = Math.random() < 0.5
        ? window.innerWidth * (0.02 + Math.random() * 0.18)
        : window.innerWidth * (0.80 + Math.random() * 0.18);
      const targetY = window.innerHeight * (0.04 + Math.random() * 0.44);
      const vy = (5 + Math.random() * 4) * 0.8;

      fireworks.push({
        x, y: window.innerHeight + 10,
        targetY, color, vy,
        trail: [],
        sparks: null,
      });
    }

    function explode(fw: Firework) {
      const n = 80 + Math.floor(Math.random() * 40);
      const hasRing = Math.random() < 0.70;
      const ringColor = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
      fw.sparks = [];
      for (let i = 0; i < n; i++) {
        const isRing = hasRing && i % 3 === 0;
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.25;
        const speed = isRing
          ? (1.2 + Math.random() * 1.8) * 0.8
          : (2.2 + Math.random() * 3.8) * 0.8;
        fw.sparks.push({
          x: fw.x, y: fw.targetY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: isRing ? ringColor : fw.color,
          alpha: 1.0,
          decay: (0.009 + Math.random() * 0.007) * 0.8,
          r: 1.8 + Math.random() * 2.2,
        });
      }
      fw.trail = [];
    }

    function drawGlowCircle(x: number, y: number, r: number, color: string, alpha: number) {
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r * 2.5);
      grad.addColorStop(0,   hexAlpha(color, alpha));
      grad.addColorStop(0.4, hexAlpha(color, alpha * 0.55));
      grad.addColorStop(1,   hexAlpha(color, 0));
      ctx.beginPath();
      ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    function hexAlpha(hex: string, a: number) {
      const r = parseInt(hex.slice(1,3),16);
      const g = parseInt(hex.slice(3,5),16);
      const b = parseInt(hex.slice(5,7),16);
      return `rgba(${r},${g},${b},${a.toFixed(3)})`;
    }

    let last = performance.now();

    function frame(now: number) {
      if (!fw2d.isConnected) return;
      const dt = Math.min((now - last) / 16.67, 3); // delta in ~frames, capped
      last = now;

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      if (now >= nextLaunch) {
        launchFirework();
        nextLaunch = now + 200 + Math.random() * 1800;
      }

      for (let i = fireworks.length - 1; i >= 0; i--) {
        const fw = fireworks[i];

        if (!fw.sparks) {
          // Rising
          fw.y -= fw.vy * dt;
          fw.trail.push({ x: fw.x, y: fw.y });
          if (fw.trail.length > 16) fw.trail.shift();

          // Draw trail
          for (let t = 1; t < fw.trail.length; t++) {
            const a = (t / fw.trail.length) * 0.55;
            ctx.beginPath();
            ctx.strokeStyle = hexAlpha(fw.color, a);
            ctx.lineWidth = 1.5;
            ctx.moveTo(fw.trail[t-1].x, fw.trail[t-1].y);
            ctx.lineTo(fw.trail[t].x,   fw.trail[t].y);
            ctx.stroke();
          }
          // Rocket head
          drawGlowCircle(fw.x, fw.y, 3, fw.color, 0.95);

          if (fw.y <= fw.targetY) explode(fw);

        } else {
          // Exploded sparks
          let alive = 0;
          for (const sp of fw.sparks) {
            if (sp.alpha <= 0) continue;
            alive++;
            sp.vx *= 0.978;
            sp.vy *= 0.978;
            sp.vy += 0.044 * dt;
            sp.x  += sp.vx * dt;
            sp.y  += sp.vy * dt;
            sp.alpha -= sp.decay * dt;
            drawGlowCircle(sp.x, sp.y, sp.r, sp.color, Math.max(0, sp.alpha));
          }
          if (alive === 0) fireworks.splice(i, 1);
        }
      }

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);

    reducedMotion.addEventListener('change', () => {
      window.removeEventListener('resize', resizeCanvas);
      fw2d.remove();
    }, { once: true });
}
