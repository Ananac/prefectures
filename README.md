# Проект 47 префектур

Интерактивная карта выпусков с YouTube-канала [@Tjeckon](https://www.youtube.com/@Tjeckon). Сайт собирается Vite из TypeScript, HTML, CSS и SVG. Для готовой сборки достаточно статического хостинга.

## Локальная разработка

Установите Node.js 24 с npm. Из корня проекта выполните

```sh
npm ci
npm run dev
```

Откройте адрес, который напечатает Vite. Чтобы проверить сезонный эффект, добавьте к адресу `?season=spring`, `?season=summer`, `?season=autumn`, `?season=winter` или `?season=fireworks`.

| Команда | Назначение |
| --- | --- |
| `npm test` | Проверка каталога и его соответствия SVG |
| `npm run check` | Проверка типов |
| `npm run build` | Проверка типов и сборка в `dist/` |
| `npm run preview` | Локальный просмотр готовой сборки |
| `npm run test:browser` | Проверка взаимодействия с картой в Playwright после сборки |

Для браузерных тестов установите Chromium командой `npx playwright install chromium` или выберите установленный Edge через `$env:BROWSER_CHANNEL = 'msedge'` в PowerShell. Затем выполните `npm run build` и `npm run test:browser`. Тесты используют локальные изображения вместо запросов к YouTube.

## Добавление выпуска

Добавьте запись в [data/videos.json](data/videos.json). Сайт показывает видео в порядке записей. Идентификатор берётся из параметра `v` ссылки YouTube. Перечислите все затронутые префектуры по ключам из [data/prefectures.json](data/prefectures.json).

Пример существующей записи

```json
{
  "id": "aefbNT6BJIw",
  "title": "Проект 47 префектур: Яманаси/Сидзуока (Хаякава/Аокигахара)",
  "prefectures": ["yamanashi", "shizuoka"]
}
```

Один ролик учитывается в общей статистике один раз. Карта выделяет префектуры, у которых есть хотя бы один выпуск. После правок выполните `npm test` и `npm run build`.

Для поиска новых выпусков можно дополнительно установить `yt-dlp` и выполнить

```sh
python scripts/fetch_videos_yt.py https://www.youtube.com/@Tjeckon/videos
```

Скрипт перезаписывает только корневой [videos.json](videos.json). Это вспомогательная выгрузка без привязок к префектурам. Переносите выбранные выпуски в каталог вручную.

## GitHub Pages

Перед первой публикацией выберите **Settings → Pages → Build and deployment → Source → GitHub Actions**. Публикация исходной ветки напрямую не поддерживает TypeScript.

[Workflow](.github/workflows/deploy.yml) проверяет pull request и собирает сайт. При push в `main` или ручном запуске из `main` он также публикует содержимое `dist/`. Относительные пути позволяют разместить сборку в подкаталоге `/prefectures/`. Папка `dist/` не хранится в Git.
