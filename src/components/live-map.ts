import './live-map.css';

interface Broadcast {
    title: string;
    viewers: number;
    category: string;
    startedAt: string;
}

export function initializeLiveMap(leaveMap: () => void, updateClock: () => void) {
    const modes = document.querySelector<HTMLElement>('.map-modes')!;
    const normal = document.getElementById('prefectures-mode')!;
    const live = document.getElementById('rtirl-mode')!;
    const view = document.getElementById('rtirl-view')!;
    const status = view.querySelector('p')!;
    const stats = document.getElementById('live-stats')!;
    const external = document.querySelector<HTMLAnchorElement>('#rtirl-link')!;
    const title = document.getElementById('live-title')!;
    let session: string | undefined;
    let timeout: number;

    function switchTo(showLive: boolean) {
        if (showLive === !view.hidden || (showLive && modes.hidden)) return;
        if (showLive) {
            leaveMap();
            const frame = document.createElement('iframe');
            frame.title = 'Карта эфира jeckon на RTIRL';
            frame.referrerPolicy = 'no-referrer';
            frame.sandbox.add('allow-scripts', 'allow-same-origin', 'allow-popups');
            frame.src = external.href;
            status.textContent = 'Загружаем карту RTIRL…';
            status.hidden = false;
            timeout = window.setTimeout(() => {
                status.textContent = 'Карта загружается дольше обычного. Можно открыть RTIRL в новой вкладке.';
            }, 12000);
            frame.onload = () => {
                if (!frame.isConnected) return;
                clearTimeout(timeout);
                status.hidden = true;
            };
            view.append(frame);
        } else {
            clearTimeout(timeout);
            view.querySelector('iframe')?.remove();
        }
        stats.hidden = view.hidden = !showLive;
        normal.setAttribute('aria-pressed', String(!showLive));
        live.setAttribute('aria-pressed', String(showLive));
        updateClock();
    }

    normal.onclick = () => switchTo(false);
    live.onclick = () => switchTo(true);
    window.addEventListener('hashchange', () => switchTo(false), { capture: true });

    return {
        active: () => !view.hidden,
        update(stream?: Broadcast) {
            if (stream?.startedAt !== session) switchTo(false);
            session = stream?.startedAt;
            modes.hidden = !stream;
            if (!stream) return;
            title.textContent = title.title = stream.title;
            document.getElementById('live-category')!.textContent = stream.category;
            document.getElementById('live-viewers')!.textContent = stream.viewers.toLocaleString('ru');
        },
    };
}
