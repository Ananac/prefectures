export async function startSeason() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches) return;

  // --- Season detection ---
  function getSeason() {
    const override = new URLSearchParams(window.location.search).get('season');
    if (override) return override;
    const now = new Date();
    const m = now.getMonth(); // 0=Jan
    const d = now.getDate();
    // Fireworks: July 15 – Sep 15 (sub-range of summer)
    if ((m === 6 && d >= 15) || m === 7 || (m === 8 && d <= 15)) return 'fireworks';
    if (m >= 2 && m <= 3) return 'spring';  // Mar–Apr
    if (m >= 4 && m <= 8) return 'summer';  // May–Sep
    if (m >= 9 && m <= 10) return 'autumn'; // Oct–Nov
    return 'winter';                         // Dec–Feb
  }

  const season = getSeason();

  if (season === 'fireworks') {
    const { startFireworks } = await import('./fireworks');
    startFireworks(reducedMotion);
  } else {
    const { startParticles } = await import('./particles');
    startParticles(season, reducedMotion);
  }
}
