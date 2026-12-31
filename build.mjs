// Собирает самодостаточные HTML-файлы: их можно открыть двойным щелчком или разместить на любом статическом хостинге.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const PAGES = [
    { src: 'src/game', out: 'index.html' },
    { src: 'src/editor', out: 'koto_words_editor.html' }
];
const PWA_FILES = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

const hash = createHash('sha256');
const pages = new Map();

for (const page of PAGES) {
    const result = await build({
        entryPoints: [`${page.src}/main.js`],
        bundle: true,
        write: false,
        format: 'iife',
        target: 'es2020',
        charset: 'utf8',
        loader: { '.json': 'json' }
    });
    const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
    const css = await readFile(`${page.src}/style.css`, 'utf8');
    const html = (await readFile(`${page.src}/index.html`, 'utf8'))
        .replace('<!-- build:css -->', () => `<style>\n${css}</style>`)
        .replace('<!-- build:js -->', () => `<script>\n${js}</script>`);
    hash.update(html);
    pages.set(page.out, html);
}

// dist очищается только после успешной сборки, чтобы ошибка не оставила пользователя без игры.
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const [name, html] of pages) await writeFile(`dist/${name}`, html);

for (const file of PWA_FILES) {
    await cp(`src/pwa/${file}`, `dist/${file}`);
    hash.update(await readFile(`src/pwa/${file}`));
}
const sw = await readFile('src/pwa/sw.js', 'utf8');
hash.update(sw);
await writeFile('dist/sw.js', sw.replace('__BUILD__', hash.digest('hex').slice(0, 12)));
console.log('Готово: dist/');
