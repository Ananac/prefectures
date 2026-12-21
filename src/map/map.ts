import { catalog } from '../catalog';
import { createPopup, hideTooltip, showTooltip } from '../components/overlays';
import { initializeZoom } from './zoom';
import mapSource from '../../japan-map-real.svg?raw';
import './prefectures.css';

export function initializeMap() {
    const doc = new DOMParser().parseFromString(mapSource, 'image/svg+xml');
    const svg = document.importNode(doc.querySelector('svg')!, true);
    // Native SVG tooltips would overlap the interactive prefecture labels.
    svg.querySelectorAll('title').forEach(title => title.remove());
    const layer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    layer.append(svg.querySelector('.svg-map')!);
    svg.append(layer);
    svg.setAttribute('aria-label', 'Префектуры Японии');
    document.getElementById('japan-map')!.append(svg);

    const popup = createPopup();
    const zoom = initializeZoom(svg, layer, () => {
        hideTooltip();
        popup.close(false);
    });

    for (const region of layer.querySelectorAll<SVGGElement>('.prefecture')) {
        const id = Array.from(region.classList).find(key => catalog.has(key));
        if (!id) continue;
        const data = catalog.get(id)!;
        region.id = id;
        region.addEventListener('pointermove', event => {
            if (event.pointerType !== 'touch' && !event.buttons && !popup.isOpen()) {
                showTooltip(event, data);
            }
        });
        region.addEventListener('pointerleave', hideTooltip);
        if (!data.videos.length) continue;

        region.classList.add('has-video');
        region.setAttribute('role', 'button');
        region.setAttribute('tabindex', '0');
        region.setAttribute('aria-label', data.name);
        region.setAttribute('aria-haspopup', 'dialog');
        region.setAttribute('aria-expanded', 'false');

        const activate = () => {
            if (region.classList.contains('selected')) {
                popup.close();
                return;
            }
            const initial = zoom.current();
            popup.open(region, data, top => zoom.focus(region, top), () => zoom.move(initial));
        };
        region.addEventListener('click', activate);
        region.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                activate();
            }
        });
    }
}
