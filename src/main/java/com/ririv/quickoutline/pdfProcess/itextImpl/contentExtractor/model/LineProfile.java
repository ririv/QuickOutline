package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model;

public class LineProfile {
    private final LineWithMetadata line;
    private final double score;

    public LineProfile(LineWithMetadata l, double s) {
        this.line = l;
        this.score = s;
    }

    public LineWithMetadata getLine() { return line; }
    public double getScore() { return score; }
}
