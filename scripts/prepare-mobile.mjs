import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';

await mkdir('www', { recursive: true });
await copyFile('docs/index.html', 'www/index.html');
await copyFile('docs/supabase-bridge.js', 'www/supabase-bridge.js');
await copyFile('docs/news.json', 'www/news.json');
const news = JSON.parse(await readFile('docs/news.json', 'utf8'));
const html = await readFile('www/index.html', 'utf8');
const bundledScript = `<script>window.__BUNDLED_EXPORT_NEWS = ${JSON.stringify(news)};</script>\\n`;
if (!html.includes('window.__BUNDLED_EXPORT_NEWS')) {
  await writeFile('www/index.html', html.replace('</head>', `${bundledScript}</head>`), 'utf8');
}
console.log('Prepared www/ from docs/, including the news feed and Supabase bridge; existing web app remains unchanged.');
