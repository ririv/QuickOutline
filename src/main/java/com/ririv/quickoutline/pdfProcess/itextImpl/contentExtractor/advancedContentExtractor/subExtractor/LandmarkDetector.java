package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.subExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.model.TextBlock;

import java.util.List;
import java.util.regex.Pattern;

public class LandmarkDetector {

    private static final Pattern ABSTRACT_PATTERN = Pattern.compile("^\\s*(abstract|summary|摘要|要約)\\s*$", Pattern.CASE_INSENSITIVE);
    private static final Pattern CONTENTS_PATTERN = Pattern.compile("^\\s*(contents|table of contents|目录)\\s*$", Pattern.CASE_INSENSITIVE);

    public void filter(List<TextBlock> blocks) {
        for (TextBlock block : blocks) {
            if (block.type == 0) { // Only process unclassified blocks
                String text = block.getText().trim();
                if (ABSTRACT_PATTERN.matcher(text).matches()) {
                    block.type = 5; // Mark as Abstract
                } else if (CONTENTS_PATTERN.matcher(text).matches()) {
                    block.type = 9; // Mark as Table of Contents
                }
            }
        }
    }
}
