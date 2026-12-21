import type { Scene, Season } from './seasons';

type Weather = Exclude<Season, 'fireworks'>;
const presets = {
    spring: { area: 34_000, limit: 40, speed: 62, size: 22, colors: ['#ffc2d6', '#ffe1ec', '#fff6fa'] },
    summer: { area: 50_000, limit: 28, speed: -15, size: 25, colors: ['#d8ff82'] },
    autumn: { area: 39_000, limit: 35, speed: 84, size: 32, colors: ['#fd5335', '#ff913a', '#ffd05d'] },
    winter: { area: 16_000, limit: 70, speed: 40, size: 13, colors: ['#edf7ff'] },
};

const petal = 'M19 37 C4 28 5 12 16 4 L20 9 L24 4 C36 11 34 28 19 37Z';
const maple = 'M20 1 L24 14 L35 6 L31 19 L39 17 L33 25 L36 27 L21 30 L20 39 L19 30 L4 27 L7 25 L1 17 L9 19 L5 6 L16 14Z';

// Rasterize each color once. Per-frame drawing only moves and rotates cached sprites.
function texture(season: Weather, color: string) {
    const image = document.createElement('canvas');
    image.width = image.height = 80;
    const brush = image.getContext('2d')!;
    brush.scale(2, 2);
    if (season === 'spring' || season === 'autumn') {
        const leaf = season === 'autumn';
        const gradient = brush.createLinearGradient(0, 0, 34, 36);
        gradient.addColorStop(0, leaf ? '#ffe486' : '#fff');
        gradient.addColorStop(0.5, color);
        gradient.addColorStop(1, leaf ? '#c02716' : '#ed6996');
        brush.fillStyle = gradient;
        brush.fill(new Path2D(leaf ? maple : petal));
        brush.strokeStyle = 'rgba(110,30,30,0.28)';
        brush.stroke(new Path2D(leaf ? 'M20 31V8 M20 28L9 13 M20 28L31 13' : 'M19 35Q23 27 20 17'));
    } else {
        const glow = brush.createRadialGradient(20, 20, 0, 20, 20, 20);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(season === 'summer' ? 0.14 : 0.32, color);
        glow.addColorStop(0.5, color + '40');
        glow.addColorStop(1, color + '00');
        brush.fillStyle = glow;
        brush.fillRect(0, 0, 40, 40);
    }
    return image;
}

export function createParticles(ctx: CanvasRenderingContext2D, season: Weather): Scene {
    const preset = presets[season];
    const images = preset.colors.map(color => texture(season, color));
    const firefly = season === 'summer';
    const snow = season === 'winter';
    const particles = Array.from({ length: preset.limit }, () => ({
        x: Math.random(), y: Math.random(),
        phase: Math.random() * Math.PI * 2,
        rate: 0.6 + Math.random() * 0.8,
        depth: 0.45 + Math.random() * 0.7,
        image: images[Math.floor(Math.random() * images.length)],
    })).sort((a, b) => a.depth - b.depth);
    let width = 0, height = 0, count = 0;

    return {
        resize(w, h) {
            width = w;
            height = h;
            count = Math.min(preset.limit, Math.max(6, Math.round(w * h / preset.area)));
        },
        draw(time, delta) {
            const gust = 14 * Math.sin(time * 0.5) + 7 * Math.sin(time * 1.3);
            ctx.save();
            for (let i = 0; i < count; i++) {
                // Sample across all depth layers even on small screens.
                const p = particles[Math.floor(i * particles.length / count)];
                const phase = time * p.rate + p.phase;
                const sway = Math.sin(phase);
                const speed = preset.speed * p.depth;
                const drift = firefly ? 19 * sway : (gust + 25 * sway) * (snow ? 0.35 : 1);
                p.x = (p.x + drift * delta / (width + 80) + 1) % 1;
                p.y = (p.y + speed * (1 + 0.2 * Math.cos(phase)) * delta / (height + 80) + 1) % 1;
                const size = preset.size * p.depth;
                ctx.save();
                ctx.translate(p.x * (width + 80) - 40, p.y * (height + 80) - 40);
                if (!snow && !firefly) {
                    ctx.rotate(p.phase + sway * 0.85 + time * (p.rate - 1));
                    ctx.scale(0.25 + 0.75 * Math.abs(Math.cos(phase * 1.6)), 1);
                }
                const alpha = firefly ? 0.5 + 0.38 * Math.sin(phase * 2.4) : snow ? 0.62 : 0.55;
                ctx.globalAlpha = alpha * p.depth * Math.min(1, time / 0.9);
                ctx.drawImage(p.image, -size / 2, -size / 2, size, size);
                ctx.restore();
            }
            ctx.restore();
        },
    };
}
