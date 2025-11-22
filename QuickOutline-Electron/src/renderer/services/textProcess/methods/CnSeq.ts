import { Parser } from './Parser';
import { Seq } from './Seq';
import { StringConstants } from '../StringConstants';

export class CnSeq extends Seq implements Parser {
    private readonly cnPattern = /^(\s*)?(\S?\s?[零一二三四五六七八九十百千0-9]+\s?(篇|章|节|部分)|[0-9.]+)?\s*(.*?)(?:[\s.]*(-?[0-9]+))?\s*$/;

    parseLine(line: string) {
        const match = line.match(this.cnPattern);
        if (match) {
            let rawSeq = match[2] || "";
            rawSeq = rawSeq.replace(/\s/g, "");
            
            const seq = this.standardizeSeq(rawSeq);
            const titlePart = match[4];
            const titleWithSeq = (rawSeq + StringConstants.TWO_NORM_SPACE + titlePart).trim();
            
            const pageNumStr = match[5];
            let pageNumber: number | undefined;
            if (pageNumStr) {
                pageNumber = parseInt(pageNumStr, 10);
            }

            const level = this.getLevelByStandardSeq(seq);

            return {
                title: titleWithSeq,
                pageNumber: pageNumber,
                indent: level - 1,
            };
        } else {
            console.error(`Format error: "${line}"`);
            return null;
        }
    }

    private standardizeSeq(rawSeq: string): string {
        const pattern = /[0-9.]+/;
        const match = rawSeq.match(pattern);
        if (match) return match[0];
        else return "";
    }
}