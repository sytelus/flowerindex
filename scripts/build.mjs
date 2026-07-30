import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const outputUrl = new URL('flowerindex.html', root);
const checkOnly = process.argv.includes('--check');
const styleMarker = '<link rel="stylesheet" href="styles.css?direct&amp;v=4" />';
const scriptMarker = '<script type="module" src="src/app.js"></script>';
const [template, styles, bundle] = await Promise.all([
  readFile(new URL('index.html', root), 'utf8'),
  readFile(new URL('styles.css', root), 'utf8'),
  build({
    entryPoints: [fileURLToPath(new URL('src/app.js', root))],
    bundle: true,
    format: 'iife',
    legalComments: 'none',
    minify: false,
    target: ['es2020'],
    write: false,
  }),
]);

for (const [name, marker] of [
  ['stylesheet', styleMarker],
  ['module script', scriptMarker],
]) {
  if (template.split(marker).length !== 2) {
    throw new Error(`Expected exactly one ${name} build marker in index.html.`);
  }
}

const script = bundle.outputFiles[0].text.trim();
const output = template
  .replace(styleMarker, `<style>\n${styles.trim()}\n</style>`)
  .replace(scriptMarker, `<script>\n${script}\n</script>`);

if (checkOnly) {
  const existing = await readFile(outputUrl, 'utf8');
  if (existing !== output) {
    throw new Error('flowerindex.html is stale. Run `npm run build` and commit the generated file.');
  }
  console.log('Standalone flowerindex.html is current.');
} else {
  await writeFile(outputUrl, output, 'utf8');
  console.log('Built standalone flowerindex.html.');
}
