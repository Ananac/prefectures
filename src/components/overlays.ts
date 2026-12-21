import type { Prefecture } from '../catalog';
import { getMapTransform } from '../map/zoom';

const tooltip = document.getElementById('tooltip')!;
const object = document.getElementById('japan-map-object')!;

// Mouse coordinates come from the embedded SVG viewport before zoom.
function viewportPoint(event: MouseEvent) {
    const bounds = object.getBoundingClientRect();
    const scale = getMapTransform().a;
    return {
        x: bounds.left + event.clientX * scale,
        y: bounds.top + event.clientY * scale
    };
}

function calculatePopupPosition(x: number, y: number, popup: HTMLElement) {
    const visualViewport = window.visualViewport || {
        width: window.innerWidth,
        height: window.innerHeight,
        offsetLeft: 0,
        offsetTop: 0,
        scale: 1
    };

    const margin = 8;
    const gap = 10;

    // Apply zoom-aware max dimensions
    const maxWidth = Math.min(300, visualViewport.width - margin * 2);
    const rail = document.querySelector<HTMLElement>('.sns-rail')!;
    const bottom = visualViewport.offsetTop + visualViewport.height;
    const availableBottom = getComputedStyle(rail).position === 'fixed'
        ? Math.min(bottom, rail.getBoundingClientRect().top)
        : bottom;
    const vh = availableBottom - visualViewport.offsetTop;
    const maxHeight = vh - margin * 2;
    popup.style.maxWidth = `${maxWidth}px`;
    popup.style.maxHeight = `${maxHeight}px`;
    popup.style.overflowY = 'auto';

    // Measure popup size
    popup.style.visibility = 'hidden';
    popup.style.left = '0px';
    popup.style.top = '0px';
    const card = popup.getBoundingClientRect();
    popup.style.visibility = '';

    const vw = visualViewport.width;
    const offsetX = visualViewport.offsetLeft || 0;
    const offsetY = visualViewport.offsetTop || 0;

    // Try placements: right, left, below, above
    const candidates = [
        { left: x + gap, top: y - card.height / 2 },
        { left: x - card.width - gap, top: y - card.height / 2 },
        { left: x - card.width / 2, top: y + gap },
        { left: x - card.width / 2, top: y - card.height - gap }
    ];

    let chosen = { left: x + gap, top: y + gap };
    for (const c of candidates) {
        const fitsHoriz = c.left >= (offsetX + margin) && (c.left + card.width) <= (offsetX + vw - margin);
        const fitsVert = c.top >= (offsetY + margin) && (c.top + card.height) <= (offsetY + vh - margin);
        if (fitsHoriz && fitsVert) {
            chosen = c;
            break;
        }
    }

    // Fallback to viewport-centered if nothing fits
    const nothingFits = (
        (chosen.left < (offsetX + margin) || (chosen.left + card.width) > (offsetX + vw - margin)) ||
        (chosen.top < (offsetY + margin) || (chosen.top + card.height) > (offsetY + vh - margin))
    );
    if (nothingFits) {
        chosen.left = offsetX + (vw - card.width) / 2;
        chosen.top = offsetY + (vh - card.height) / 2;
    }

    // Final clamping
    const left = Math.min(
        Math.max(offsetX + margin, chosen.left),
        Math.max(offsetX + margin, offsetX + vw - card.width - margin)
    );
    const top = Math.min(
        Math.max(offsetY + margin, chosen.top),
        Math.max(offsetY + margin, offsetY + vh - card.height - margin)
    );

    popup.style.left = `${left}px`;
    popup.style.top = `${top}px`;
}

let closePopup: (() => void) | undefined;

export function showPopup(event: MouseEvent, data: Prefecture, svgDoc: Document) {
    closePopup?.();
    hideTooltip();
    const popup = document.createElement('div');
    popup.className = 'prefecture-popup';
    popup.innerHTML = `<div class="header" style="display:flex;align-items:center;gap:0.5rem;">
        <div class="title"></div>
        <button class="close" aria-label="Закрыть">×</button>
    </div><div class="content previews"></div>`;
    popup.querySelector('.title')!.textContent = data.name;
    const previews = popup.querySelector('.previews')!;
    for (const { id, title } of data.videos) {
        const link = document.createElement('a');
        link.className = 'preview';
        link.href = `https://www.youtube.com/watch?v=${id}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', title);
        const image = document.createElement('img');
        image.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        image.alt = title;
        const caption = document.createElement('span');
        caption.className = 'preview-title';
        caption.textContent = title;
        link.append(image, caption);
        previews.append(link);
    }
    document.body.append(popup);
    const controller = new AbortController();
    const { signal } = controller;
    // Keep the selected point relative to the map across orientation changes.
    const fractionX = event.clientX / object.clientWidth;
    const fractionY = event.clientY / object.clientHeight;
    const position = () => {
        const bounds = object.getBoundingClientRect();
        calculatePopupPosition(
            bounds.left + fractionX * bounds.width,
            bounds.top + fractionY * bounds.height,
            popup
        );
    };
    position();
    // Late fonts and preview images can change the card after the first layout.
    const observer = new ResizeObserver(position);
    observer.observe(popup);
    observer.observe(object);
    window.addEventListener('resize', position, { signal });
    window.visualViewport?.addEventListener('resize', position, { signal });
    window.visualViewport?.addEventListener('scroll', position, { signal });
    const close = () => {
        observer.disconnect();
        controller.abort();
        popup.remove();
        closePopup = undefined;
    };
    closePopup = close;
    popup.querySelector('.close')!.addEventListener('click', close, { signal });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') close();
    }, { signal });
    document.addEventListener('click', e => {
        if (!e.composedPath().includes(popup)) close();
    }, { signal, capture: true });
    svgDoc.addEventListener('click', close, { signal, capture: true });
}

export function showTooltip(e: MouseEvent, data: Prefecture) {
    const name = document.createElement('strong');
    name.textContent = data.name;
    const subtitle = document.createElement('span');
    subtitle.style.cssText = 'color:#4b5563;font-size:0.8rem';
    subtitle.textContent = data.videos.length ? `${data.videos.length} видео` : 'Пока нет видео';
    tooltip.replaceChildren(name, document.createElement('br'), subtitle);
    tooltip.classList.add('active');
    moveTooltip(e);
}

export function moveTooltip(e: MouseEvent) {
    const { x, y } = viewportPoint(e);
    const offset = 6;
    let left = x + offset;
    let top = y + offset;
    // Keep tooltip within viewport bounds
    const rect = tooltip.getBoundingClientRect();
    const margin = 6;
    if (left + rect.width > window.innerWidth - margin) left = x - rect.width - offset;
    if (top + rect.height > window.innerHeight - margin) top = y - rect.height - offset;
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
}

export function hideTooltip() {
    tooltip.classList.remove('active');
}
