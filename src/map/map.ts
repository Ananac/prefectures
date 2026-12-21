import { catalog, type Prefecture } from '../catalog';
import { createPopup, hideTooltip, showTooltip } from '../components/overlays';
import { initializeZoom } from './zoom';
import mapSource from '../../japan-map-real.svg?raw';
import './prefectures.css';

export function initializeMap() {
    const doc = new DOMParser().parseFromString(mapSource, 'image/svg+xml');
    const svg = document.importNode(doc.querySelector('svg')!, true);
    svg.querySelectorAll('title').forEach(title => title.remove());
    const layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    layer.append(svg.querySelector('.svg-map')!);
    svg.append(layer);
    svg.setAttribute('aria-label', 'Префектуры Японии');
    document.getElementById('japan-map')!.append(svg);

    const areas = new Map<string, SVGGElement>();
    let places = catalog;
    const popup = createPopup(id => {
        if (location.hash === '#' + id) history.replaceState(null, '', location.pathname + location.search);
    });
    const zoom = initializeZoom(svg, layer, () => {
        hideTooltip();
        popup.close(false);
    });

    function select(id: string, link = true, random = false) {
        const area = areas.get(id);
        const place = places.get(id);
        if (!area || !place) return;
        if (area.classList.contains('selected')) {
            popup.close();
            return;
        }
        const initial = zoom.current();
        const videos = [...place.videos];
        if (random) {
            const index = Math.floor(Math.random() * videos.length);
            videos.unshift(...videos.splice(index, 1));
        }
        popup.open(area, { ...place, videos }, top => zoom.focus(area, top), () => zoom.move(initial));
        if (link && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    }

    for (const area of layer.querySelectorAll<SVGGElement>('.prefecture')) {
        const id = Array.from(area.classList).find(key => catalog.has(key));
        if (!id) continue;
        areas.set(id, area);
        area.id = id;
        area.addEventListener('pointermove', event => {
            if (event.pointerType !== 'touch' && !event.buttons && !popup.isOpen()) {
                showTooltip(event, places.get(id)!);
            }
        });
        area.addEventListener('pointerleave', hideTooltip);
        area.setAttribute('role', 'button');
        area.setAttribute('aria-label', catalog.get(id)!.name);
        area.setAttribute('aria-haspopup', 'dialog');
        area.setAttribute('aria-expanded', 'false');

        const activate = () => {
            if (!area.classList.contains('excluded')) select(id);
        };
        area.addEventListener('click', activate);
        area.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activate();
            }
        });
    }

    function render(next: Map<string, Prefecture>, visible: Set<string>, density = false, latest: string[] = []) {
        places = next;
        hideTooltip();
        for (const [id, area] of areas) {
            const count = places.get(id)!.videos.length;
            const included = visible.has(id);
            area.classList.toggle('has-video', count > 0);
            area.classList.toggle('excluded', !included);
            area.classList.toggle('latest', latest.includes(id));
            area.setAttribute('tabindex', included ? '0' : '-1');
            area.setAttribute('aria-disabled', String(!included));
            area.dataset.level = density && count ? String(Math.min(4, count)) : '';
        }
    }
    render(catalog, new Set(catalog.keys()));
    return { render, select, close: popup.close, overview: zoom.overview };
}
