import { defineConfig } from 'vite';

// One ES module for the Cloudflare dashboard, separate from the GitHub Pages build.
export default defineConfig({
    publicDir: false,
    build: {
        outDir: 'worker/dist',
        target: 'es2022',
        lib: { entry: 'worker/twitch.ts', formats: ['es'], fileName: () => 'twitch.js' },
        rolldownOptions: {
            output: {
                banner: '/*! Adapted boundaries: Japan MLIT N03 2025 via Kyodo News (rounded and delta-encoded). ' +
                    'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html ' +
                    'https://creativecommons.org/licenses/by/4.0/ */',
            },
        },
    },
});
