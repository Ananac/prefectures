import { catalog, releaseDate, releases } from '../catalog';
import { matches, modes, regions, search, snapshot, summarize, type Mode } from '../explore';
import type { initializeMap } from '../map/map';
import { updateStatistics } from './statistics';
import './explorer.css';

const byId = (id: string) => document.getElementById(id)!;

export function initializeExplorer(map: ReturnType<typeof initializeMap>) {
    const dialog = document.querySelector<HTMLDialogElement>('.explorer')!;
    const tools = document.querySelector<HTMLElement>('.tool-row')!;
    const input = document.querySelector<HTMLInputElement>('#search')!;
    const clear = byId('clear-filters');
    const random = document.querySelector<HTMLButtonElement>('#random-trip')!;
    let mode: Mode = 'all';
    let region = '';
    let visible = new Set(catalog.keys());
    let candidates: string[] = [];
    let restoreRegionView: (() => void) | undefined;

    function apply(next: Mode, group: string) {
        if (group && !region) restoreRegionView = map.overview();
        if (!group && region) {
            restoreRegionView?.();
            restoreRegionView = undefined;
        }
        mode = next;
        region = group;
        const entries = [...catalog].filter(([, place]) => matches(place, mode, region));
        visible = new Set(entries.map(([id]) => id));
        candidates = entries.filter(([, place]) => place.videos.length).map(([id]) => id);
        random.disabled = !candidates.length;
        clear.hidden = !region && mode === 'all';
        clear.textContent = [region, mode !== 'all' ? modes[mode] : ''].filter(Boolean).join(' · ')
            + ` (${entries.length}) ×`;
        clear.title = 'Сбросить фильтры';
        map.render(catalog, visible, mode === 'density');
        const places = [...catalog.values()].filter(place => !region || region === place.region);
        updateStatistics(1, summarize(places), places.length);
    }
    apply('all', '');
    clear.onclick = () => {
        map.close();
        apply('all', '');
    };

    function showPane(searching: boolean) {
        map.close();
        byId('explorer-title').textContent = searching ? 'Поиск префектуры' : 'Фильтры и регионы';
        byId('search-pane').hidden = !searching;
        byId('filter-pane').hidden = searching;
        dialog.showModal();
        if (searching) input.focus();
    }
    dialog.querySelector('button')!.onclick = () => dialog.close();
    dialog.addEventListener('click', event => {
        if (event.target === dialog) dialog.close();
    });

    function renderResults() {
        const results = byId('results');
        const found = search(input.value);
        results.replaceChildren();
        if (!found.length) results.textContent = 'Ничего не найдено';
        for (const [id, place] of found) {
            const item = document.createElement('button');
            item.innerHTML = '<span></span><small></small>';
            item.firstElementChild!.textContent = place.name + ' · ' + place.ja;
            item.lastElementChild!.textContent = place.videos.length ? place.videos.length + ' видео' : 'Нет видео';
            item.onclick = () => {
                dialog.close();
                if (!visible.has(id)) apply('all', '');
                map.select(id);
            };
            results.append(item);
        }
        results.scrollTop = 0;
    }
    byId('search-open').onclick = () => {
        input.value = '';
        renderResults();
        showPane(true);
    };
    input.oninput = renderResults;
    input.onkeydown = event => {
        if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            document.querySelector<HTMLButtonElement>('#results button')?.click();
        }
    };

    let draft: Mode;
    let group: string;
    function renderFilters() {
        function option(parent: HTMLElement, text: string, selected: boolean, choose: () => void) {
            const button = document.createElement('button');
            button.textContent = text;
            button.setAttribute('aria-pressed', String(selected));
            button.onclick = () => {
                choose();
                renderFilters();
                parent.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true });
            };
            parent.append(button);
            return button;
        }
        const buttons = byId('modes');
        buttons.replaceChildren();
        for (const key of Object.keys(modes) as Mode[]) {
            option(buttons, modes[key], key === draft, () => { draft = key; });
        }
        byId('legend').hidden = draft !== 'density';
        const list = byId('regions');
        list.replaceChildren();
        option(list, 'Вся Япония', !group, () => { group = ''; });
        for (const { name, size, totalVideos, totalPrefectures } of regions) {
            const button = option(list, name, name === group, () => { group = name; });
            const summary = document.createElement('small');
            summary.textContent = `${totalPrefectures} из ${size} · ${totalVideos} видео`;
            button.append(summary);
        }
        const count = [...catalog.values()].filter(p => matches(p, draft, group)).length;
        const applyButton = document.querySelector<HTMLButtonElement>('#apply-filters')!;
        applyButton.disabled = !count;
        applyButton.textContent = count ? `Показать (${count})` : 'Нет совпадений';
    }
    function editFilters(next: Mode, name: string) {
        draft = next;
        group = name;
        renderFilters();
    }
    byId('filters-open').onclick = () => {
        editFilters(mode, region);
        showPane(false);
    };
    byId('reset-filters').onclick = () => editFilters('all', '');
    byId('apply-filters').onclick = () => {
        dialog.close();
        apply(draft, group);
    };
    random.onclick = () => {
        map.close();
        map.select(candidates[Math.floor(Math.random() * candidates.length)], true, true);
    };

    const timeline = byId('timeline');
    const allIds = new Set(catalog.keys());
    const slider = document.querySelector<HTMLInputElement>('#release')!;
    const play = byId('play');
    const releaseLink = document.querySelector<HTMLAnchorElement>('#release-link')!;
    slider.max = String(releases.length);
    let timer: number | undefined;
    let restoreView: (() => void) | undefined;
    function pause() {
        clearInterval(timer);
        timer = undefined;
        play.textContent = '▶';
        play.setAttribute('aria-label', 'Воспроизвести');
    }
    function seek(step: number) {
        map.close();
        slider.value = String(step);
        const current = releases[step - 1];
        const date = releaseDate.format(new Date(current.publishedAt));
        const names = current.prefectures.map(id => catalog.get(id)!.name).join(', ');
        byId('release-date').textContent = date;
        slider.setAttribute('aria-valuetext', `${step} из ${releases.length}, ${date}, ${names}`);
        releaseLink.textContent = `${names} ↗`;
        releaseLink.title = current.title;
        releaseLink.href = 'https://www.youtube.com/watch?v=' + current.id;
        const past = snapshot(step);
        updateStatistics(1, past.statistics);
        map.render(past.catalog, allIds, false, current.prefectures);
        if (step === releases.length) pause();
    }
    byId('history-open').onclick = () => {
        map.close();
        clear.hidden = tools.hidden = true;
        timeline.hidden = false;
        restoreView = map.overview();
        seek(1);
        play.focus({ preventScroll: true });
    };
    slider.oninput = () => {
        pause();
        seek(slider.valueAsNumber);
    };
    play.onclick = () => {
        if (timer !== undefined) return pause();
        if (slider.valueAsNumber === releases.length) seek(1);
        play.textContent = 'Ⅱ';
        play.setAttribute('aria-label', 'Пауза');
        timer = window.setInterval(() => seek(slider.valueAsNumber + 1), 1200);
    };
    function exitHistory() {
        pause();
        map.close();
        timeline.hidden = true;
        tools.hidden = false;
        apply(mode, region);
        restoreView?.();
        byId('history-open').focus({ preventScroll: true });
    }
    byId('history-close').onclick = exitHistory;
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    byId('japan-map').addEventListener('pointerdown', pause);
    byId('japan-map').addEventListener('keydown', pause);

    function followHash() {
        const id = location.hash.slice(1);
        if (!timeline.hidden) exitHistory();
        dialog.close();
        map.close();
        if (!catalog.has(id)) return;
        if (!visible.has(id)) apply('all', '');
        map.select(id, false);
    }
    window.addEventListener('hashchange', followHash);
    if (location.hash) followHash();
    return { pause };
}
