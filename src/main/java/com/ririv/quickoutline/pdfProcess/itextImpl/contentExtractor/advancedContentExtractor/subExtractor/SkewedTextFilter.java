package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.subExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextBlock;

import java.util.List;

public class SkewedTextFilter {

    private static final double SKEW_THRESHOLD = 0.05;

    public void filter(List<TextBlock> blocks) {
        for (TextBlock block : blocks) {
            if (block.getSkew() > SKEW_THRESHOLD) {
                block.type = 12; // Mark as Other Filtered Content
            }
        }
    }
}
