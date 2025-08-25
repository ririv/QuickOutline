package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.subExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextBlock;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

public class TocAnalyser {

    private static final Pattern TOC_DOT_PATTERN = Pattern.compile(".*([.]\\\s*|\\s{2,}){4,}\\s*\\d+\\s*$");

    public void analyzeAndFilter(List<TextBlock> blocks, DocumentStats stats) {
        if (blocks.isEmpty()) {
            return;
        }

        List<TextBlock> potentialTocEntries = new ArrayList<>();
        for (TextBlock block : blocks) {
            if (block.type == 0 && isPotentialTocEntry(block, stats)) {
                potentialTocEntries.add(block);
            }
        }

        // If we find a critical number of TOC-like lines, mark them all.
        if (potentialTocEntries.size() >= 3) {
            for (TextBlock block : potentialTocEntries) {
                block.type = 9; // Mark as Table of Contents entry
            }
        }
    }

    private boolean isPotentialTocEntry(TextBlock block, DocumentStats stats) {
        String text = block.getText().trim();
        if (text.length() > 150 || text.length() < 5) {
            return false;
        }

        // Rule 1: Matches the classic pattern with dots and a page number
        if (TOC_DOT_PATTERN.matcher(text).matches()) {
            return true;
        }

        // Rule 2: Is an "abnormal" paragraph (short, but with heading-like font size)
        // This is a port of the `Lh` function's core idea.
        boolean isAbnormalParagraph = false;
        double prominence = block.getPrimaryStyle().getFontSize();
        if (block.isBold()) prominence +=1;

        if (text.length() < 40 && prominence > stats.dominantTextStyle.getFontSize() + 1) {
            isAbnormalParagraph = true;
        }

        // To be a TOC entry without dots, it must be an abnormal paragraph AND end with a number.
        if (isAbnormalParagraph && text.matches(".*\\s+\\d+\\s*$")) {
             // Check that it's not just a sentence ending in a year.
            return !text.endsWith(".");
        }

        return false;
    }
}
