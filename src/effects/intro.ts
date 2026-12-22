import { gsap } from 'gsap';
import { updateStatistics } from '../components/statistics';

export function playIntro(discoveries: Set<string>) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    updateStatistics();
    if (reduced.matches) return;

    // Reveal first visits last, as the progress counter reaches its new total.
    const regions = [...document.querySelectorAll<SVGGElement>('.prefecture.has-video')]
        .sort((a, b) => Number(discoveries.has(a.id)) - Number(discoveries.has(b.id))
            || Number(a.dataset.code) - Number(b.dataset.code));
    const state = { fraction: 0 };
    let shown = 0;
    const controller = new AbortController();
    const { signal } = controller;
    const timeline = gsap.timeline({
        defaults: { ease: 'power2.out' },
        onComplete: () => controller.abort(),
    });

    // Never leave an animated style on a region the visitor is interacting with.
    const finish = () => {
        controller.abort();
        timeline.progress(1);
    };
    document.addEventListener('pointerdown', finish, { signal, capture: true });
    document.addEventListener('keydown', finish, { signal });
    reduced.addEventListener('change', finish, { signal });

    updateStatistics(0);
    regions.forEach(region => region.classList.add('pending'));
    timeline.from('header', { opacity: 0, y: -10, duration: 0.45, clearProps: 'transform,opacity' }, 0)
        .from('.map-wrapper', { opacity: 0, duration: 0.45 }, 0)
        .from('.info-panel', { opacity: 0, y: 8, duration: 0.35, clearProps: 'transform,opacity' }, 0.12)
        .from('.sns-item', { opacity: 0, duration: 0.32, stagger: 0.045 }, 0.18)
        .fromTo(state, { fraction: 0 }, {
            fraction: 1, duration: 0.94, ease: 'sine.inOut',
            onUpdate: () => {
                updateStatistics(state.fraction);
                const count = Math.round(state.fraction * regions.length);
                while (shown < count) {
                    const region = regions[shown++];
                    region.classList.remove('pending');
                    if (discoveries.has(region.id) && !reduced.matches && !signal.aborted) {
                        region.classList.add('discovered');
                        region.addEventListener('animationend', () => region.classList.remove('discovered'), { once: true });
                    }
                }
            },
        }, 0.22);
}
