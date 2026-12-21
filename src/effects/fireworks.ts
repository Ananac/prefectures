import type { Scene } from './seasons';

const colors = ['#ff6a7d', '#ffb656', '#77dcff', '#f6a1ff', '#ffe7ab'];

function glow(color: string) {
    const image = document.createElement('canvas');
    image.width = image.height = 32;
    const brush = image.getContext('2d')!;
    const gradient = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(0.2, color);
    gradient.addColorStop(0.5, color + '55');
    gradient.addColorStop(1, color + '00');
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 32, 32);
    return image;
}

interface Spark {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    image: HTMLCanvasElement;
}

export function createFireworks(ctx: CanvasRenderingContext2D): Scene {
    const images = colors.map(glow);
    let width = 0, height = 0;
    let nextLaunch = 0.45;
    const rockets: { x: number; y: number; target: number; speed: number; color: number }[] = [];
    const sparks: Spark[] = [];

    function burst(x: number, y: number, color: number) {
        const count = width < 700 ? 42 : 80;
        const ring = Math.random() < 0.5;
        const radius = Math.min(width * 0.32, height * 0.24, 230);
        for (let i = 0; i < count; i++) {
            const angle = i * 2 * Math.PI / count;
            const speed = radius * (ring ? (i % 2 ? 1.2 : 0.7) : 0.45 + Math.random());
            sparks.push({
                x, y, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle),
                life: 1.1 + Math.random() * 0.8,
                image: images[(color + (i % 3 === 0 ? 1 : 0)) % images.length],
            });
        }
    }

    return {
        resize(w, h) {
            width = w;
            height = h;
            sparks.length = rockets.length = 0;
        },
        draw(time, dt) {
            if (time >= nextLaunch) {
                const inset = 0.06 + Math.random() * 0.14;
                rockets.push({
                    x: width * (Math.random() < 0.5 ? inset : 1 - inset),
                    y: height, target: height * (width < 700
                        ? 0.03 + Math.random() * 0.05
                        : 0.1 + Math.random() * 0.32),
                    speed: height * (0.65 + Math.random() * 0.3),
                    color: Math.floor(Math.random() * images.length),
                });
                nextLaunch = time + 1.1 + Math.random() * 1.4;
            }

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (let i = rockets.length - 1; i >= 0; i--) {
                const rocket = rockets[i];
                rocket.y -= rocket.speed * dt;
                for (let j = 0; j < 12; j++) {
                    ctx.globalAlpha = 0.8 * (1 - j / 12);
                    ctx.drawImage(images[rocket.color], rocket.x - 4, rocket.y + j * 4, 8, 8);
                }
                if (rocket.y <= rocket.target) {
                    burst(rocket.x, rocket.target, rocket.color);
                    rockets.splice(i, 1);
                }
            }

            const drag = Math.exp(-1.35 * dt);
            for (let i = sparks.length - 1; i >= 0; i--) {
                const spark = sparks[i];
                spark.life -= dt;
                if (spark.life <= 0) {
                    sparks.splice(i, 1);
                    continue;
                }
                const { x, y } = spark;
                spark.vx *= drag;
                spark.vy = spark.vy * drag + 64 * dt;
                spark.x += spark.vx * dt;
                spark.y += spark.vy * dt;
                ctx.globalAlpha = Math.min(0.8, spark.life * spark.life);
                ctx.drawImage(spark.image, spark.x - 5, spark.y - 5, 10, 10);
                ctx.globalAlpha *= 0.35;
                ctx.drawImage(spark.image, x - 4, y - 4, 8, 8);
            }
            ctx.restore();
        },
    };
}
