import './strong-zero.css';

function fireworks(x: number, y: number) {
    const burst = document.createElement('div');
    burst.className = 'zero-burst';
    burst.setAttribute('aria-hidden', 'true');
    document.body.append(burst);
    const radius = Math.min(innerWidth * .55, innerHeight * .55, 420);
    for (let i = 0; i < 40; i++) {
        const piece = document.createElement('i');
        const spark = i % 2 === 0;
        if (spark) piece.className = 'spark';
        burst.append(piece);
        const angle = i * Math.PI / 20;
        const speed = radius * (.65 + Math.random() * .65);
        const spin = (Math.random() - .5) * 16;
        const frames = Array.from({ length: 25 }, (_, step) => {
            const t = step / 24;
            const travel = speed * t * (2 - t);
            const dx = Math.cos(angle) * travel;
            const dy = Math.sin(angle) * travel + (spark ? 0 : radius * t * (1.3 * t - .55));
            const rotation = spark ? angle + Math.PI / 2 : spin * t;
            return {
                transform: `translate(${x + dx}px,${y + dy}px) translate(-50%,-50%) rotate(${rotation}rad) scale(${1 - .55 * t})`,
                opacity: Math.min(1, (1 - t) * 4),
            };
        });
        piece.animate(frames, { duration: spark ? 520 : 1350, fill: 'forwards' });
    }
    window.setTimeout(() => burst.remove(), 1400);
}

export function initializeStrongZero() {
    const preview = ['localhost', '127.0.0.1'].includes(location.hostname)
        && new URLSearchParams(location.search).get('zero') === '1';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const main = document.querySelector('main')!;
    const map = main.querySelector('.map-wrapper')!;
    const stats = main.querySelector('.info-panel')!;
    const lane = document.createElement('div');
    const can = document.createElement('button');
    can.type = 'button';
    can.className = 'zero-can';
    can.ariaLabel = 'Поймать Strong Zero';
    lane.append(can);
    let timer: number;
    let flight: Animation | undefined;

    function schedule() {
        clearTimeout(timer);
        flight?.cancel();
        flight = undefined;
        lane.remove();
        if (reduced.matches || document.hidden) {
            document.querySelector('.zero-burst')?.remove();
            return;
        }
        timer = window.setTimeout(launch, preview ? 1500 : 30000 + Math.random() * 90000);
    }

    function launch() {
        const card = map.getBoundingClientRect();
        const panel = stats.getBoundingClientRect();
        const across = panel.bottom <= card.top;
        lane.className = across ? 'zero-flight across' : 'zero-flight';
        // Vertical flights must clear the main stacking context and cross the header.
        if (across) main.prepend(lane);
        else document.body.append(lane);
        const { width, height, top } = lane.getBoundingClientRect();
        const left = Math.random() < .5;
        const side = left && card.left > 140 ? (card.left - 64) / 2
            : width - (width - panel.right > 90 ? (width - panel.right) / 2 : (width - card.right) / 2);
        const gap = (panel.bottom + card.top) / 2 - top;
        const frames = Array.from({ length: 41 }, (_, step) => {
            const t = step / 40;
            const wave = Math.sin(4 * Math.PI * t);
            const x = across ? (left ? t : 1 - t) * (width + 80) - 40
                : side + wave * Math.min(30, side * .2, (width - side) * .2);
            const y = across ? gap + wave * 4 : height + 50 - (height + 100) * t;
            return { transform: `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${wave * 22}deg)` };
        });
        flight = can.animate(frames, { duration: across ? 6000 : 8500 });
        flight.onfinish = schedule;
    }

    can.addEventListener('pointerenter', () => flight?.pause());
    can.addEventListener('pointerleave', () => {
        if (!can.matches(':focus-visible')) flight?.play();
    });
    can.addEventListener('focus', () => flight?.pause());
    can.addEventListener('blur', () => flight?.play());
    can.addEventListener('click', () => {
        const box = can.getBoundingClientRect();
        schedule();
        fireworks(box.x + box.width / 2, box.y + box.height / 2);
    });
    reduced.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('resize', () => { if (flight) schedule(); });
    schedule();
}
