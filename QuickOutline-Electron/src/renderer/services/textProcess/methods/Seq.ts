export class Seq {
    getLevelByStandardSeq(seq: string | null): number {
        if (seq && seq.endsWith(".")) {
            seq = seq.substring(0, seq.length - 1); // Remove trailing dot
        }
        let level = 1;
        if (!seq || seq.length === 0) {
            return level;
        } else {
            // Count dots
            // JS string split limit works differently than Java, be careful.
            // Java: "1.2.3".split("\\.") -> ["1", "2", "3"] -> length 3. Dots = length - 1 = 2.
            // Logic: while (seq.contains(".")) ...
            let tempSeq = seq;
            while (tempSeq.includes(".")) {
                tempSeq = tempSeq.replace(".", "");
                level++;
            }
            return level;
        }
    }
}
