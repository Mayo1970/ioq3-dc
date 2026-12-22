// Builds the data converter: one HTML file that also works from disk, where a page cannot load other files.
// Usage: node code/dc/tools/make_converter.mjs. Output: build/converter/index.html.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const tools = fileURLToPath(new URL('.', import.meta.url)), out = join(tools, '../../../build/converter');
const source = path => readFileSync(join(tools, path), 'utf8').replace(/\r\n/g, '\n');

// dc_extract.py owns these two texts, so that both tools write the same ones.
const script = source('dc_extract.py');
function constant(name) {
    const m = new RegExp(`^${name} = b?'''([^\\\\]*?)'''$`, 'm').exec(script);
    if (!m) throw new Error(`dc_extract.py: ${name} not found`);
    return JSON.stringify(m[1]);
}

const worker = [
    `const shaderTube = ${constant('TUBE')};`, `const defaultConfig = ${constant('CONFIG')};`,
    `const knownDisc = ${source('data_converter/checksums.json').trim()};`, source('data_converter/worker.js'),
].join('\n');

const mark = '/*WORKER*/""', page = source('data_converter/page.html');
if (!page.includes(mark)) throw new Error(`page.html: ${mark} not found`);
mkdirSync(out, {recursive: true});
// "<" is escaped so that no text inside can end the page's script element.
writeFileSync(join(out, 'index.html'), page.replace(mark, () => JSON.stringify(worker).replace(/</g, '\\u003c')));
console.log(join(out, 'index.html'));
