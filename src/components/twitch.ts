import type { MapPins } from '../map/pins';
import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import { catalog } from '../catalog';
import { inferPrefecture } from '../twitch-location';
import { initializeLiveMap } from './live-map';
import './twitch.css';

interface Stream {
    live: true;
    title: string;
    category: string;
    startedAt: string;
    viewers: number;
    rtirl?: { available: boolean; prefecture: string | null };
}

export function initializeTwitch(pins: MapPins, leaveMap: () => void) {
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
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let stream: Stream | undefined;
    let region: string | undefined;
    let triggerElement: HTMLElement | undefined;
    let removePin: (() => void) | undefined;
    let stopPosition: (() => void) | undefined;
    const liveMap = initializeLiveMap(leaveMap, updateClock);
    let clock: number | undefined;
    let closeTimer: number;

    function duration() {
        if (!stream) return;
        const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(stream.startedAt)) / 1000));
        const formatted = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
            .map(value => String(value).padStart(2, '0')).join(':');
        byId('stream-duration').textContent = formatted;
        byId('live-duration').textContent = formatted;
    }

    function updateClock() {
        clearInterval(clock);
        if (!stream || (!panel.matches(':popover-open') && !liveMap.active())) return;
        duration();
        clock = window.setInterval(duration, 1000);
    }

    function open(trigger: HTMLElement) {
        if (!stream) return;
        triggerElement = trigger;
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
        updateClock();
    }
    preview.onload = () => { preview.hidden = false; };
    preview.onerror = () => { preview.hidden = true; };
    panel.addEventListener('toggle', () => {
        if (panel.matches(':popover-open')) return;
        triggerElement = undefined;
        stopPosition?.();
        updateClock();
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
        document.body.classList.toggle('streaming', !!next);
        link.classList.toggle('on-air', !!next);
        link.href = panel.querySelector('a')!.href = 'https://www.twitch.tv/' + channel;
        link.setAttribute('aria-label', next ? 'Twitch · ' + channel + ' в эфире' : 'Twitch');
        // A public fix outside the known polygons must not be replaced by a title guess.
        const rtirl = channel === 'jeckon' && next?.rtirl?.available === true;
        liveMap.update(rtirl ? next : undefined);
        const key = next?.rtirl?.prefecture;
        const id = rtirl ? (key && catalog.has(key) ? key : undefined) : next && inferPrefecture(next.title);
        if (id !== region) {
            const animate = rtirl && pin.dataset.source === 'rtirl' && !pin.hidden && !reduced.matches;
            const previous = animate ? pin.getBoundingClientRect() : undefined;
            pin.getAnimations().forEach(animation => animation.cancel());
            removePin?.();
            region = id;
            removePin = id ? pins.attach(id, pin, true) : undefined;
            if (previous && !pin.hidden) {
                const current = pin.getBoundingClientRect();
                pin.animate([
                    { translate: `${previous.x - current.x}px ${previous.y - current.y}px` },
                    { translate: '0px 0px' },
                ], { duration: 420, easing: 'ease-in-out' });
            }
            if (next && pin.hidden && triggerElement === pin && panel.matches(':popover-open')) open(link);
        }
        const place = id && catalog.get(id)?.name;
        const source = rtirl ? 'По данным RTIRL' : 'По названию эфира';
        const location = place ? source + ' · ' + place : '';
        byId('stream-location').textContent = location;
        if (place) {
            pin.dataset.source = rtirl ? 'rtirl' : 'title';
            pin.setAttribute('aria-label', 'Эфир Twitch · ' + location);
        } else {
            delete pin.dataset.source;
            pin.removeAttribute('aria-label');
        }
        if (!next) {
            panel.hidePopover();
            return;
        }
        byId('stream-label').textContent = demo ? 'ДЕМО · В ЭФИРЕ' : channel + ' · В ЭФИРЕ';
        byId('stream-title').textContent = next.title;
        byId('stream-details').textContent = [next.category, 'Смотрят ' + next.viewers.toLocaleString('ru')].filter(Boolean).join(' · ');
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
