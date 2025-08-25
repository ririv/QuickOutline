package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;

public class SkewedTextFilter {

    // From JS: a.da()>1. Skew here is a sum of squares, so the threshold is different.
    private static final double SKEW_THRESHOLD = 0.05;

    public void filter(List<TextBlock> blocks) {
        for (TextBlock block : blocks) {
            if (block.getSkew() > SKEW_THRESHOLD) {
                block.type = 12; // Mark as other filtered content
            }
        }
    }
}