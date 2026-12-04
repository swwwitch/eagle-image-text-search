/* 画面の操作。読み取りの処理は core.js */

const STRINGS = {
    ja: {
        lead: 'ライブラリー内の画像の文字を読み取り、各画像のメモに書き込みます。書き込んだあとは、Eagle の検索欄で画像内の文字を検索できます。',
        statImages: '対象の画像',
        statRead: '読み取り済み',
        statText: '文字があった画像',
        modeNew: '新しい画像だけ',
        modeAll: 'すべて読み直す',
        modeNewNote: 'まだ読み取っていない画像と、ファイルを差し替えた画像を読み取ります。',
        modeAllNote: 'すべての画像を読み取り直し、メモの読み取った文字を書き換えます。',
        start: '読み取りを始める',
        stop: '止める',
        stopping: '止めています…',
        preparing: '画像を確かめています…',
        count: (done, total) => `${fmt(done)} / ${fmt(total)} 枚`,
        remaining: (s) => `残り ${duration(s)}`,
        minutes: (m) => `約${m}分`,
        seconds: () => '1分未満',
        hours: (h, m) => `約${h}時間${m}分`,
        finished: (s) => `読み取りが終わりました。\n${fmt(s.done)} 枚を読み取り、${fmt(s.withText)} 枚で文字が見つかりました。`,
        nothing: '新しく読み取る画像はありません。',
        stopped: (s) => `途中で止めました（${fmt(s.done)} / ${fmt(s.total)} 枚）。\nもう一度始めると、続きから読み取ります。`,
        errors: (n, list) => `\n読み取れなかった画像：${fmt(n)} 枚${list ? '（' + list + '）' : ''}`,
        failed: (e) => `読み取りができませんでした。\n${e}`,
        note1: '対象の形式：JPEG・PNG・GIF・HEIC・WebP・AVIF・TIFF・BMP・PSD',
        note2: '読み取った文字は、メモの「--- OCR ---」の行の下に入ります。元のメモはそのまま残ります。',
        note3: '文字の読み取りには macOS の機能を使います。画像を外部に送ることはありません。',
        note4: '縦組みの文字は、macOS 15 以降で読み取れます。1.0.0 で読み取った画像は、［新しい画像だけ］でも読み直します。',
        remove: '読み取った文字をメモからすべて消す',
        removeConfirm: 'もう一度押すと消します',
        removing: (done, total) => `消しています… ${fmt(done)} / ${fmt(total)} 枚`,
        removed: (n) => `${fmt(n)} 枚のメモから、読み取った文字を消しました。`,
    },
    en: {
        lead: 'Reads the text in the images of your library and writes it to each image\'s notes. You can then find images by their text using Eagle\'s search field.',
        statImages: 'Images',
        statRead: 'Already read',
        statText: 'With text',
        modeNew: 'New images only',
        modeAll: 'Read all again',
        modeNewNote: 'Reads images that have not been read yet and images whose files were replaced.',
        modeAllNote: 'Reads every image again and rewrites the text in their notes.',
        start: 'Start reading',
        stop: 'Stop',
        stopping: 'Stopping…',
        preparing: 'Checking images…',
        count: (done, total) => `${fmt(done)} / ${fmt(total)} images`,
        remaining: (s) => `${duration(s)} left`,
        minutes: (m) => `about ${m} min`,
        seconds: () => 'less than a minute',
        hours: (h, m) => `about ${h} h ${m} min`,
        finished: (s) => `Finished.\nRead ${fmt(s.done)} images; ${fmt(s.withText)} contained text.`,
        nothing: 'There are no new images to read.',
        stopped: (s) => `Stopped (${fmt(s.done)} / ${fmt(s.total)}).\nStart again to continue where you left off.`,
        errors: (n, list) => `\nCould not read ${fmt(n)} images${list ? ' (' + list + ')' : ''}.`,
        failed: (e) => `Reading failed.\n${e}`,
        note1: 'Formats: JPEG, PNG, GIF, HEIC, WebP, AVIF, TIFF, BMP, PSD',
        note2: 'The text is added below a "--- OCR ---" line in the notes. Your own notes are kept.',
        note3: 'Text recognition uses macOS on your Mac. No images are sent anywhere.',
        note4: 'Vertical Japanese/Chinese text is read on macOS 15 or later. Images read by version 1.0.0 are read again even with "New images only".',
        remove: 'Remove all recognized text from notes',
        removeConfirm: 'Click again to remove',
        removing: (done, total) => `Removing… ${fmt(done)} / ${fmt(total)}`,
        removed: (n) => `Removed the recognized text from ${fmt(n)} notes.`,
    },
};

let T = STRINGS.en;
let core = null;
let pluginPath = '';
let mode = 'new';
let running = false;
let stopRequested = false;
let removeArmed = null;

function fmt(n) {
    return Number(n || 0).toLocaleString();
}

function duration(seconds) {
    if (seconds < 60) return T.seconds();
    const m = Math.round(seconds / 60);
    if (m < 60) return T.minutes(m);
    return T.hours(Math.floor(m / 60), m % 60);
}

const $ = (id) => document.getElementById(id);

function applyTheme() {
    document.body.classList.toggle('dark', !!(eagle.app.isDarkColors && eagle.app.isDarkColors()));
}

function applyStrings() {
    document.querySelectorAll('[data-t]').forEach((el) => {
        const v = T[el.dataset.t];
        if (typeof v === 'string') el.textContent = v;
    });
    $('mode-note').textContent = mode === 'new' ? T.modeNewNote : T.modeAllNote;
}

async function refreshStats() {
    try {
        const s = await core.countTargets(eagle);
        $('stat-images').textContent = fmt(s.images);
        $('stat-read').textContent = fmt(s.read);
        $('stat-text').textContent = fmt(s.withText);
    } catch (e) {
        console.error(e);
    }
}

function setMode(next) {
    mode = next;
    document.querySelectorAll('.mode').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === mode));
    $('mode-note').textContent = mode === 'new' ? T.modeNewNote : T.modeAllNote;
}

function setRunning(on) {
    running = on;
    const start = $('start');
    start.textContent = on ? T.stop : T.start;
    start.classList.toggle('is-running', on);
    start.disabled = false;
    document.querySelectorAll('.mode').forEach((b) => { b.disabled = on; });
    $('remove').disabled = on;
}

function showMessage(text) {
    const el = $('message');
    el.hidden = !text;
    el.textContent = text || '';
}

function showProgress(done, total, current, startedAt) {
    $('progress').hidden = false;
    $('fill').style.width = total ? (done / total * 100) + '%' : '0';
    let line = T.count(done, total);
    if (startedAt && done > 0 && done < total) {
        const perItem = (Date.now() - startedAt) / 1000 / done;
        line += '　' + T.remaining(perItem * (total - done));
    }
    $('count').textContent = line;
    $('current').textContent = current || '';
}

function errorText(state) {
    if (!state.errors) return '';
    const list = state.errorList.slice(0, 5).join('、') + (state.errorList.length > 5 ? '…' : '');
    return T.errors(state.errors, list);
}

async function startReading() {
    stopRequested = false;
    setRunning(true);
    showMessage('');
    showProgress(0, 0, T.preparing);
    let startedAt = 0;
    try {
        const state = await core.scanLibrary(eagle, {
            mode,
            pluginPath,
            shouldStop: () => stopRequested,
            onProgress: (s) => {
                if (s.phase === 'preparing') {
                    showProgress(0, 0, T.preparing + (s.current ? '　' + s.current : ''));
                } else {
                    if (!startedAt) startedAt = Date.now();
                    showProgress(s.done, s.total, s.current, startedAt);
                }
            },
        });
        if (state.stopped) showMessage(T.stopped(state) + errorText(state));
        else if (state.total === 0) showMessage(T.nothing + errorText(state));
        else showMessage(T.finished(state) + errorText(state));
        if (state.total === 0) $('progress').hidden = true;
    } catch (e) {
        console.error(e);
        showMessage(T.failed(e && e.message ? e.message : e));
    }
    setRunning(false);
    await refreshStats();
}

async function removeText() {
    const btn = $('remove');
    if (!removeArmed) {
        btn.textContent = T.removeConfirm;
        btn.classList.add('is-confirm');
        removeArmed = setTimeout(disarmRemove, 4000);
        return;
    }
    disarmRemove();
    setRunning(true);
    $('start').disabled = true;
    showMessage('');
    try {
        const state = await core.removeAll(eagle, {
            onProgress: (s) => showMessage(T.removing(s.done, s.total)),
        });
        showMessage(T.removed(state.done));
    } catch (e) {
        console.error(e);
        showMessage(T.failed(e && e.message ? e.message : e));
    }
    $('progress').hidden = true;
    setRunning(false);
    await refreshStats();
}

function disarmRemove() {
    clearTimeout(removeArmed);
    removeArmed = null;
    const btn = $('remove');
    btn.textContent = T.remove;
    btn.classList.remove('is-confirm');
}

eagle.onPluginCreate(async (plugin) => {
    pluginPath = plugin.path;
    core = require(pluginPath + '/js/core.js');
    T = String(eagle.app.locale || '').startsWith('ja') ? STRINGS.ja : STRINGS.en;
    document.documentElement.lang = T === STRINGS.ja ? 'ja' : 'en';
    applyTheme();
    applyStrings();
    setRunning(false);

    document.querySelectorAll('.mode').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    $('start').addEventListener('click', () => {
        if (!running) {
            startReading();
        } else {
            stopRequested = true;
            $('start').textContent = T.stopping;
            $('start').disabled = true;
        }
    });
    $('remove').addEventListener('click', removeText);

    await refreshStats();
});

eagle.onPluginShow(() => {
    if (core && !running) refreshStats();
});

eagle.onThemeChanged(() => applyTheme());

eagle.onLibraryChanged(() => {
    if (running) stopRequested = true;
    else if (core) refreshStats();
});
