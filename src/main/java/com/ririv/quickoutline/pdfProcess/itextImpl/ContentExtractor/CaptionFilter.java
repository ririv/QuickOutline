package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;
import java.util.regex.Pattern;

public class CaptionFilter {

    // Keywords from JS variables Xh, $h, ci
    private static final Pattern CAPTION_PATTERN = Pattern.compile(
            "^\\s*(figure|fig\\.|table|tbl\\.|chart|graph|scheme|plate|diagram)\\s*\\d+", Pattern.CASE_INSENSITIVE);

    public void filter(List<TextBlock> blocks) {
        for (TextBlock block : blocks) {
            if (CAPTION_PATTERN.matcher(block.getText()).find()) {
                block.setFiltered(true);
            }
        }
    }
}
