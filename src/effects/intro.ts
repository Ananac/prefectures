import { gsap } from 'gsap';

export function playIntro() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.fromTo('header',       { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 })
      .fromTo('.map-wrapper', { opacity: 0, y: 16 },  { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out' }, '-=0.5')
      .fromTo('.info-panel',  { scaleX: 0, opacity: 0, transformOrigin: 'left center' }, { scaleX: 1, opacity: 1, duration: 0.35, ease: 'power2.out' }, '-=0.5')
      .fromTo('.sns-item',    { x: -28, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, stagger: 0.07 }, '-=0.3');
}
