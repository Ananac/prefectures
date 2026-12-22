import { appendFileSync } from 'node:fs';
import videos from '../data/videos.json' with { type: 'json' };
import { details, merged, planUploads, uploadIds } from './sync-plan.ts';

function report(line: string) {
    console.log(line);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, line + '\n\n');
}

// Open and closed review tickets are both decisions to leave the video alone.
async function reviewedIds() {
    const ids = new Set<string>();
    const { GH_TOKEN, GITHUB_REPOSITORY } = process.env;
    if (!GH_TOKEN || !GITHUB_REPOSITORY) throw Error('Missing GitHub read credentials');
    for (let page = 1; ; page++) {
        const url = `https://api.github.com/repos/${GITHUB_REPOSITORY}/issues?state=all&per_page=100&page=${page}`;
        const response = await fetch(url, { headers: { Authorization: 'Bearer ' + GH_TOKEN }, signal: AbortSignal.timeout(15000) });
        if (!response.ok) throw Error('GitHub Issues HTTP ' + response.status);
        const issues = await response.json();
        for (const issue of issues) {
            if (issue.pull_request || issue.user.login !== 'github-actions[bot]') continue;
            const id = /<!-- youtube-review:([\w-]{11}) -->/.exec(issue.body ?? '')?.[1];
            if (id) ids.add(id);
        }
        if (issues.length < 100) return ids;
    }
}

const publish = process.env.PUBLISH === 'true';
report(publish ? '## YouTube · план обновления' : '## YouTube · Dry Run');
const known = new Set(videos.map(v => v.id));
const ids = await uploadIds();
const reviewed = await reviewedIds();
const fresh = ids.filter(id => !known.has(id) && !reviewed.has(id));
const uploads = await details(fresh);
const { plan, skipped } = await planUploads(uploads, new Set([...known, ...reviewed]));
merged(videos, plan.additions);
report(`Загрузок: ${ids.length}. В каталоге: ${ids.filter(id => known.has(id)).length}. Новых кандидатов: ${fresh.length}. Без метаданных: ${fresh.length - uploads.length}.`);
report(`Короткие без признаков серии: ${skipped.short}. Вне серии: ${skipped.unrelated}. Недоступные или эфиры: ${skipped.unavailable}.`);
report(`К добавлению: ${plan.additions.length}. Новых Issues: ${plan.reviews.length}.`);
for (const v of plan.additions) report(`- [${v.id}](https://youtu.be/${v.id}) → ${v.prefectures.join(', ')}`);
for (const r of plan.reviews) report(`- [${r.id}](https://youtu.be/${r.id}) — ${r.reason}. Словарь: ${r.dictionary.join(', ') || '—'}. Qwen: ${r.model || '—'}.`);

if (!publish && process.env.REPLAY === 'true') {
    // Exercise the real API path separately, never include these IDs in the proposed changes.
    const samples = ['6cdhZerv7Ew', '3vPj0tZAM3Q', 'aefbNT6BJIw'];
    const replay = await planUploads(await details(samples), new Set());
    for (const id of samples) {
        const actual = replay.plan.additions.find(v => v.id === id)?.prefectures.join(',');
        const expected = videos.find(v => v.id === id)?.prefectures.slice().sort().join(',');
        report(`Контрольный выпуск ${id}: ${actual ?? 'нет автоназначения'}, ожидается ${expected}.`);
        if (!actual || actual !== expected) process.exitCode = 1;
    }
}

if (publish && (plan.additions.length || plan.reviews.length)) {
    appendFileSync(process.env.GITHUB_OUTPUT!, 'plan=' + JSON.stringify(plan) + '\n');
}
