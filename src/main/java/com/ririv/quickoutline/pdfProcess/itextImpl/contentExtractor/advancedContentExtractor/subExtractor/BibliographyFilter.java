package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.subExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextBlock;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class BibliographyFilter {

    private static final Pattern YEAR_PATTERN = Pattern.compile("\\b(19|20)\\d{2}\\b");
    private static final Pattern ET_AL_PATTERN = Pattern.compile("et al\\.?", Pattern.CASE_INSENSITIVE);
    private static final Pattern REFERENCES_HEADER_PATTERN = Pattern.compile("^\\s*(references|bibliography|literaturverzeichnis|referencias)\\s*$", Pattern.CASE_INSENSITIVE);

    public void filter(List<TextBlock> blocks, DocumentStats stats) {
        int bibliographyStartBlock = -1;

        for (int i = 0; i < blocks.size(); i++) {
            TextBlock block = blocks.get(i);
            if (block.type != 0) continue;
            String text = block.getText();

            if (isBibliographyHeader(text)) {
                bibliographyStartBlock = i;
                break;
            }

            if (isBibliographyByHeuristics(text)) {
                if (block.getPrimaryLine().getPageNum() > stats.totalPages * 0.75) {
                    bibliographyStartBlock = i;
                    break;
                }
            }
        }

        if (bibliographyStartBlock != -1) {
            for (int i = bibliographyStartBlock; i < blocks.size(); i++) {
                blocks.get(i).type = 10; // Mark as Bibliography
            }
        }
    }

    private boolean isBibliographyHeader(String text) {
        return REFERENCES_HEADER_PATTERN.matcher(text.trim()).matches();
    }

    private boolean isBibliographyByHeuristics(String text) {
        Matcher yearMatcher = YEAR_PATTERN.matcher(text);
        int yearCount = 0;
        while (yearMatcher.find()) {
            yearCount++;
        }

        Matcher etAlMatcher = ET_AL_PATTERN.matcher(text);
        int etAlCount = 0;
        while (etAlMatcher.find()) {
            etAlCount++;
        }

        return yearCount >= 2 || etAlCount >= 1;
    }
}