import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const sourcePath = new URL('../flowerindex.html', import.meta.url);
const html = await readFile(sourcePath, 'utf8');
const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];

if (scripts.length !== 1) {
  throw new Error(`Expected one inline script, found ${scripts.length}.`);
}

if (/\bsrc\s*=/i.test(scripts[0][1])) {
  throw new Error('The application script must remain self-contained.');
}

new vm.Script(scripts[0][2], { filename: 'flowerindex.inline.js' });
console.log('Embedded JavaScript parsed successfully.');
