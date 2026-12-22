import veins from '../art/kintsugi.svg?raw';
import type { Scene } from './seasons';

// Use the same paths, scale and opposite corners as the two CSS backgrounds.
export function createLiveEffects(ctx: CanvasRenderingContext2D): Scene {
    const svg = new DOMParser().parseFromString(veins, 'image/svg+xml');
    const paths = [...svg.querySelectorAll('path')].map(path => ({
        shape: new Path2D(path.getAttribute('d')!),
        stroke: Number(path.getAttribute('stroke-width')),
    }));
    const corners = [{ start: 0.5 }, { start: 3.5 }];
    let strength = 0, elapsed = 0;
    let width = 0, height = 0, scale = 1;

    function pulse(progress: number, opposite: boolean) {
        ctx.save();
        if (opposite) {
            ctx.translate(width, height);
            ctx.rotate(Math.PI);
        }
        ctx.scale(scale, scale);
        // Sweep a narrow band across the diagonal fracture and its branches.
        const x = -110 + progress * 570;
        const light = ctx.createLinearGradient(x - 64, 414 - x, x + 64, 286 - x);
        light.addColorStop(0, '#a874ff00');
        light.addColorStop(.32, '#c195ffa0');
        light.addColorStop(.52, '#ffedb7e6');
        light.addColorStop(.72, '#e3b27570');
        light.addColorStop(1, '#efba7700');
        ctx.fillStyle = ctx.strokeStyle = light;
        ctx.shadowColor = '#c28cff';
        ctx.shadowBlur = 6;
        for (const { shape, stroke } of paths) {
            if (stroke) {
                ctx.lineWidth = stroke;
                ctx.stroke(shape);
            } else ctx.fill(shape);
        }
        ctx.restore();
    }

    return {
        resize(w, h) {
            width = w;
            height = h;
            scale = Math.min(w * .32, h * .5) / 500;
        },
        draw(_time, delta) {
            const online = document.body.classList.contains('streaming');
            strength = Math.max(0, Math.min(1, strength + (online ? delta : -delta) / 2));
            if (!strength) return;
            elapsed += delta;
            ctx.save();
            ctx.globalAlpha = strength;
            corners.forEach((corner, index) => {
                const progress = (elapsed - corner.start) / 2.7;
                if (progress >= 1) corner.start += 5 + Math.random() * 5;
                else if (progress >= 0) pulse(progress, index === 1);
            });
            ctx.restore();
        },
    };
}
