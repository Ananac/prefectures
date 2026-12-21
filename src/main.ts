import { initializeMap } from './map/map';
import { updateStatistics } from './components/statistics';
import { playIntro } from './effects/intro';
import { startSeason } from './effects/seasons';

initializeMap();
updateStatistics();
playIntro();
startSeason().catch(error => console.warn('Seasonal effect unavailable', error));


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
