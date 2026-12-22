import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import { catalog } from '../catalog';
import { inferPrefecture } from '../twitch-location';
import './twitch.css';

interface Stream {
    live: true;
    title: string;
    category: string;
    startedAt: string;
    viewers: number;
}

// Find a point inside a broad strip of land, even for groups with distant islands.
function anchor(area: SVGGElement) {
    let width = 0;
    let best = new DOMPoint();
    for (const shape of area.querySelectorAll<SVGGeometryElement>('polygon,path')) {
        const box = shape.getBBox();
        const dx = box.width / 32;
        for (let row = 0; row < 32; row++) {
            const y = box.y + (row + .5) * box.height / 32;
            let run = 0;
            for (let col = 0; col < 32; col++) {
                const x = box.x + (col + .5) * dx;
                run = shape.isPointInFill(new DOMPoint(x, y)) ? run + dx : 0;
                if (run > width) {
                    width = run;
                    best = new DOMPoint(x - (run - dx) / 2, y);
                }
            }
        }
    }
    return best;
}

function attachPin(area: SVGGElement, pin: HTMLButtonElement) {
    const point = anchor(area);
    const wrapper = pin.parentElement!;
    const svg = area.ownerSVGElement!;
    const timeline = document.getElementById('timeline')!;
    const update = () => {
        const rect = wrapper.getBoundingClientRect();
        const { x, y } = point.matrixTransform(area.getScreenCTM()!);
        pin.hidden = !timeline.hidden || area.classList.contains('excluded') ||
            x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
        area.classList.toggle('on-air', !pin.hidden);
        pin.style.left = Math.max(30, Math.min(rect.width - 30, x - rect.left)) + 'px';
        pin.style.top = Math.max(34, y - rect.top) + 'px';
    };
    const observer = new MutationObserver(update);
    observer.observe(svg, { subtree: true, attributes: true, attributeFilter: ['transform', 'aria-disabled'] });
    observer.observe(timeline, { attributes: true, attributeFilter: ['hidden'] });
    const resize = new ResizeObserver(update);
    resize.observe(svg);
    update();
    return () => {
        resize.disconnect();
        observer.disconnect();
        area.classList.remove('on-air');
        pin.hidden = true;
    };
}

export function initializeTwitch() {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const mode = local && new URLSearchParams(location.search).get('twitch');
    const demo = mode === 'live';
    const testChannel = mode === 'robcdee';
    const endpoint = import.meta.env.VITE_TWITCH_STATUS_URL ||
        'https://prefectures-twitch.6ananas9.workers.dev/twitch/status';

    const byId = (id: string) => document.getElementById(id)!;
    const link = byId('twitch') as HTMLAnchorElement;
    let channel = 'jeckon';
    const pin = byId('live-pin') as HTMLButtonElement;
    const panel = byId('stream');
    const preview = byId('stream-preview') as HTMLImageElement;
    const mobile = matchMedia('(max-width: 48rem), (pointer: coarse)');
    let stream: Stream | undefined;
    let region: string | undefined;
    let removePin: (() => void) | undefined;
    let stopPosition: (() => void) | undefined;
    let clock: number;
    let closeTimer: number;

    function duration() {
        if (!stream) return;
        const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(stream.startedAt)) / 1000));
        byId('stream-duration').textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
            .map(value => String(value).padStart(2, '0')).join(':');
    }

    function open(trigger: HTMLElement) {
        if (!stream) return;
        clearTimeout(closeTimer);
        panel.showPopover();
        stopPosition?.();
        stopPosition = autoUpdate(trigger, panel, async () => {
            if (mobile.matches) {
                panel.style.left = panel.style.top = '';
                return;
            }
            const { x, y } = await computePosition(trigger, panel, {
                strategy: 'fixed', placement: 'right', middleware: [offset(12), flip(), shift({ padding: 10 })],
            });
            panel.style.left = x + 'px';
            panel.style.top = y + 'px';
        });
        if (!demo) preview.src = 'https://static-cdn.jtvnw.net/previews-ttv/live_user_' + channel + '-640x360.jpg?v=' + Math.floor(Date.now() / 60000);
        clearInterval(clock);
        duration();
        clock = window.setInterval(duration, 1000);
    }
    preview.onload = () => { preview.hidden = false; };
    preview.onerror = () => { preview.hidden = true; };
    panel.addEventListener('toggle', () => {
        if (panel.matches(':popover-open')) return;
        stopPosition?.();
        clearInterval(clock);
    });

    const buttons: HTMLElement[] = [link, pin];
    for (const button of buttons) {
        button.addEventListener('click', event => {
            if (!stream || event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            open(button);
        });
        button.addEventListener('pointerenter', event => {
            if (event.pointerType === 'mouse' && !mobile.matches) open(button);
        });
    }
    panel.onpointerenter = () => clearTimeout(closeTimer);
    for (const element of [link, pin, panel]) {
        element.onpointerleave = event => {
            if (event.pointerType === 'mouse' && !mobile.matches && !panel.matches(':focus-within')) {
                closeTimer = window.setTimeout(() => panel.hidePopover(), 300);
            }
        };
    }

    function render(next?: Stream) {
        stream = next;
        link.classList.toggle('on-air', !!next);
        link.href = panel.querySelector('a')!.href = 'https://www.twitch.tv/' + channel;
        link.setAttribute('aria-label', next ? 'Twitch · ' + channel + ' в эфире' : 'Twitch');
        const id = next && inferPrefecture(next.title);
        if (id !== region) {
            removePin?.();
            region = id;
            removePin = id ? attachPin(document.querySelector<SVGGElement>('#japan-map #' + id)!, pin) : undefined;
        }
        if (!next) {
            panel.hidePopover();
            return;
        }
        const place = id && catalog.get(id)?.name;
        if (place) pin.setAttribute('aria-label', 'Эфир Twitch · ' + place);
        byId('stream-label').textContent = demo ? 'ДЕМО · В ЭФИРЕ' : channel + ' · В ЭФИРЕ';
        byId('stream-title').textContent = next.title;
        byId('stream-details').textContent = [next.category, 'Смотрят ' + next.viewers.toLocaleString('ru')].filter(Boolean).join(' · ');
        byId('stream-location').textContent = place ? 'По названию эфира · ' + place : '';
    }

    if (demo) {
        channel = 'robcdee';
        render({ live: true, title: "Santa cycling day 4! | Today's goal is Kyoto! | !yt !vpn !esim !map", category: 'Just Chatting', viewers: 3020,
            startedAt: new Date(Date.now() - 6140000).toISOString() });
        return;
    }
    async function load() {
        if (testChannel) {
            channel = 'robcdee';
            return (await import('../robcdee-test')).robcdeeStatus();
        }
        const response = await fetch(endpoint, { signal: AbortSignal.timeout(12000), credentials: 'omit' });
        if (!response.ok) throw new Error('Twitch unavailable');
        const data = await response.json();
        channel = data.channel === 'robcdee' ? 'robcdee' : 'jeckon';
        return data;
    }
    let timer: number;
    let pending = false;
    async function refresh() {
        clearTimeout(timer);
        if (document.hidden || pending) return;
        pending = true;
        try {
            const data = await load();
            render(data.live === true && typeof data.title === 'string' && typeof data.category === 'string' &&
                Number.isInteger(data.viewers) && Number.isFinite(Date.parse(data.startedAt)) ? data : undefined);
        } catch {
            render();
        } finally {
            pending = false;
            if (!document.hidden) timer = window.setTimeout(refresh, 60000);
        }
    }
    document.addEventListener('visibilitychange', refresh);
    void refresh();
}
