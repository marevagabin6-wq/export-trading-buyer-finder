import { mkdir, copyFile } from 'node:fs/promises';

await mkdir('www', { recursive: true });
await copyFile('docs/index.html', 'www/index.html');
await copyFile('docs/supabase-bridge.js', 'www/supabase-bridge.js');
await copyFile('docs/news.json', 'www/news.json');
console.log('Prepared www/ from docs/, including the news feed and Supabase bridge; existing web app remains unchanged.');
