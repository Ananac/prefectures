import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recognizeVideo } from '../scripts/recognize-video.ts';

test('the description can identify the series without contributing unrelated places', () => {
    const result = recognizeVideo('Симабара и Ундзэн', 'Выпуск проекта 47 префектур. Ранее в Киото');
    assert.equal(result.source, 'description');
    assert.equal(result.decision, 'add');
    assert.deepEqual(result.prefectures, ['nagasaki']);
});

test('missing or multiple locations require review', () => {
    assert.equal(recognizeVideo('Проект 47 префектур. Новая серия').decision, 'review');
    const pair = recognizeVideo('Проект 47 префектур. Киото/Сига');
    assert.equal(pair.decision, 'review');
    assert.deepEqual(pair.prefectures, ['kyoto', 'shiga']);
});

test('a location alone does not establish series membership', () => {
    assert.equal(recognizeVideo('Киото на выходных').decision, 'skip');
    assert.equal(recognizeVideo('Киото и 147 префектур').decision, 'skip');
    assert.equal(recognizeVideo('Наруто и аниме. Проект 47 префектур').decision, 'review');
});
