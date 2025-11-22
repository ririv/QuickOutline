import { Parser } from './Parser';

export class Indent implements Parser {
    private isChecked = false;
    private recognizedSingleIndent = "";

    private readonly indentPattern = /^(\s*)?(.*?)(?:[\s.]*(-?[0-9]+))?\s*$/;

    parseLine(line: string) {
        const match = line.match(this.indentPattern);
        if (match) {
            const linePrefix = match[1] || "";
            const title = match[2].trim();
            const pageNumStr = match[3];

            this.checkSingleIndentStr(linePrefix);
            const level = this.getLevelByLinePrefix(linePrefix);

            let pageNumber: number | undefined;
            if (pageNumStr) {
                pageNumber = parseInt(pageNumStr, 10);
            }

            return {
                title: title,
                pageNumber: pageNumber,
                indent: level - 1, // 0-based
            };
        } else {
            console.error(`Format error: "${line}"`);
            return null;
        }
    }

    private checkSingleIndentStr(linePrefix: string) {
        if (!this.isChecked && linePrefix.length > 0) {
            this.recognizedSingleIndent = linePrefix;
            this.isChecked = true;
        }
    }

    private getLevelByLinePrefix(linePrefix: string): number {
        let level = 1;
        if (this.recognizedSingleIndent.length > 0) {
            while (linePrefix.startsWith(this.recognizedSingleIndent)) {
                linePrefix = linePrefix.substring(this.recognizedSingleIndent.length);
                level++;
            }
        }
        return level;
    }
}
