import { writeFileSync } from 'node:fs';
import videos from '../data/videos.json' with { type: 'json' };
import { merged, type Plan } from './sync-plan.ts';

const plan: Plan = JSON.parse(process.env.PLAN!);
const updated = merged(videos, plan.additions);
if (process.argv.includes('--issues')) {
    for (const { id, reason, dictionary, model } of plan.reviews) {
        if (!/^[\w-]{11}$/.test(id)) throw Error('Invalid issue video ID');
        const body = [
            `<!-- youtube-review:${id} -->`, `[Посмотреть выпуск](https://www.youtube.com/watch?v=${id})`,
            reason, 'Словарь — ' + (dictionary.join(', ') || 'нет совпадений'),
            'Qwen — ' + (model || 'нет решения'),
            'Для подтверждения добавьте выпуск в data/videos.json и закройте задачу. Для пропуска просто закройте её.',
        ].join('\n\n');
        const response = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/issues`, {
            method: 'POST', headers: { Authorization: 'Bearer ' + process.env.GH_TOKEN, 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: '[YouTube] Проверить выпуск ' + id, body }),
            signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw Error('Create issue HTTP ' + response.status);
    }
} else if (plan.additions.length) {
    writeFileSync('data/videos.json', JSON.stringify(updated, null, 2) + '\n');
}
