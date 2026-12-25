import { mkdir, copyFile } from 'node:fs/promises';

await mkdir('www', { recursive: true });
await copyFile('docs/index.html', 'www/index.html');
await copyFile('docs/supabase-bridge.js', 'www/supabase-bridge.js');
console.log('Prepared www/ from docs/. Supabase bridge is included; existing web app remains unchanged.');
