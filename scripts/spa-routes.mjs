// Passca-build: salin dist/index.html ke folder tiap rute SPA
// (/menu, /kasir, /dapur, /admin, /app) agar deep-link langsung
// bekerja di hosting statis mana pun (Vercel/Netlify/nginx)
// tanpa bergantung pada konfigurasi rewrite server.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const index = join(dist, 'index.html');

if (!existsSync(index)) {
  console.error('dist/index.html tidak ditemukan — jalankan vite build terlebih dahulu.');
  process.exit(1);
}

const routes = ['menu', 'kasir', 'dapur', 'bos', 'kelola', 'acara', 'admin', 'console', 'app', 'reset', 'syarat', 'privasi'];
for (const route of routes) {
  mkdirSync(join(dist, route), { recursive: true });
  copyFileSync(index, join(dist, route, 'index.html'));
  console.log(`route /${route} -> ${route}/index.html`);
}

// Fallback SPA untuk GitHub Pages: salin index ke 404.html agar
// refresh di deep-link tetap memuat aplikasi.
copyFileSync(index, join(dist, '404.html'));
console.log('fallback 404.html untuk GitHub Pages');
