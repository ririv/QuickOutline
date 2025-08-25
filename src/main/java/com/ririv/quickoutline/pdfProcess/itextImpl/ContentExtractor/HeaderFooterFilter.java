package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.LineWithMetadata;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.Style;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

public class HeaderFooterFilter {

    private static final Pattern COPYRIGHT_PATTERN = Pattern.compile("copyright|\\u00a9", Pattern.CASE_INSENSITIVE);
    private static final Pattern FIGURE_TABLE_PATTERN = Pattern.compile("^(figure|table|fig\\.|tbl\\.)", Pattern.CASE_INSENSITIVE);

    private static class PageCandidate {
        final List<TextBlock> blocks = new ArrayList<>();
        TextBlock firstCandidate = null;
    }

    public void filter(List<TextBlock> allBlocks, DocumentStats stats) {
        if (allBlocks.isEmpty() || stats.totalPages < 5) {
            return;
        }

        Map<String, List<TextBlock>> potentialRepetitiveLines = new HashMap<>();
        Map<String, Integer> fontStyleOccurrences = new HashMap<>();
        List<PageCandidate> candidatesByPage = new ArrayList<>();

        // Pass 1: Collect candidates and features
        collectCandidates(allBlocks, stats, potentialRepetitiveLines, fontStyleOccurrences, candidatesByPage);

        // Pass 2: Decide and mark based on repetition and feature frequency
        decideAndMark(allBlocks, stats, potentialRepetitiveLines, fontStyleOccurrences, candidatesByPage);
    }

    private void collectCandidates(List<TextBlock> allBlocks, DocumentStats stats, Map<String, List<TextBlock>> potentialRepetitiveLines, Map<String, Integer> fontStyleOccurrences, List<PageCandidate> candidatesByPage) {
        for (int i = 0; i < stats.totalPages; i++) {
            candidatesByPage.add(new PageCandidate());
        }

        for (TextBlock block : allBlocks) {
            if (block.getLines().isEmpty()) continue;

            int pageIndex = block.getPrimaryLine().getPageNum() - 1;
            PageCandidate pageCandidates = candidatesByPage.get(pageIndex);

            if (isLikelyHeaderOrFooter(block, stats)) {
                pageCandidates.blocks.add(block);
                if (pageCandidates.firstCandidate == null) {
                    pageCandidates.firstCandidate = block;
                }

                String normalizedText = generalize(block.getText());
                potentialRepetitiveLines.computeIfAbsent(normalizedText, k -> new ArrayList<>()).add(block);

                // Record font styles
                for (LineWithMetadata line : block.getLines()) {
                    String styleKey = line.getStyle().toString();
                    fontStyleOccurrences.put(styleKey, fontStyleOccurrences.getOrDefault(styleKey, 0) + 1);
                }
            }
        }
    }

    private void decideAndMark(List<TextBlock> allBlocks, DocumentStats stats, Map<String, List<TextBlock>> potentialRepetitiveLines, Map<String, Integer> fontStyleOccurrences, List<PageCandidate> candidatesByPage) {
        int minOccurrences = Math.max(2, stats.totalPages / 3);

        for (PageCandidate pageCandidates : candidatesByPage) {
            for (TextBlock block : pageCandidates.blocks) {
                if (block.isFiltered()) continue;

                // Rule A: Copyright notice
                if (COPYRIGHT_PATTERN.matcher(block.getText()).find()) {
                    block.setFiltered(true);
                    continue;
                }

                // Rule B: Cross-page repetition
                String normalizedText = generalize(block.getText());
                List<TextBlock> matches = potentialRepetitiveLines.get(normalizedText);
                if (matches != null && matches.size() > 1) {
                    boolean matchedOnAnotherPage = false;
                    for (TextBlock match : matches) {
                        if (match.getPrimaryLine().getPageNum() != block.getPrimaryLine().getPageNum()) {
                            if (isGeometricallySimilar(block, match)) {
                                matchedOnAnotherPage = true;
                                break;
                            }
                        }
                    }
                    if (matchedOnAnotherPage) {
                        block.setFiltered(true);
                        continue;
                    }
                }

                // Rule C: Composed of high-frequency features
                if (isComposedOfFrequentFeatures(block, fontStyleOccurrences, minOccurrences)) {
                    block.setFiltered(true);
                }
            }
        }
    }

    private boolean isLikelyHeaderOrFooter(TextBlock block, DocumentStats stats) {
        float y = block.getY();
        float pageHeight = block.getPrimaryLine().getPageSize().getHeight();
        double headerYThreshold = pageHeight * 0.90;
        double footerYThreshold = pageHeight * 0.10;

        if (y > headerYThreshold || y < footerYThreshold) {
            if (block.getLines().size() >= 3 || FIGURE_TABLE_PATTERN.matcher(block.getText()).find()) {
                return false;
            }
            return true;
        }
        return false;
    }

    private boolean isGeometricallySimilar(TextBlock b1, TextBlock b2) {
        if (Math.abs(b1.getPrimaryStyle().getFontSize() - b2.getPrimaryStyle().getFontSize()) > 1.0) return false;
        float y1 = b1.getY();
        float y2 = b2.getY();
        float pageHeight1 = b1.getPrimaryLine().getPageSize().getHeight();
        float pageHeight2 = b2.getPrimaryLine().getPageSize().getHeight();

        // Check if both are in header or both in footer region relative to their page height
        boolean b1IsHeader = y1 > pageHeight1 * 0.8;
        boolean b2IsHeader = y2 > pageHeight2 * 0.8;
        boolean b1IsFooter = y1 < pageHeight1 * 0.2;
        boolean b2IsFooter = y2 < pageHeight2 * 0.2;

        return (b1IsHeader && b2IsHeader) || (b1IsFooter && b2IsFooter);
    }

    private boolean isComposedOfFrequentFeatures(TextBlock block, Map<String, Integer> fontStyleOccurrences, int minOccurrences) {
        for (LineWithMetadata line : block.getLines()) {
            if (fontStyleOccurrences.getOrDefault(line.getStyle().toString(), 0) < minOccurrences) {
                return false; // If any part of the block is not a frequent style, it fails the test
            }
        }
        return true;
    }

    private String generalize(String text) {
        return text.trim().replaceAll("\\d+", "#N#");
    }
}
