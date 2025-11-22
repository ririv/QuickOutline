import { Bookmark } from '../../model/Bookmark';
import { StringConstants } from './StringConstants';
import { Parser } from './methods/Parser';
import { Indent } from './methods/Indent';
import { StdSeq } from './methods/StdSeq';
import { CnSeq } from './methods/CnSeq';

export enum Method {
    SEQ,
    INDENT
}

export class TextProcessor {
    private parser: Parser | null = null;

    private static containsChinese(text: string): boolean {
        return /[一-龥]/.test(text);
    }

    private static preprocess(text: string): string[] {
        const lineList: string[] = [];
        const lines = text.split('\n');
        
        const emptyLineRegex = /^\s*$/;

        for (let line of lines) {
            if (emptyLineRegex.test(line)) continue;
            line = TextProcessor.normalize(line);
            lineList.push(line);
        }
        return lineList;
    }

    private static normalize(line: string): string {
        let newLine = line.replace(/\s+/g, ' ');
        newLine = newLine.replace(/ ?\. ?| ?． ?/g, ".");
        newLine = newLine.replace(/\ufffd/g, "");
        newLine = newLine.trimEnd();
        return newLine;
    }

    private createLinearList(text: string): (Omit<Bookmark, 'children'> & { indent: number })[] {
        const preprocessedText = TextProcessor.preprocess(text);
        const list: (Omit<Bookmark, 'children'> & { indent: number })[] = [];
        if (!this.parser) return list;

        for (const line of preprocessedText) {
            const item = this.parser.parseLine(line);
            if (item) {
                list.push(item);
            }
        }
        return list;
    }

    private convertListToBookmarkTree(linearList: (Omit<Bookmark, 'children'> & { indent: number })[]): Bookmark[] {
        const root: Bookmark[] = [];
        const stack: { item: Bookmark, level: number }[] = []; 

        for (const flatItem of linearList) {
            const item: Bookmark = {
                title: flatItem.title,
                pageNumber: flatItem.pageNumber,
                children: []
            };
            const itemLevel = flatItem.indent;

            while (stack.length > 0 && stack[stack.length - 1].level >= itemLevel) {
                stack.pop();
            }

            if (stack.length === 0) {
                root.push(item);
            } else {
                stack[stack.length - 1].item.children.push(item);
            }

            stack.push({ item: item, level: itemLevel });
        }
        return root;
    }

    public process(text: string, method: Method): Bookmark[] {
        if (method === Method.INDENT) {
            this.parser = new Indent();
        } else {
            if (TextProcessor.containsChinese(text)) {
                this.parser = new CnSeq();
            } else {
                this.parser = new StdSeq();
            }
        }

        const linearList = this.createLinearList(text);
        return this.convertListToBookmarkTree(linearList);
    }
}