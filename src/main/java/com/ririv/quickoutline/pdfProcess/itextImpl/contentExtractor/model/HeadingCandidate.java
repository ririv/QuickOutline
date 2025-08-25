package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model;

public class HeadingCandidate {
    private final TextBlock block;
    private final double score;

    public HeadingCandidate(TextBlock block, double score) {
        this.block = block;
        this.score = score;
    }

    public TextBlock getBlock() { return block; }
    public double getScore() { return score; }
}
