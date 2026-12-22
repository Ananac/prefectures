import { initializeMap } from './map/map';
import { arrow, autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import { initializeStrongZero } from './effects/strong-zero';
import { playIntro } from './effects/intro';
import { initializeSeasons } from './effects/seasons';
import { initializeExplorer } from './components/explorer';
import { initializeTwitch } from './components/twitch';
import { initializeReleases } from './components/new-releases';
import { createPins } from './map/pins';

const map = initializeMap();
const explorer = initializeExplorer(map);
const pins = createPins();
const discoveries = initializeReleases(pins, map.select);
if (!location.hash) playIntro(discoveries);
initializeSeasons();
initializeTwitch(pins, () => {
    explorer.pause();
    map.close();
});
initializeStrongZero();

// Torii click: show inline label briefly then fade
const torii = document.getElementById('torii');
const toriiLabel = torii ? torii.querySelector('.torii-label') : null;
if (torii && toriiLabel) {
    torii.addEventListener('click', () => {
        toriiLabel.classList.add('show');
        setTimeout(() => toriiLabel.classList.remove('show'), 2000);
    });
}

const stamp = document.querySelector<HTMLElement>('.stamp-wrap')!;
const greeting = stamp.querySelector<HTMLElement>('.stamp-label')!;
const tail = stamp.querySelector<HTMLElement>('.stamp-tail')!;
let hideGreeting: number;
let stopPositioning: (() => void) | undefined;
stamp.addEventListener('click', () => {
    clearTimeout(hideGreeting);
    stopPositioning ??= autoUpdate(stamp, greeting, async () => {
        const { x, y, placement, middlewareData } = await computePosition(stamp, greeting, {
            placement: 'right',
            middleware: [offset(12), flip({ fallbackPlacements: ['left', 'bottom-end'], padding: 8 }),
                shift({ padding: 8 }), arrow({ element: tail, padding: 12 })],
        });
        greeting.style.left = x + 'px';
        greeting.style.top = y + 'px';
        greeting.dataset.side = placement;
        const point = middlewareData.arrow;
        tail.style.left = point?.x == null ? '' : point.x + 'px';
        tail.style.top = point?.y == null ? '' : point.y + 'px';
        greeting.classList.add('show');
    });
    hideGreeting = window.setTimeout(() => {
        greeting.classList.remove('show');
        stopPositioning?.();
        stopPositioning = undefined;
    }, 2400);
});

// Make the videos counter redirect to YouTube channel on click
const videoCounter = document.getElementById('video-count');
const channelUrl = 'https://www.youtube.com/@Tjeckon/videos';
if (videoCounter) {
    videoCounter.style.cursor = 'pointer';
    videoCounter.title = 'Открыть канал на YouTube';
    videoCounter.addEventListener('click', () => {
        window.open(channelUrl, '_blank', 'noopener');
    });
}
