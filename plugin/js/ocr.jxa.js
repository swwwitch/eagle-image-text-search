/*
 * macOS の Vision で画像内の文字を読み取る（JavaScript for Automation）
 * 使い方: osascript -l JavaScript ocr.jxa.js <言語,言語> <画像のパス>...
 * 結果: [{ "path": "...", "lines": ["..."] }, { "path": "...", "error": "..." }] を JSON で出力
 */
ObjC.import('Foundation');
ObjC.import('Vision');

function run(argv) {
    var langs = (argv[0] || 'ja-JP,en-US').split(',');
    var out = [];
    for (var i = 1; i < argv.length; i++) {
        out.push(recognize(argv[i], langs));
    }
    return JSON.stringify(out);
}

function recognize(path, langs) {
    try {
        var url = $.NSURL.fileURLWithPath(path);
        var req = $.VNRecognizeTextRequest.alloc.init;
        req.recognitionLevel = 0; /* VNRequestTextRecognitionLevelAccurate */
        req.usesLanguageCorrection = true;
        req.recognitionLanguages = $(langs);
        var handler = $.VNImageRequestHandler.alloc.initWithURLOptions(url, $({}));
        var ok = handler.performRequestsError($([req]), Ref());
        if (!ok) return { path: path, error: 'unreadable' };
        var results = req.results;
        var lines = [];
        for (var j = 0; j < results.count; j++) {
            var candidates = results.objectAtIndex(j).topCandidates(1);
            if (candidates.count) {
                var text = candidates.objectAtIndex(0).string.js.trim();
                if (text) lines.push(text);
            }
        }
        return { path: path, lines: lines };
    } catch (e) {
        return { path: path, error: String(e) };
    }
}
