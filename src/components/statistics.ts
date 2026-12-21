import { statistics } from '../catalog';

export function updateStatistics() {
    const videoCountElement = document.getElementById('video-count');
    if (videoCountElement) {
        animateNumber(videoCountElement, 0, statistics.totalVideos, 1000);
    }
    const el = document.getElementById('prefecture-count');
    // Keep this span numeric only to avoid duplicate word labels in UI
    if (el) animateNumber(el, 0, statistics.totalPrefectures, 1000);
    // Update separate word label if present, ensuring correct plural (e.g., 25 → "префектур")
    const wordEl = document.getElementById('prefecture-word');
    if (wordEl) wordEl.textContent = ruPluralize(statistics.totalPrefectures, ['префектура','префектуры','префектур']);
}

// Animate number counter
function animateNumber(element: HTMLElement, start: number, end: number, duration: number) {
    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;

    const timer = setInterval(() => {
        current += increment;
        if (current >= end) {
            current = end;
            clearInterval(timer);
        }
        const value = Math.floor(current);
        element.textContent = String(value);
    }, 16);
}

// Russian pluralization helper: one/few/many
function ruPluralize(n: number, forms: string[]) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return forms[0];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
    return forms[2];
}
