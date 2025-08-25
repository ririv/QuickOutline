package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class BibliographyFilter {

    private static final Pattern YEAR_PATTERN = Pattern.compile("\\b(19|20)\\d{2}\\b");
    private static final Pattern ET_AL_PATTERN = Pattern.compile("et al\\.?", Pattern.CASE_INSENSITIVE);
    private static final Pattern REFERENCES_HEADER_PATTERN = Pattern.compile("^\\s*(references|bibliography|literaturverzeichnis|referencias)\\s*$", Pattern.CASE_INSENSITIVE);

    public void filter(List<TextBlock> blocks, DocumentStats stats) {
        int bibliographyStartBlock = -1;

        // Find the start of the bibliography section
        for (int i = 0; i < blocks.size(); i++) {
            TextBlock block = blocks.get(i);
            String text = block.getText().trim();

            if (isBibliographyHeader(text)) {
                bibliographyStartBlock = i;
                break;
            }
        }

        // If a header is found, filter everything after it.
        if (bibliographyStartBlock != -1) {
            for (int i = bibliographyStartBlock; i < blocks.size(); i++) {
                blocks.get(i).setFiltered(true);
            }
            return; // Stop further processing
        }

        // If no explicit header, use heuristics on the last part of the document
        int startHeuristicIndex = (int) (blocks.size() * 0.75);
        for (int i = startHeuristicIndex; i < blocks.size(); i++) {
            TextBlock block = blocks.get(i);
            if (isBibliographyByHeuristics(block.getText())) {
                // Once we find one, assume the rest is also bibliography
                for (int j = i; j < blocks.size(); j++) {
                    blocks.get(j).setFiltered(true);
                }
                break; 
            }
        }
    }

    private boolean isBibliographyHeader(String text) {
        return REFERENCES_HEADER_PATTERN.matcher(text).matches();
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

        // A line with multiple years, or at least one "et al.", is very likely a reference.
        return yearCount >= 2 || etAlCount >= 1;
    }
}
