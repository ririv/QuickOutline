import { Bookmark } from '../../../model/Bookmark';

export interface Parser {
    parseLine(line: string): Omit<Bookmark, 'children'> & { indent: number } | null;
}
