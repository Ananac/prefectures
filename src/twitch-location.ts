import names from '../data/prefectures.json' with { type: 'json' };

const aliases: Partial<Record<keyof typeof names, string[]>> = {
    tokyo: ['токио', 'акихабара', 'акихабаре', 'akihabara', '秋葉原', 'сибуя', 'сибуе', 'shibuya', '渋谷', 'синдзюку', 'shinjuku', '新宿'],
    osaka: ['осаке', 'осаку', 'осаки', 'дотонбори', 'dotonbori', '道頓堀'],
    hokkaido: ['саппоро', 'sapporo', '札幌', 'отару', 'otaru', '小樽'],
    kanagawa: ['йокогама', 'йокогаме', 'yokohama', '横浜', 'камакура', 'камакуре', 'kamakura', '鎌倉'],
    okinawa: ['окинаве', 'окинавы', 'naha', '那覇'],
    aichi: ['нагоя', 'нагое', 'nagoya', '名古屋'],
    hyogo: ['кобе', 'kobe', '神戸'],
    nara: ['наре', 'нару'],
    fukuoka: ['фукуоке'],
    hiroshima: ['хиросиме'],
};

const normalize = (s: string) => s.normalize('NFKC').toLowerCase().replaceAll('ё', 'е');
const locations = Object.entries(names).map(([id, place]) => ({
    id,
    words: [place.name, place.en, ...aliases[id as keyof typeof names] ?? []].map(normalize),
    ja: place.ja,
}));

export function matchPrefectures(title: string) {
    // 東京都 contains 京都, but refers to Tokyo alone.
    const text = normalize(title).replaceAll('東京都', '東京');
    const words = new Set(text.split(/[^\p{Script=Latin}\p{Script=Cyrillic}]+/u));
    const matches = locations.filter(place => text.includes(place.ja) ||
        place.words.some(word => /\p{Script=Han}/u.test(word) ? text.includes(word) : words.has(word)));
    return matches.map(place => place.id);
}

export function inferPrefecture(title: string) {
    const matches = matchPrefectures(title);
    return matches.length === 1 ? matches[0] : undefined;
}
