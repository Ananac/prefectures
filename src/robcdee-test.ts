// Local manual test only. No Twitch credentials or Worker needed.
export async function robcdeeStatus() {
    async function read(field: string) {
        const response = await fetch('https://decapi.me/twitch/' + field + '/robcdee', {
            credentials: 'omit', signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error('DecAPI unavailable');
        return (await response.text()).trim();
    }
    const uptime = await read('uptime');
    const units = { day: 86400, hour: 3600, minute: 60, second: 1 };
    let seconds = 0;
    for (const [, n, unit] of uptime.matchAll(/(\d+) (day|hour|minute|second)s?/g)) {
        seconds += Number(n) * units[unit as keyof typeof units];
    }
    if (!seconds) return { live: false };
    const startedAt = new Date(Date.now() - seconds * 1000).toISOString();
    const [title, category, viewers] = await Promise.all(['title', 'game', 'viewercount'].map(read));
    return { live: true, title, category, viewers: Number(viewers.replaceAll(',', '')), startedAt };
}
