import { autoUpdate, computePosition, flip, offset, shift, type ReferenceElement } from '@floating-ui/dom';
import { releaseDate, type Prefecture } from '../catalog';
import { isNewRelease } from './new-releases';

const tooltip = document.getElementById('tooltip')!;
const sheet = matchMedia('(max-width: 48rem), (max-height: 30rem) and (pointer: coarse)');

async function position(reference: ReferenceElement, element: HTMLElement) {
    const { x, y } = await computePosition(reference, element, {
        strategy: 'fixed',
        placement: 'right',
        middleware: [offset(12), flip({ padding: 10 }), shift({ padding: 10, crossAxis: true })],
    });
    if (element.classList.contains('sheet')) return;
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
}

let hovered: Prefecture | undefined;

export function showTooltip(event: PointerEvent, data: Prefecture) {
    if (hovered !== data) {
        hovered = data;
        const name = document.createElement('strong');
        name.textContent = data.name;
        const subtitle = document.createElement('span');
        subtitle.textContent = data.videos.length ? `${data.videos.length} видео` : 'Пока нет видео';
        tooltip.replaceChildren(name, subtitle);
        tooltip.classList.add('active');
    }
    const { clientX, clientY } = event;
    void position({ getBoundingClientRect: () => new DOMRect(clientX, clientY, 0, 0) }, tooltip);
}

export function hideTooltip() {
    hovered = undefined;
    tooltip.classList.remove('active');
}

function renderVideos(popup: HTMLDialogElement, data: Prefecture) {
    popup.querySelector('h2')!.textContent = data.name;
    popup.querySelector('.visit-stamp')!.toggleAttribute('hidden', !data.videos.length);
    popup.querySelector('.place-details')!.textContent = [data.ja, data.en, data.region].join(' · ');
    const previews = popup.querySelector('.previews')!;
    previews.replaceChildren();
    if (!data.videos.length) previews.textContent = 'Пока нет выпусков';
    for (const { id, title, publishedAt } of data.videos) {
        const link = document.createElement('a');
        link.className = 'preview';
        link.classList.toggle('is-new', isNewRelease(id));
        link.href = `https://www.youtube.com/watch?v=${id}`;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.setAttribute('aria-label', title);
        const image = document.createElement('img');
        image.addEventListener('error', () => { image.hidden = true; });
        image.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        image.alt = '';
        const caption = document.createElement('span');
        caption.className = 'preview-title';
        caption.textContent = title;
        const date = document.createElement('time');
        date.dateTime = publishedAt;
        date.textContent = releaseDate.format(new Date(publishedAt));
        caption.append(date);
        link.append(image, caption);
        previews.append(link);
    }
    previews.scrollTop = 0;
}

export function createPopup(onClose: (id: string) => void) {
    const popup = document.querySelector<HTMLDialogElement>('.prefecture-popup')!;
    const header = popup.querySelector<HTMLElement>('.popup-header')!;
    let active: SVGGElement | undefined;
    let stopPositioning: (() => void) | undefined;
    let restore: (() => void) | undefined;
    let swipeStart: number | undefined;

    function close(returnToMap = true) {
        if (!active) return;
        stopPositioning?.();
        stopPositioning = undefined;
        active.classList.remove('selected');
        active.setAttribute('aria-expanded', 'false');
        popup.close();
        if (returnToMap) restore?.();
        restore = undefined;
        onClose(active.id);
        active = undefined;
        swipeStart = undefined;
    }

    popup.querySelector('button')!.addEventListener('click', () => close());
    popup.addEventListener('cancel', event => {
        event.preventDefault();
        close();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && active) {
            event.preventDefault();
            close();
        }
    });
    document.addEventListener('click', event => {
        const target = event.target;
        if (!active || !(target instanceof Element)) return;
        if (target === popup || !target.closest('.prefecture-popup, .prefecture, .map-zoom-controls, .map-tools, .explorer')) close();
    });

    header.addEventListener('pointerdown', event => {
        if (!sheet.matches || !event.isPrimary || (event.target as Element).closest('button')) return;
        swipeStart = event.clientY;
        header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointerup', event => {
        if (swipeStart !== undefined && event.clientY - swipeStart > 48) close();
        swipeStart = undefined;
    });
    header.addEventListener('pointercancel', () => { swipeStart = undefined; });
    // A swipe on the handle must not start a browser fling that consumes the next tap.
    header.addEventListener('touchmove', event => {
        if (swipeStart !== undefined && event.cancelable) event.preventDefault();
    }, { passive: false });

    function open(region: SVGGElement, data: Prefecture, focus: (top: number) => void, reset: () => void) {
        close(false);
        active = region;
        hideTooltip();
        region.classList.add('selected');
        region.setAttribute('aria-expanded', 'true');
        renderVideos(popup, data);

        let stop: (() => void) | undefined;
        function center() {
            focus(popup.offsetTop);
        }
        function layout() {
            stop?.();
            stop = undefined;
            popup.close();
            popup.style.removeProperty('left');
            popup.style.removeProperty('top');
            popup.classList.toggle('sheet', sheet.matches);
            if (sheet.matches) {
                restore = reset;
                popup.showModal();
                center();
            } else {
                restore?.();
                restore = undefined;
                popup.show();
                stop = autoUpdate(region, popup, () => void position(region, popup), { animationFrame: true });
            }
        }
        layout();
        const observer = new ResizeObserver(() => {
            if (sheet.matches) center();
        });
        observer.observe(popup);
        observer.observe(region.ownerSVGElement!);
        sheet.addEventListener('change', layout);
        stopPositioning = () => {
            observer.disconnect();
            sheet.removeEventListener('change', layout);
            stop?.();
        };
    }

    return { open, close, isOpen: () => !!active };
}
