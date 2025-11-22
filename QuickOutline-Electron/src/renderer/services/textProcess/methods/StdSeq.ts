import { Parser } from './Parser';
import { Seq } from './Seq';
import { StringConstants } from '../StringConstants';

export class StdSeq extends Seq implements Parser {
    private readonly stdPattern = /^(\s*)?(\d+(\.\d+)*\.?)?\s*(.*?)(?:[\s.]*(-?[0-9]+))?\s*$/;

    parseLine(line: string) {
        const match = line.match(this.stdPattern);
        if (match) {
            const seq = match[2] || "";
            const titlePart = match[4];
            const titleWithSeq = (seq + StringConstants.TWO_NORM_SPACE + titlePart).trim();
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
}
