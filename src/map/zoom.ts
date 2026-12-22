import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, zoomTransform, type ZoomTransform, type D3ZoomEvent } from 'd3-zoom';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const maxScale = 5;

export function initializeZoom(svg: SVGSVGElement, layer: SVGGElement, onGesture: () => void) {
    const map = select(svg);
    const size = svg.viewBox.baseVal.width;
    // With the square viewBox centered, tall screens expose extra SVG units above and below it.
    const viewHeight = () => size * Math.max(1, svg.clientHeight / svg.clientWidth);
    let automatic = true;
    const plus = document.querySelector<HTMLButtonElement>('.zoom-in')!;
    const minus = document.querySelector<HTMLButtonElement>('.zoom-out')!;
    const reset = document.querySelector<HTMLButtonElement>('.zoom-reset')!;
    const behavior = zoom<SVGSVGElement, unknown>()
        .extent(() => {
            const top = (size - viewHeight()) / 2;
            return [[0, top], [size, size - top]];
        })
        .scaleExtent([1, maxScale])
        // Allow edge regions to stay centered when a drag follows automatic focus.
        .constrain(transform => {
            const spill = size * (transform.k - 1);
            const margin = Math.min(spill, size / 2);
            const clamp = (value: number) => Math.max(-spill - margin, Math.min(margin, value));
            return zoomIdentity.translate(clamp(transform.x), clamp(transform.y)).scale(transform.k);
        })
        .clickDistance(5)
        .on('zoom', ({ transform, sourceEvent }: D3ZoomEvent<SVGSVGElement, unknown>) => {
            if (sourceEvent) {
                automatic = false;
                onGesture();
            }
            layer.setAttribute('transform', transform.toString());
            plus.disabled = transform.k >= maxScale;
            minus.disabled = reset.disabled = transform.k <= 1;
            svg.classList.toggle('zoomed', transform.k > 1);
        });

    map.call(behavior).on('dblclick.zoom', null);

    function initialView() {
        const k = Math.min(maxScale, viewHeight() / size);
        const offset = size * (1 - k) / 2;
        return zoomIdentity.translate(offset, offset).scale(k);
    }

    const resize = () => {
        if (automatic && svg.clientWidth) map.interrupt().call(behavior.transform, initialView());
    };
    resize();
    new ResizeObserver(resize).observe(svg);

    function move(saved?: ZoomTransform) {
        automatic = saved === undefined;
        const target = saved ?? initialView();
        map.interrupt();
        if (reducedMotion.matches) map.call(behavior.transform, target);
        else map.transition().duration(420).call(behavior.transform, target);
    }

    let pendingScale: number | undefined;
    function scale(factor: number) {
        automatic = false;
        onGesture();
        // Count rapid taps from the previous destination, even mid-transition.
        const target = Math.max(1, Math.min(maxScale, (pendingScale ?? zoomTransform(svg).k) * factor));
        map.interrupt();
        if (reducedMotion.matches) {
            map.call(behavior.scaleTo, target);
            return;
        }
        pendingScale = target;
        map.transition().duration(220).call(behavior.scaleTo, target)
            .on('end.buttons interrupt.buttons cancel.buttons', () => { pendingScale = undefined; });
    }
    plus.onclick = () => scale(1.4);
    minus.onclick = () => scale(1 / 1.4);
    reset.onclick = () => {
        onGesture();
        move(zoomIdentity);
    };

    return {
        overview() {
            const saved = automatic ? undefined : zoomTransform(svg);
            move(zoomIdentity);
            return () => move(saved);
        },
        current: () => automatic ? undefined : zoomTransform(svg),
        move,
        focus(region: SVGGElement, sheetTop: number) {
            // Convert through the layer to exclude any current pan/zoom and nested SVG transforms.
            const bounds = region.getBoundingClientRect();
            const inverse = layer.getScreenCTM()!.inverse();
            const start = new DOMPoint(bounds.left, bounds.top).matrixTransform(inverse);
            const end = new DOMPoint(bounds.right, bounds.bottom).matrixTransform(inverse);
            const x = (start.x + end.x) / 2;
            const y = (start.y + end.y) / 2;
            const view = svg.getBoundingClientRect();
            const visible = Math.max(0.25, Math.min(1, (sheetTop - view.top) / view.height));
            const height = viewHeight();
            const span = Math.max(end.x - start.x, (end.y - start.y) * size / (visible * height));
            const desired = Math.max(zoomTransform(svg).k, 1.6, size * 0.42 / span);
            const k = Math.max(1, Math.min(maxScale, desired, size * 0.85 / span));
            const centerY = size / 2 - height * (1 - visible) / 2;
            const target = zoomIdentity.translate(size / 2, centerY).scale(k).translate(-x, -y);
            move(target);
        },
    };
}
