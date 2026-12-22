// Find a point inside a broad strip of land, even for groups with distant islands.
function anchor(area: SVGGElement) {
    let width = 0;
    let best = new DOMPoint();
    for (const shape of area.querySelectorAll<SVGGeometryElement>('polygon,path')) {
        const box = shape.getBBox();
        const dx = box.width / 32;
        for (let row = 0; row < 32; row++) {
            const y = box.y + (row + .5) * box.height / 32;
            let run = 0;
            for (let col = 0; col < 32; col++) {
                const x = box.x + (col + .5) * dx;
                run = shape.isPointInFill(new DOMPoint(x, y)) ? run + dx : 0;
                if (run > width) {
                    width = run;
                    best = new DOMPoint(x - (run - dx) / 2, y);
                }
            }
        }
    }
    return best;
}

export type MapPins = ReturnType<typeof createPins>;

export function createPins() {
    const svg = document.querySelector<SVGSVGElement>('#japan-map svg')!;
    const wrapper = document.querySelector<HTMLElement>('.map-wrapper')!;
    const waves = wrapper.querySelector<HTMLElement>('.live-waves')!;
    const timeline = document.getElementById('timeline')!;
    const pins: { area: SVGGElement; point: DOMPoint; button: HTMLButtonElement; live: boolean }[] = [];

    function update() {
        const rect = wrapper.getBoundingClientRect();
        const occupied: { x: number; y: number }[] = [];
        const liveArea = pins.find(pin => pin.live)?.area;
        for (const { area, point, button, live } of pins) {
            const matrix = area.getScreenCTM()!;
            const anchor = point.matrixTransform(matrix);
            const x = Math.max(30, Math.min(rect.width - 30, anchor.x - rect.left));
            let y = Math.max(34, anchor.y - rect.top);
            const side = anchor.x < rect.left ? 'left' : anchor.x > rect.right ? 'right' : '';
            if (!live) button.dataset.side = side;
            button.hidden = !timeline.hidden || area.classList.contains('excluded') ||
                (!live && (area === liveArea || area.classList.contains('selected'))) ||
                (live && !!side) || anchor.y < rect.top || anchor.y > rect.bottom;
            if (live) area.classList.toggle('on-air', !button.hidden);
            if (button.hidden) continue;
            if (live) {
                waves.style.left = anchor.x - rect.left + 'px';
                waves.style.top = anchor.y - rect.top + 'px';
                waves.style.width = Math.min(144, Math.max(48, 110 * Math.hypot(matrix.a, matrix.b))) + 'px';
            }
            if (occupied.some(p => Math.abs(p.x - x) < 54 && Math.abs(p.y - y) < 30)) {
                y += y > 65 ? -32 : 32;
            }
            occupied.push({ x, y });
            button.style.left = x + 'px';
            button.style.top = y + 'px';
        }
    }
    const observer = new MutationObserver(update);
    const resize = new ResizeObserver(update);
    return {
        attach(id: string, button: HTMLButtonElement, live = false) {
            const area = svg.querySelector<SVGGElement>('#' + id)!;
            const pin = { area, button, live, point: anchor(area) };
            if (!pins.length) {
                observer.observe(svg, { subtree: true, attributes: true, attributeFilter: ['transform', 'aria-disabled', 'aria-expanded'] });
                observer.observe(timeline, { attributes: true, attributeFilter: ['hidden'] });
                resize.observe(svg);
            }
            if (live) pins.unshift(pin);
            else pins.push(pin);
            update();
            return () => {
                pins.splice(pins.indexOf(pin), 1);
                if (live) area.classList.remove('on-air');
                button.hidden = true;
                if (!pins.length) {
                    resize.disconnect();
                    observer.disconnect();
                } else update();
            };
        },
    };
}
