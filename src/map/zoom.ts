// Zoom and pan state management
const zoomState = {
    scale: 1,
    translateX: 0,
    translateY: 0,
    minScale: 1,
    maxScale: 4,
    isPanning: false,
    isPointerDown: false,
    dragThreshold: 10, // pixels to move before it becomes a pan
    hasMoved: false,
    touchStartDistance: 0,
    touchStartScale: 1,
    pointerStart: { x: 0, y: 0, translateX: 0, translateY: 0 }
};
// Zoom utility functions
function getDistance(touch1: Touch, touch2: Touch) {
    const dx = touch2.clientX - touch1.clientX;
    const dy = touch2.clientY - touch1.clientY;
    return Math.sqrt(dx * dx + dy * dy);
}

export function getMapTransform() {
    const container = document.querySelector<HTMLElement>('.map-zoom-container');
    const transform = container && getComputedStyle(container).transform;
    return new DOMMatrixReadOnly(transform && transform !== 'none' ? transform : undefined);
}

// Core zoom functions
function setTransform(scale: number, translateX: number, translateY: number, animate = true) {
    const container = document.querySelector<HTMLElement>('.map-zoom-container');
    if (!container) return;

    // Clamp scale to min/max
    scale = Math.max(zoomState.minScale, Math.min(zoomState.maxScale, scale));

    // Clamp translation to prevent excessive panning
    const rect = container.getBoundingClientRect();
    const parentRect = container.parentElement!.getBoundingClientRect();
    const maxX = Math.max(0, (rect.width * scale - parentRect.width) / 2);
    const maxY = Math.max(0, (rect.height * scale - parentRect.height) / 2);

    translateX = Math.max(-maxX, Math.min(maxX, translateX));
    translateY = Math.max(-maxY, Math.min(maxY, translateY));

    // Update state
    zoomState.scale = scale;
    zoomState.translateX = translateX;
    zoomState.translateY = translateY;

    // Apply CSS transform
    container.style.transition = animate ? 'transform 0.2s ease-out' : 'none';
    container.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;

    // Update UI
    updateZoomButtons();
    container.classList.toggle('zoomed', scale > 1);
}

function zoomToPoint(originX: number, originY: number, zoomFactor: number) {
    const newScale = zoomState.scale * zoomFactor;
    if (newScale < zoomState.minScale || newScale > zoomState.maxScale) return;

    // Adjust translation to zoom toward the origin point
    const deltaScale = newScale / zoomState.scale;
    const newTranslateX = originX - deltaScale * (originX - zoomState.translateX);
    const newTranslateY = originY - deltaScale * (originY - zoomState.translateY);

    setTransform(newScale, newTranslateX, newTranslateY);
}

function resetZoom() {
    setTransform(1, 0, 0);
}

function updateZoomButtons() {
    const zoomInBtn = document.querySelector<HTMLButtonElement>('.zoom-in');
    const zoomOutBtn = document.querySelector<HTMLButtonElement>('.zoom-out');
    const zoomResetBtn = document.querySelector<HTMLButtonElement>('.zoom-reset');

    if (zoomInBtn) zoomInBtn.disabled = zoomState.scale >= zoomState.maxScale;
    if (zoomOutBtn) zoomOutBtn.disabled = zoomState.scale <= zoomState.minScale;
    if (zoomResetBtn) zoomResetBtn.disabled = zoomState.scale === 1;
}

export function initializeZoomControls(mapObject: HTMLObjectElement, svgElement: SVGSVGElement) {
    const mapWrapper = mapObject.closest('.map-wrapper')!;
    const zoomContainer = mapObject.parentElement!;


    // Create zoom buttons
    const controls = document.createElement('div');
    controls.className = 'map-zoom-controls';
    controls.innerHTML = `
        <button class="zoom-btn zoom-in" aria-label="Zoom in" title="Приблизить">+</button>
        <button class="zoom-btn zoom-out" aria-label="Zoom out" title="Отдалить">−</button>
        <button class="zoom-btn zoom-reset" aria-label="Reset zoom" title="Сбросить">⊙</button>
    `;
    mapWrapper.appendChild(controls);

    // Button handlers
    controls.querySelector('.zoom-in')!.addEventListener('click', () => {
        const rect = zoomContainer.getBoundingClientRect();
        zoomToPoint(rect.width / 2, rect.height / 2, 1.3);
    });

    controls.querySelector('.zoom-out')!.addEventListener('click', () => {
        const rect = zoomContainer.getBoundingClientRect();
        zoomToPoint(rect.width / 2, rect.height / 2, 1 / 1.3);
    });

    controls.querySelector('.zoom-reset')!.addEventListener('click', resetZoom);

    // Mouse wheel zoom on SVG
    svgElement.addEventListener('wheel', (e) => {
        e.preventDefault();
        e.stopPropagation();

        const delta = -e.deltaY;
        const zoomFactor = delta > 0 ? 1.1 : 0.9;

        // Get container rect for calculating origin
        const rect = zoomContainer.getBoundingClientRect();
        const objRect = mapObject.getBoundingClientRect();
        const originX = objRect.left - rect.left + e.clientX;
        const originY = objRect.top - rect.top + e.clientY;

        zoomToPoint(originX, originY, zoomFactor);
    }, { passive: false });

    // Mouse pointer down on SVG - track but don't start panning yet
    svgElement.addEventListener('mousedown', (e) => {
        if (zoomState.scale === 1) return; // Only allow panning when zoomed

        // Convert SVG coordinates to viewport coordinates for consistent handling
        const objRect = mapObject.getBoundingClientRect();

        zoomState.isPointerDown = true;
        zoomState.hasMoved = false;
        zoomState.pointerStart.x = objRect.left + (e.clientX * zoomState.scale);
        zoomState.pointerStart.y = objRect.top + (e.clientY * zoomState.scale);
        zoomState.pointerStart.translateX = zoomState.translateX;
        zoomState.pointerStart.translateY = zoomState.translateY;
    });

    // Mouse move on SVG - handle panning inside the SVG
    svgElement.addEventListener('mousemove', (e) => {
        if (!zoomState.isPointerDown) return;

        // Convert SVG coordinates to viewport coordinates, then calculate delta
        const objRect = mapObject.getBoundingClientRect();
        const currentX = objRect.left + (e.clientX * zoomState.scale);
        const currentY = objRect.top + (e.clientY * zoomState.scale);

        const dx = currentX - zoomState.pointerStart.x;
        const dy = currentY - zoomState.pointerStart.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // If moved more than threshold, start panning
        if (distance > zoomState.dragThreshold && !zoomState.isPanning) {
            zoomState.isPanning = true;
            zoomState.hasMoved = true;
            zoomContainer.classList.add('dragging');
        }

        // If panning, move the map
        if (zoomState.isPanning) {
            setTransform(
                zoomState.scale,
                zoomState.pointerStart.translateX + dx,
                zoomState.pointerStart.translateY + dy,
                false
            );
        }
    });

    // Mouse up on SVG
    svgElement.addEventListener('mouseup', (e) => {
        if (zoomState.isPointerDown) {
            // If we panned, prevent the click
            if (zoomState.hasMoved && zoomState.isPanning) {
                e.stopPropagation();
                e.preventDefault();
            }

            zoomState.isPointerDown = false;
            zoomState.isPanning = false;
            zoomState.hasMoved = false;
            zoomContainer.classList.remove('dragging');
        }
    });

    // Touch events on SVG
    svgElement.addEventListener('touchstart', (e) => {
        if (e.touches.length === 2) {
            e.preventDefault();
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            zoomState.touchStartDistance = getDistance(touch1, touch2);
            zoomState.touchStartScale = zoomState.scale;
        } else if (e.touches.length === 1 && zoomState.scale > 1) {
            // Convert SVG coordinates to viewport coordinates for consistent handling
            const objRect = mapObject.getBoundingClientRect();

            // Track touch start but don't prevent default yet (allow prefecture taps)
            zoomState.isPointerDown = true;
            zoomState.hasMoved = false;
            zoomState.pointerStart.x = objRect.left + (e.touches[0].clientX * zoomState.scale);
            zoomState.pointerStart.y = objRect.top + (e.touches[0].clientY * zoomState.scale);
            zoomState.pointerStart.translateX = zoomState.translateX;
            zoomState.pointerStart.translateY = zoomState.translateY;
        }
    }, { passive: false });

    svgElement.addEventListener('touchmove', (e) => {
        if (e.touches.length === 2) {
            e.preventDefault();
            const touch1 = e.touches[0];
            const touch2 = e.touches[1];
            const distance = getDistance(touch1, touch2);
            const scale = (distance / zoomState.touchStartDistance) * zoomState.touchStartScale;

            setTransform(scale, zoomState.translateX, zoomState.translateY, false);
        } else if (zoomState.isPointerDown && e.touches.length === 1) {
            // Convert SVG coordinates to viewport coordinates, then calculate delta
            const objRect = mapObject.getBoundingClientRect();
            const currentX = objRect.left + (e.touches[0].clientX * zoomState.scale);
            const currentY = objRect.top + (e.touches[0].clientY * zoomState.scale);

            const dx = currentX - zoomState.pointerStart.x;
            const dy = currentY - zoomState.pointerStart.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            // If moved more than threshold, start panning
            if (distance > zoomState.dragThreshold && !zoomState.isPanning) {
                zoomState.isPanning = true;
                zoomState.hasMoved = true;
                zoomContainer.classList.add('dragging');
            }

            // If panning, move the map
            if (zoomState.isPanning) {
                e.preventDefault();
                setTransform(
                    zoomState.scale,
                    zoomState.pointerStart.translateX + dx,
                    zoomState.pointerStart.translateY + dy,
                    false
                );
            }
        }
    }, { passive: false });

    svgElement.addEventListener('touchend', () => {
        zoomState.isPointerDown = false;
        zoomState.isPanning = false;
        zoomContainer.classList.remove('dragging');
    });

    // Global mouse move handler - handles panning when cursor leaves SVG
    // Note: These events are in viewport space, so no scaling needed
    document.addEventListener('mousemove', (e) => {
        if (!zoomState.isPointerDown) return;

        const dx = e.clientX - zoomState.pointerStart.x;
        const dy = e.clientY - zoomState.pointerStart.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        // If moved more than threshold, start panning
        if (distance > zoomState.dragThreshold && !zoomState.isPanning) {
            zoomState.isPanning = true;
            zoomState.hasMoved = true;
            zoomContainer.classList.add('dragging');
        }

        // If panning, move the map
        if (zoomState.isPanning) {
            setTransform(
                zoomState.scale,
                zoomState.pointerStart.translateX + dx,
                zoomState.pointerStart.translateY + dy,
                false
            );
        }
    });

    // Mouse up AND mouse leave to reset state
    const resetPanState = (e: MouseEvent) => {
        if (zoomState.isPointerDown) {
            // If we were panning, prevent the click event on prefectures
            if (zoomState.hasMoved && zoomState.isPanning && e.type === 'mouseup') {
                e.stopPropagation();
                e.preventDefault();
            }

            zoomState.isPointerDown = false;
            zoomState.isPanning = false;
            zoomState.hasMoved = false;
            zoomContainer.classList.remove('dragging');
        }
    };

    document.addEventListener('mouseup', resetPanState, true);
    document.addEventListener('mouseleave', resetPanState); // Reset when cursor leaves window

    // Prevent iOS gesture zoom
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('gesturechange', (e) => e.preventDefault());

    updateZoomButtons();
}
