/* Browser version of dc_extract.py; a change to the output there needs the same change here.
 * make_converter.mjs puts the constants shaderTube, defaultConfig and knownDisc before this code. */
const DATA_TRACKS = [3, 20], MUSIC_FIRST = 4, MUSIC_LAST = 19;
const PREFIX = 'QUAKE3/BASEQ3/', MOVIES = 'QUAKE3/INTRO/', GAME = 'dcq3/';
const SECTOR = 2048, CHUNK = 4 << 20;
const encoder = new TextEncoder(), latin1 = new TextDecoder('latin1');

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; ++n) {
    let c = n;
    for (let k = 0; k < 8; ++k) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c;
}

function crcUpdate(crc, bytes) {
    for (let i = 0; i < bytes.length; ++i) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return crc;
}

const crc32 = bytes => ~crcUpdate(0xffffffff, bytes) >>> 0;
const hex = crc => crc.toString(16).padStart(8, '0');
const viewOf = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const readBytes = async blob => new Uint8Array(await blob.arrayBuffer());

// An entry of a ZIP file. "data" is a byte array or a Blob, already compressed when method is not 0.
const stored = (name, data, crc = crc32(data)) => ({name, data, crc, method: 0, size: data.size ?? data.length});

function readZip(bytes) {
    const view = viewOf(bytes);
    let end = bytes.length - 22;
    while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) --end;
    if (end < 0) throw new Error('A ZIP file on the disc is damaged.');
    const count = view.getUint16(end + 10, true), entries = [];
    let at = view.getUint32(end + 16, true);
    for (let i = 0; i < count; ++i) {
        if (view.getUint32(at, true) !== 0x02014b50) throw new Error('A ZIP file on the disc is damaged.');
        const packed = view.getUint32(at + 20, true), nameLength = view.getUint16(at + 28, true);
        const local = view.getUint32(at + 42, true);
        const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        entries.push({
            name: latin1.decode(bytes.subarray(at + 46, at + 46 + nameLength)),
            method: view.getUint16(at + 10, true), crc: view.getUint32(at + 16, true),
            size: view.getUint32(at + 24, true), data: bytes.subarray(start, start + packed),
        });
        at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return entries;
}

async function unpack({name, method, crc, data}) {
    if (method !== 0 && method !== 8) throw new Error(`${name}: unknown ZIP compression.`);
    const bytes = method ? await readBytes(await new Response(
        new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()) : data;
    if (crc32(bytes) !== crc) throw new Error(`${name} is damaged on the disc.`);
    return bytes;
}

function packZip(entries) {
    const UTF8_NAMES = 0x800, DATE = 1 << 5 | 1;
    const parts = [], central = [];
    let at = 0, centralSize = 0;
    for (const {name, data, crc, method, size} of entries) {
        const path = encoder.encode(name), packed = data.size ?? data.length;
        const local = new DataView(new ArrayBuffer(30)), record = new DataView(new ArrayBuffer(46));
        local.setUint32(0, 0x04034b50, true);
        record.setUint32(0, 0x02014b50, true);
        record.setUint16(4, 20, true);
        // Both headers hold the same fields from here; the central one starts two bytes later.
        for (const [view, base] of [[local, 4], [record, 6]]) {
            view.setUint16(base, 20, true);
            view.setUint16(base + 2, UTF8_NAMES, true);
            view.setUint16(base + 4, method, true);
            view.setUint16(base + 8, DATE, true);
            view.setUint32(base + 10, crc, true);
            view.setUint32(base + 14, packed, true);
            view.setUint32(base + 18, size, true);
            view.setUint16(base + 22, path.length, true);
        }
        record.setUint32(42, at, true);
        parts.push(local, path, data);
        central.push(record, path);
        at += 30 + path.length + packed;
        centralSize += 46 + path.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, at, true);
    return new Blob([...parts, ...central, end], {type: 'application/zip'});
}

async function openDisc(selected) {
    const gdis = selected.filter(file => /\.gdi$/i.test(file.name));
    if (gdis.length !== 1) throw new Error('Select one .gdi file together with all of its track files.');
    const files = new Map(selected.map(file => [file.name.toLowerCase(), file]));
    const data = [], music = [], missing = [], found = new Set();
    for (const line of (await gdis[0].text()).split(/\r?\n/).slice(1)) {
        const fields = [...line.matchAll(/"([^"]*)"|\S+/g)].map(m => m[1] ?? m[0]);
        const number = +fields[0], isData = DATA_TRACKS.includes(number);
        if (fields.length < 5 || !isData && !(number >= MUSIC_FIRST && number <= MUSIC_LAST)) continue;
        found.add(number);
        const file = files.get(fields[4].toLowerCase());
        if (!file) missing.push(fields[4]);
        else if (isData) data.push({start: +fields[1], sector: +fields[3], file});
        else music.push({number, file});
    }
    if (found.size !== DATA_TRACKS.length + MUSIC_LAST - MUSIC_FIRST + 1)
        throw new Error('This .gdi file does not have the 20 tracks of the US Quake III Arena disc.');
    if (missing.length)
        throw new Error(`The .gdi file needs these files too. Select all of them at once:\n${missing.join('\n')}`);
    return {data, music};
}

// ISO extents are absolute, and the audio tracks sit between the two data tracks.
async function extent(tracks, lba, length) {
    const track = tracks.filter(t => t.start <= lba).sort((a, b) => b.start - a.start)[0];
    if (!track) throw new Error(`The disc has no data at sector ${lba}.`);
    const {start, sector, file} = track, count = Math.ceil(length / SECTOR), at = (lba - start) * sector;
    const raw = await readBytes(file.slice(at, at + count * sector));
    if (raw.length !== count * sector) throw new Error(`${file.name} is not complete.`);
    if (sector === SECTOR) return raw.subarray(0, length);
    const out = new Uint8Array(count * SECTOR);
    for (let i = 0; i < count; ++i)
        out.set(raw.subarray(i * sector + 16, i * sector + 16 + SECTOR), i * SECTOR);
    return out.subarray(0, length);
}

async function listFiles(tracks) {
    const place = row => [viewOf(row).getUint32(2, true), viewOf(row).getUint32(10, true)];
    const root = await extent(tracks, 45016, SECTOR);
    if (latin1.decode(root.subarray(1, 6)) !== 'CD001') throw new Error('The disc image has no Dreamcast file system.');
    const pending = [['', ...place(root.subarray(156, 190))]], files = [];
    while (pending.length) {
        const [prefix, lba, size] = pending.pop(), data = await extent(tracks, lba, size);
        for (let pos = 0; pos < data.length;) {
            if (!data[pos]) {
                pos += SECTOR - pos % SECTOR;
                continue;
            }
            const row = data.subarray(pos, pos + data[pos]), raw = row.subarray(33, 33 + row[32]);
            pos += row.length;
            // The records of the folder itself and of its parent.
            if (raw.length === 1 && raw[0] < 2) continue;
            const name = prefix + latin1.decode(raw).split(';')[0];
            if (row[25] & 2) pending.push([`${name}/`, ...place(row)]);
            else files.push({name, lba: place(row)[0], size: place(row)[1]});
        }
    }
    return files;
}

async function fixShaders(entries) {
    const out = [];
    for (const entry of entries) {
        const name = entry.name.toLowerCase();
        if (name === 'scripts/shaders.txt') {
            // ioquake3 only loads *.shader files, and rejects a shader with this keyword.
            const body = latin1.decode(await unpack(entry)).replace(/^[ \t]*nodepthtest[ \t]*\r?$/gim, '') + shaderTube;
            out.push(stored('scripts/shaders.shader', Uint8Array.from(body, c => c.charCodeAt(0))));
        } else {
            out.push(entry);
        }
        // The engine console font; the disc only has it under the menu name.
        if (name === 'ui/font3.pvr') out.push({...entry, name: 'gfx/2d/bigchars.pvr'});
    }
    return out;
}

// The disc keeps some models only as name_1.md3 or name_2.md3; ioquake3 crashes on the empty levels.
function fillLods(paks) {
    const models = new Map(), out = [];
    for (const pak of [...paks.keys()].sort()) {
        for (const entry of paks.get(pak)) {
            const m = /^(.+?)(?:_([12]))?\.md3$/.exec(entry.name.toLowerCase());
            if (!m) continue;
            if (!models.has(m[1])) models.set(m[1], new Map());
            models.get(m[1]).set(+(m[2] ?? 0), entry);
        }
    }
    for (const base of [...models.keys()].sort()) {
        const lods = models.get(base), levels = [...lods.keys()];
        for (let lod = 0; lod < Math.max(...levels); ++lod) {
            if (lods.has(lod)) continue;
            const near = [...levels].sort((a, b) => Math.abs(a - lod) - Math.abs(b - lod) || a - b)[0];
            out.push({...lods.get(near), name: lod ? `${base}_${lod}.md3` : `${base}.md3`});
        }
    }
    return out;
}

function wavHeader(length) {
    const view = new DataView(new ArrayBuffer(44)), tag = (at, s) => new Uint8Array(view.buffer).set(encoder.encode(s), at);
    tag(0, 'RIFF');
    view.setUint32(4, 36 + length, true);
    tag(8, 'WAVEfmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 2, true);
    view.setUint32(24, 44100, true);
    view.setUint32(28, 44100 * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    tag(36, 'data');
    view.setUint32(40, length, true);
    return new Uint8Array(view.buffer);
}

async function convert(selected) {
    const disc = await openDisc(selected);
    const files = (await listFiles(disc.data)).filter(({name}) =>
        name.startsWith(PREFIX) || name.startsWith(MOVIES) && name.endsWith('.SFD'));
    if (!files.some(({name}) => name.startsWith(PREFIX))) throw new Error('This is not a Quake III Arena disc.');
    const total = [...files, ...disc.music.map(({file}) => file)].reduce((sum, {size}) => sum + size, 0);
    let done = 0, bots = false;
    const progress = size => postMessage({progress: (done += size) / total});

    const entries = [stored('default.cfg', encoder.encode(defaultConfig))], paks = new Map();
    const crcs = {files: {}, music: {}};
    postMessage({line: `Extracting ${files.length} game files...`});
    for (const {name, lba, size} of files) {
        const data = await extent(disc.data, lba, size), crc = crc32(data);
        crcs.files[name] = hex(crc);
        progress(size);
        // A Blob lets the browser move the data out of memory.
        const add = (path, from = data, sum = crc) => entries.push(stored(path, new Blob([from]), sum));
        if (name.startsWith(MOVIES)) {
            add(`video/${name.slice(MOVIES.length).toLowerCase()}`);
            continue;
        }
        const rel = name.slice(PREFIX.length).toLowerCase();
        if (!rel.endsWith('.zip')) {
            add(rel);
            continue;
        }
        // Three HUD icons also exist in the level archives. The HUD copy must win.
        const pak = (rel === 'cgame/gfx_main.zip' ? 'z_' : '') + rel.slice(0, -4).replaceAll('/', '_') + '.pk3';
        const items = readZip(data);
        paks.set(pak, items);
        if (rel.endsWith('/aas.zip') && !bots) {
            const inner = await unpack(items.find(item => item.name === 'botfiles/botfiles.zip'));
            paks.set('botfiles.pk3', readZip(inner));
            add('botfiles.pk3', inner, crc32(inner));
            bots = true;
        }
        if (rel === 'system/system.zip') {
            const fixed = await readBytes(packZip(await fixShaders(items)));
            add(pak, fixed, crc32(fixed));
        } else {
            add(pak);
        }
    }
    const fill = await readBytes(packZip(fillLods(paks)));
    entries.push(stored('models_lod_fill.pk3', fill));

    postMessage({line: `Adding ${disc.music.length} music tracks...`});
    for (const {number, file} of disc.music) {
        const header = wavHeader(file.size);
        let raw = 0xffffffff, whole = crcUpdate(0xffffffff, header);
        for (let at = 0; at < file.size; at += CHUNK) {
            const chunk = await readBytes(file.slice(at, at + CHUNK));
            raw = crcUpdate(raw, chunk);
            whole = crcUpdate(whole, chunk);
            progress(chunk.length);
        }
        const track = String(number - MUSIC_FIRST + 1).padStart(2, '0');
        crcs.music[track] = hex(~raw >>> 0);
        entries.push(stored(`music/track${track}.wav`, new Blob([header, file]), ~whole >>> 0));
    }

    const same = kind => Object.entries(knownDisc[kind]).every(([name, crc]) => crcs[kind][name] === crc);
    postMessage({
        done: {files: files.length, tracks: disc.music.length}, crcs, filesMatch: same('files'), musicMatch: same('music'),
        zip: packZip(entries.map(entry => ({...entry, name: GAME + entry.name}))),
    });
}

onmessage = ({data}) => convert(data).catch(error => postMessage({error: error.message || String(error)}));
