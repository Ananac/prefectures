import { catalog, releases } from '../catalog';
import type { MapPins } from '../map/pins';
import { recentReleases, week } from '../recent';
import './new-releases.css';

const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const preview = local && new URLSearchParams(location.search).get('new');
const demo = preview === '1' ? releases.at(-1)?.id :
    preview === 'first' ? '0iIAZG6CSyI' : preview === 'pair' ? '3vPj0tZAM3Q' : undefined;
const recent = recentReleases(releases, Date.now(), demo);
const active = new Set(recent.map(({ video }) => video.id));

export function isNewRelease(id: string) {
    return active.has(id) && document.getElementById('timeline')!.hidden === true;
}

export function initializeReleases(pins: MapPins, select: (id: string) => void) {
    const discoveries = new Set<string>();
    const wrapper = document.querySelector<HTMLElement>('.map-wrapper')!;
    const notice = document.querySelector<HTMLElement>('#release-notice')!;
    const marked = new Set<string>();
    const storageKey = 'prefectures.seenReleases';
    let seen: string[] = [];
    try {
        const value = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
        if (Array.isArray(value)) seen = value;
    } catch { /* Storage is optional. */ }

    for (const { video } of recent) {
        const cleanups: (() => void)[] = [];
        for (const id of video.prefectures) {
            if (marked.has(id)) continue;
            marked.add(id);
            const button = document.createElement('button');
            button.className = 'new-pin';
            button.dataset.place = id;
            button.type = 'button';
            button.textContent = 'NEW';
            button.setAttribute('aria-label', 'Новый выпуск · ' + catalog.get(id)!.name);
            button.onclick = event => {
                event.stopPropagation();
                select(id);
            };
            wrapper.append(button);
            const detach = pins.attach(id, button);
            cleanups.push(() => { detach(); button.remove(); });
        }
        if (!demo) window.setTimeout(() => {
            active.delete(video.id);
            cleanups.forEach(remove => remove());
            document.querySelectorAll('.preview.is-new').forEach(link => {
                if (link.getAttribute('href')?.endsWith(video.id)) link.classList.remove('is-new');
            });
        }, Date.parse(video.publishedAt) + week - Date.now());
    }

    const unseen = recent.filter(({ video }) => demo || !seen.includes(video.id));
    if (!unseen.length || location.hash) return discoveries;
    const { video, first } = unseen[0];
    for (const id of first) {
        discoveries.add(id);
        wrapper.querySelector(`[data-place="${id}"]`)?.classList.add('first-visit');
    }
    const locationNames = video.prefectures.map(id => catalog.get(id)!.name).join(' · ');
    notice.querySelector('strong')!.textContent = (first.length ? 'Впервые на карте' : 'Новый выпуск') + ' · ' + locationNames;
    notice.querySelector('p')!.textContent = video.title;
    const image = notice.querySelector('img')!;
    image.onerror = () => { image.hidden = true; };
    image.src = 'https://i.ytimg.com/vi/' + video.id + '/mqdefault.jpg';
    notice.querySelector<HTMLAnchorElement>('.release-watch')!.href = 'https://www.youtube.com/watch?v=' + video.id;
    notice.querySelector<HTMLAnchorElement>('.release-map')!.href = '#' + (first[0] ?? video.prefectures[0]);
    notice.hidden = false;
    if (!demo) {
        try { localStorage.setItem(storageKey, JSON.stringify([...seen, video.id].slice(-50))); }
        catch { /* Private browsing may block storage. */ }
    }

    const controller = new AbortController();
    const { signal } = controller;
    let timer: number;
    function dismiss() {
        clearTimeout(timer);
        notice.hidden = true;
        controller.abort();
    }
    function scheduleDismiss() {
        clearTimeout(timer);
        if (!document.hidden && !notice.matches(':hover, :focus-within')) {
            timer = window.setTimeout(dismiss, 12000);
        }
    }
    for (const event of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) {
        notice.addEventListener(event, scheduleDismiss, { signal });
    }
    document.addEventListener('visibilitychange', scheduleDismiss, { signal });
    scheduleDismiss();
    notice.addEventListener('click', e => {
        if ((e.target as Element).closest('button,a')) dismiss();
    }, { signal });
    document.addEventListener('pointerdown', e => {
        if (!notice.contains(e.target as Node)) dismiss();
    }, { capture: true, signal });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' || (!notice.contains(e.target as Node) && ['Enter', ' '].includes(e.key))) dismiss();
    }, { signal });
    window.addEventListener('hashchange', dismiss, { signal });
    return discoveries;
}
