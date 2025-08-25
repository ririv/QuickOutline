package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;
import java.util.regex.Pattern;

public class TocLineFilter {

    private static final Pattern TOC_ENTRY_PATTERN = Pattern.compile(".*([.]\\s*|\\s{2,}){5,}\\s*\\d+\\s*$");

    public void filter(List<TextBlock> blocks) {
        for (TextBlock block : blocks) {
            if (TOC_ENTRY_PATTERN.matcher(block.getText()).matches()) {
                block.setFiltered(true);
            }
        }
    }
}