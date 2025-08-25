package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class HeaderFooterFilter {

    public void filter(List<TextBlock> blocks, DocumentStats stats) {
        if (blocks.isEmpty() || stats.totalPages < 5) { // Don't run on short documents
            return;
        }

        Map<String, Integer> textFrequencies = new HashMap<>();
        // Check top 15% and bottom 15% of the page
        double headerThreshold = stats.dominantTextStyle.getFontSize() * 4;
        double footerThreshold = stats.dominantTextStyle.getFontSize() * 4;

        for (TextBlock block : blocks) {
            float y = block.getY();
            float pageHeight = block.getPrimaryLine().getPageSize().getHeight();
            String text = block.getText().trim();

            if (y > pageHeight - headerThreshold || y < footerThreshold) {
                if (!text.isEmpty() && text.length() < 100) { // Headers/footers are usually short
                    textFrequencies.put(text, textFrequencies.getOrDefault(text, 0) + 1);
                }
            }
        }

        // If a text appears on more than half the pages, it's likely a header or footer.
        int frequencyThreshold = stats.totalPages / 2;
        for (TextBlock block : blocks) {
            String text = block.getText().trim();
            if (textFrequencies.getOrDefault(text, 0) > frequencyThreshold) {
                block.setFiltered(true);
            }
        }
    }
}
