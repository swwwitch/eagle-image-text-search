/*
 * macOS の Vision（RecognizeTextRequest、macOS 15 以降）で画像内の文字を読み取る
 * 縦組みの日本語も読み取れる（古い VNRecognizeTextRequest では読み取れない）
 *
 * 使い方: ocr <言語,言語> <画像のパス>...
 * 結果:   [{"path": "...", "lines": ["..."]}, {"path": "...", "error": "..."}] を JSON で出力
 * ビルド: ../build.sh
 */
import Foundation
import Vision

@main
struct OCR {
    static func main() async {
        var args = Array(CommandLine.arguments.dropFirst())
        if args.isEmpty {
            FileHandle.standardError.write("usage: ocr <lang,lang> <path>...\n".data(using: .utf8)!)
            exit(2)
        }
        let langs = args.removeFirst().split(separator: ",").map { Locale.Language(identifier: String($0)) }
        var out: [[String: Any]] = []
        for path in args {
            out.append(await recognize(path: path, langs: langs))
        }
        let data = (try? JSONSerialization.data(withJSONObject: out, options: [])) ?? Data("[]".utf8)
        FileHandle.standardOutput.write(data)
    }

    static func recognize(path: String, langs: [Locale.Language]) async -> [String: Any] {
        var request = RecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = true
        request.recognitionLanguages = langs
        do {
            let observations = try await request.perform(on: URL(fileURLWithPath: path))
            let lines = observations
                .compactMap { $0.topCandidates(1).first?.string.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty }
            return ["path": path, "lines": lines]
        } catch {
            return ["path": path, "error": String(describing: error)]
        }
    }
}
