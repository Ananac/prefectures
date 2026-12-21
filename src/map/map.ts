import { catalog } from '../catalog';
import { initializeZoomControls } from './zoom';
import { showPopup, showTooltip, hideTooltip, moveTooltip } from '../components/overlays';
import mapStyles from './prefectures.css?raw';

export function initializeMap() {
    const object = document.querySelector<HTMLObjectElement>('#japan-map-object')!;

    function attach() {
        const doc = object.contentDocument;
        const svg = doc?.querySelector('svg');
        if (!doc || !svg) return;

        const style = doc.createElementNS(svg.namespaceURI, 'style');
        style.textContent = mapStyles;
        svg.append(style);

        for (const region of svg.querySelectorAll<SVGGElement>('.prefecture')) {
            const id = Array.from(region.classList).find(key => catalog.has(key));
            if (!id) continue;
            const data = catalog.get(id)!;
            const visited = data.videos.length > 0;

            region.id = id;
            region.dataset.name = data.name;
            region.classList.toggle('has-video', visited);
            region.style.cursor = visited ? 'pointer' : 'default';
            if (visited) {
                region.setAttribute('fill', '#FFE8E8');
                region.setAttribute('stroke', '#C1121F');
                region.addEventListener('click', event => {
                    event.preventDefault();
                    showPopup(event, data, doc);
                });
            }
            region.addEventListener('mouseenter', event => {
                region.classList.add('hovered');
                showTooltip(event, data);
            });
            region.addEventListener('mousemove', moveTooltip);
            region.addEventListener('mouseleave', () => {
                region.classList.remove('hovered');
                hideTooltip();
            });
        }
        initializeZoomControls(object, svg);
    }

    if (object.contentDocument?.querySelector('svg') && object.contentDocument.readyState === 'complete') {
        attach();
    } else {
        object.addEventListener('load', attach, { once: true });
    }
}
