// Zamienia eksport web (dist/) w aplikację do dodania na ekran początkowy (iPhone / Android).
// Użycie: EXPO_BASE_URL=/dieta-mecenasa npx expo export --platform web && node scripts/pwa.mjs
import { copyFileSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
const base = (process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '');
const indexPath = join(dist, 'index.html');
if (!existsSync(indexPath)) throw new Error('Brak dist/index.html – najpierw uruchom expo export --platform web');

copyFileSync('assets/icon.png', join(dist, 'apple-touch-icon.png'));
copyFileSync('assets/logo-512.png', join(dist, 'icon-512.png'));
copyFileSync('assets/icon.png', join(dist, 'icon-1024.png'));

const manifest = {
  name: 'Dieta Mecenasa',
  short_name: 'Dieta',
  description: 'Twoja dieta. Twoje zasady. Twoja kontrola.',
  lang: 'pl',
  start_url: `${base}/`,
  scope: `${base}/`,
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#0A0D0C',
  theme_color: '#0A0D0C',
  icons: [
    { src: `${base}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: `${base}/icon-1024.png`, sizes: '1024x1024', type: 'image/png', purpose: 'any maskable' },
  ],
};
writeFileSync(join(dist, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

const head = `
    <link rel="manifest" href="${base}/manifest.webmanifest" />
    <link rel="apple-touch-icon" href="${base}/apple-touch-icon.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Dieta Mecenasa" />
    <meta name="theme-color" content="#0A0D0C" />
    <style>html,body{background:#0A0D0C;overscroll-behavior:none}</style>
    <script>if(navigator.storage&&navigator.storage.persist){navigator.storage.persist().catch(function(){})}</script>
`;
let html = readFileSync(indexPath, 'utf8');
html = html.replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, shrink-to-fit=no" />');
html = html.replace('</head>', `${head}</head>`);
writeFileSync(indexPath, html);
// GitHub Pages: nieznane adresy (np. /meal/5 po odświeżeniu) też ładują aplikację.
writeFileSync(join(dist, '404.html'), html);
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`PWA gotowa w dist/ (base: "${base || '/'}")`);
