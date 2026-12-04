/*
 * 画像内の文字を読み取り、Eagle のメモに書き込む処理の本体
 * UI（plugin.js）から使う。eagle オブジェクトは引数で受け取る（テストで差し替えるため）
 */
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFile } = require('child_process');

/* メモの中で、読み取った文字の始まりを示す行。この行より後ろを書き換える */
const MARKER = '--- OCR ---';

/* macOS（ImageIO）が開ける画像の拡張子 */
const IMAGE_EXTS = new Set([
    'jpg', 'jpeg', 'jfif', 'png', 'gif', 'bmp', 'tif', 'tiff',
    'heic', 'heif', 'webp', 'avif', 'psd',
]);

const BATCH_SIZE = 8;        /* 1回の osascript で読む枚数 */
const CONCURRENCY = 3;       /* 同時に動かす osascript の数 */
const BATCH_TIMEOUT = 180000;
const MAX_CHARS = 10000;     /* メモに書く文字数の上限 */

/* Eagle の表示言語から、読み取る言語の順番を決める */
function languagesFor(locale) {
    const map = {
        ja_JP: ['ja-JP', 'en-US'],
        zh_CN: ['zh-Hans', 'en-US'],
        zh_TW: ['zh-Hant', 'en-US'],
        ko_KR: ['ko-KR', 'en-US'],
        de_DE: ['de-DE', 'en-US'],
        es_ES: ['es-ES', 'en-US'],
        ru_RU: ['ru-RU', 'en-US'],
    };
    return map[locale] || ['en-US', 'ja-JP'];
}

/* メモを「元のメモ」と「読み取った文字」に分ける */
function splitAnnotation(annotation) {
    const text = annotation || '';
    const lines = text.split('\n');
    const at = lines.findIndex((line) => line.trim() === MARKER);
    if (at < 0) return { base: text, ocr: null };
    return {
        base: lines.slice(0, at).join('\n').replace(/\s+$/, ''),
        ocr: lines.slice(at + 1).join('\n'),
    };
}

/* 元のメモの後ろに、読み取った文字を足す。文字がなければ元のメモだけ */
function joinAnnotation(base, lines) {
    if (!lines || !lines.length) return base;
    let text = lines.join('\n');
    if (text.length > MAX_CHARS) text = text.slice(0, MAX_CHARS);
    return (base ? base + '\n\n' : '') + MARKER + '\n' + text;
}

function hasOcr(annotation) {
    return splitAnnotation(annotation).ocr !== null;
}

/* 読み取り済みの記録。ライブラリーごとに1つの JSON をユーザーのフォルダーに置く */
class Cache {
    constructor(libraryPath) {
        const dir = path.join(os.homedir(), 'Library', 'Application Support', 'Eagle Image Text Search');
        const key = crypto.createHash('sha1').update(libraryPath || '').digest('hex').slice(0, 16);
        this.dir = dir;
        this.file = path.join(dir, key + '.json');
        this.data = {};
        this.dirty = false;
    }
    async load() {
        try {
            this.data = JSON.parse(await fsp.readFile(this.file, 'utf8')).items || {};
        } catch (e) {
            this.data = {};
        }
        return this;
    }
    get(id) { return this.data[id]; }
    set(id, stamp) { this.data[id] = stamp; this.dirty = true; }
    clear() { this.data = {}; this.dirty = true; }
    async save() {
        if (!this.dirty) return;
        await fsp.mkdir(this.dir, { recursive: true });
        const tmp = this.file + '.tmp';
        await fsp.writeFile(tmp, JSON.stringify({ version: 1, items: this.data }));
        await fsp.rename(tmp, this.file);
        this.dirty = false;
    }
}

/* ファイルが差し替えられたかを見分けるための印（大きさと更新日時） */
async function fileStamp(filePath) {
    const st = await fsp.stat(filePath);
    return st.size + '-' + Math.round(st.mtimeMs);
}

function runOcr(scriptPath, langs, paths) {
    return new Promise((resolve, reject) => {
        execFile('/usr/bin/osascript', ['-l', 'JavaScript', scriptPath, langs.join(','), ...paths],
            { maxBuffer: 64 * 1024 * 1024, timeout: BATCH_TIMEOUT },
            (err, stdout) => {
                if (err) return reject(err);
                try {
                    resolve(JSON.parse(stdout));
                } catch (e) {
                    reject(new Error('OCR output could not be parsed'));
                }
            });
    });
}

function isTarget(item) {
    return item && !item.isDeleted && IMAGE_EXTS.has(String(item.ext || '').toLowerCase());
}

/*
 * ライブラリー全体を読み取る
 * options.mode: 'new'（まだ読んでいない画像・差し替えた画像だけ）または 'all'（すべて読み直す）
 * options.onProgress(state), options.shouldStop()
 */
async function scanLibrary(eagle, options) {
    const mode = options.mode || 'new';
    const onProgress = options.onProgress || (() => {});
    const shouldStop = options.shouldStop || (() => false);
    const langs = options.langs || languagesFor(eagle.app && eagle.app.locale);
    const scriptPath = options.scriptPath;

    const state = {
        phase: 'preparing', total: 0, done: 0, withText: 0, errors: 0,
        skipped: 0, current: '', stopped: false, errorList: [],
    };
    onProgress(state);

    const cache = await new Cache(eagle.library.path).load();
    const items = (await eagle.item.getAll()).filter(isTarget);

    /* 読む画像を選ぶ */
    const todo = [];
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (shouldStop()) { state.stopped = true; break; }
        let stamp;
        try {
            stamp = await fileStamp(item.filePath);
        } catch (e) {
            state.errors++;
            state.errorList.push(item.name + '.' + item.ext);
            continue;
        }
        if (mode === 'new') {
            const cached = cache.get(item.id);
            if (cached === stamp) { state.skipped++; continue; }
            if (cached === undefined && hasOcr(item.annotation)) {
                cache.set(item.id, stamp);
                state.skipped++;
                continue;
            }
        }
        todo.push({ id: item.id, path: item.filePath, name: item.name + '.' + item.ext, stamp });
        if (i % 500 === 0) { state.current = item.name; onProgress(state); }
    }

    state.phase = 'reading';
    state.total = todo.length;
    state.current = '';
    onProgress(state);

    const batches = [];
    for (let i = 0; i < todo.length; i += BATCH_SIZE) batches.push(todo.slice(i, i + BATCH_SIZE));

    let next = 0;
    const worker = async () => {
        while (next < batches.length && !state.stopped) {
            if (shouldStop()) { state.stopped = true; break; }
            const batch = batches[next++];
            state.current = batch[0].name;
            onProgress(state);
            let results;
            try {
                results = await runOcr(scriptPath, langs, batch.map((t) => t.path));
            } catch (e) {
                results = batch.map((t) => ({ path: t.path, error: String(e.message || e) }));
            }
            for (const t of batch) {
                const r = results.find((x) => x.path === t.path);
                if (!r || r.error) {
                    state.errors++;
                    state.errorList.push(t.name);
                } else {
                    try {
                        await writeResult(eagle, t.id, r.lines);
                        cache.set(t.id, t.stamp);
                        if (r.lines.length) state.withText++;
                    } catch (e) {
                        state.errors++;
                        state.errorList.push(t.name);
                    }
                }
                state.done++;
            }
            await cache.save();
            onProgress(state);
        }
    };
    await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    await cache.save();

    state.phase = 'finished';
    state.current = '';
    onProgress(state);
    return state;
}

/* 書き込む直前にメモを取り直し、その間にメモを書き換えていても消さないようにする */
async function writeResult(eagle, id, lines) {
    const item = await eagle.item.getById(id);
    if (!item || item.isDeleted) return;
    const before = item.annotation || '';
    const after = joinAnnotation(splitAnnotation(before).base, lines);
    if (after === before) return;
    item.annotation = after;
    await item.save();
}

/* 読み取った文字をメモからすべて消す */
async function removeAll(eagle, options) {
    const onProgress = (options && options.onProgress) || (() => {});
    const shouldStop = (options && options.shouldStop) || (() => false);
    const state = { phase: 'removing', total: 0, done: 0, errors: 0, stopped: false };
    const items = (await eagle.item.getAll()).filter((item) => !item.isDeleted && hasOcr(item.annotation));
    state.total = items.length;
    onProgress(state);
    for (const item of items) {
        if (shouldStop()) { state.stopped = true; break; }
        try {
            item.annotation = splitAnnotation(item.annotation).base;
            await item.save();
        } catch (e) {
            state.errors++;
        }
        state.done++;
        if (state.done % 20 === 0) onProgress(state);
    }
    const cache = await new Cache(eagle.library.path).load();
    cache.clear();
    await cache.save();
    state.phase = 'finished';
    onProgress(state);
    return state;
}

/* 対象の画像の数と、読み取り済み（文字なしを含む）の数 */
async function countTargets(eagle) {
    const cache = await new Cache(eagle.library.path).load();
    const items = await eagle.item.getAll();
    let images = 0, read = 0, withText = 0;
    for (const item of items) {
        if (!isTarget(item)) continue;
        images++;
        const ocr = hasOcr(item.annotation);
        if (ocr) withText++;
        if (ocr || cache.get(item.id) !== undefined) read++;
    }
    return { images, read, withText };
}

module.exports = {
    MARKER, IMAGE_EXTS, languagesFor, splitAnnotation, joinAnnotation, hasOcr,
    scanLibrary, removeAll, countTargets, runOcr,
};
