package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public class TocLineFilter {
    private static final Pattern TOC_ENTRY_PATTERN = Pattern.compile(".*([.]\\s*|\\s{2,}){5,}\\s*\\d+\\s*$");

    private boolean isTocEntry(TextBlock block) {
        return TOC_ENTRY_PATTERN.matcher(block.getText()).matches();
    }

    public List<TextBlock> filter(List<TextBlock> blocks) {
        return blocks.stream()
                .filter(block -> !isTocEntry(block))
                .collect(Collectors.toList());
    }
}
