import { initializeMap } from './map/map';
import { playIntro } from './effects/intro';
import { initializeSeasons } from './effects/seasons';
import { initializeExplorer } from './components/explorer';
import { initializeTwitch } from './components/twitch';
import { initializeReleases } from './components/new-releases';
import { createPins } from './map/pins';

const map = initializeMap();
initializeExplorer(map);
const pins = createPins();
const discoveries = initializeReleases(pins, map.select);
if (!location.hash) playIntro(discoveries);
initializeSeasons();
initializeTwitch(pins);

// Torii click: show inline label briefly then fade
const torii = document.getElementById('torii');
const toriiLabel = torii ? torii.querySelector('.torii-label') : null;
if (torii && toriiLabel) {
    torii.addEventListener('click', () => {
        toriiLabel.classList.add('show');
        setTimeout(() => toriiLabel.classList.remove('show'), 2000);
    });
}

// Stamp image click: show friendly text briefly then fade
const stampWrap = document.querySelector('.stamp-wrap');
const stampImg = stampWrap ? stampWrap.querySelector('.title-under .title-icon') : null;
const stampMsg = stampWrap ? stampWrap.querySelector('.stamp-label') : null;
if (stampImg && stampMsg) {
    stampImg.addEventListener('click', () => {
        stampMsg.classList.add('show');
        setTimeout(() => stampMsg.classList.remove('show'), 2000);
    });
}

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
