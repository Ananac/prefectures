const seasons = ['spring', 'summer', 'fireworks', 'autumn', 'winter'] as const;
export type Season = typeof seasons[number];

export function getSeason(date: Date, override: string | null): Season {
    const requested = seasons.find(name => name === override);
    if (requested) return requested;
    const monthDay = (date.getMonth() + 1) * 100 + date.getDate();
    if (monthDay >= 715 && monthDay <= 915) return 'fireworks';
    if (monthDay < 301 || monthDay >= 1201) return 'winter';
    if (monthDay < 501) return 'spring';
    return monthDay < 1001 ? 'summer' : 'autumn';
}

export interface Scene {
    resize(width: number, height: number): void;
    draw(seconds: number, delta: number): void;
}

function run(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, scene: Scene, live: Scene) {
    const controller = new AbortController();
    const { signal } = controller;
    let frame = 0;
    let last = 0;
    let seconds = 0;

    function resize() {
        const { innerWidth: width, innerHeight: height } = window;
        // Bound the backing store even on 4K displays and high-DPI phones.
        const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(2_100_000 / (width * height)));
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        scene.resize(width, height);
        live.resize(width, height);
    }

    function tick(now: number) {
        frame = requestAnimationFrame(tick);
        if (now - last < 1000 / 30 - 1) return;
        const delta = last ? Math.min((now - last) / 1000, 0.06) : 0;
        last = now;
        seconds += delta;
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        scene.draw(seconds, delta);
        live.draw(seconds, delta);
    }

    function sync() {
        cancelAnimationFrame(frame);
        last = 0;
        if (!document.hidden) frame = requestAnimationFrame(tick);
    }

    resize();
    document.querySelector('.background-pattern')!.after(canvas);
    window.addEventListener('resize', resize, { signal });
    document.addEventListener('visibilitychange', sync, { signal });
    sync();
    return () => {
        controller.abort();
        cancelAnimationFrame(frame);
        canvas.remove();
    };
}

export function initializeSeasons() {
    const season = getSeason(new Date(), new URLSearchParams(location.search).get('season'));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let stop: (() => void) | undefined;
    let version = 0;

    async function refresh() {
        const request = ++version;
        stop?.();
        stop = undefined;
        if (reduced.matches) return;

        const canvas = document.createElement('canvas');
        canvas.className = 'season';
        canvas.dataset.season = season;
        canvas.setAttribute('aria-hidden', 'true');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scene = season === 'fireworks'
            ? (await import('./fireworks')).createFireworks(ctx)
            : (await import('./particles')).createParticles(ctx, season);
        const { createLiveEffects } = await import('./live');
        if (request === version) stop = run(canvas, ctx, scene, createLiveEffects(ctx));
    }

    function sync() {
        refresh().catch(error => console.warn('Seasonal effect unavailable', error));
    }
    reduced.addEventListener('change', sync);
    sync();
}
