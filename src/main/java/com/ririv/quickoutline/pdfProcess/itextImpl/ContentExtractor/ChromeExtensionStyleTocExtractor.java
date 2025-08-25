package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.*;

import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * A TOC extractor that implements the detailed, multi-stage heuristic algorithm
 * inspired by the analysis of the Google Scholar PDF Reader browser extension.
 */
public class ChromeExtensionStyleTocExtractor implements HeuristicTocExtractor {

    // --- Patterns and Constants ---
    private static final Pattern NUMBERING_PATTERN = Pattern.compile("^\\s*([\\d.]+|[A-Za-z][.]|[IVXLCDM]+[.)]).*");
    private static final Pattern START_HEADING_PATTERN = Pattern.compile("^(1|I|\\s*Abstract|\\s*Introduction|\\s*Contents)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAGE_NUMBER_PATTERN = Pattern.compile("^\\s*\\d+\\s*$");
    private static final int MAX_HEADING_CANDIDATES = 200; // For the best-of-N filtering

    @Override
    public List<Bookmark> extract(List<LineWithMetadata> lines, int totalPages, double threshold) {
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }

        List<TextBlock> blocks = aggregateLinesIntoBlocks(lines);
        DocumentStats stats = analyzeDocument(blocks, totalPages);
        List<TextBlock> headings = findHeadings(blocks, stats, threshold);

        headings.sort(Comparator.comparingInt((TextBlock b) -> b.getPrimaryLine().getPageNum())
                .thenComparingDouble(b -> -b.getPrimaryLine().getY()));

        headings = trimLeadingContent(headings);

        Map<Style, Integer> styleLevels = assignLevelsToStyles(headings);
        return buildBookmarkTree(headings, styleLevels);
    }

    private List<TextBlock> aggregateLinesIntoBlocks(List<LineWithMetadata> lines) {
        List<TextBlock> blocks = new ArrayList<>();
        if (lines.isEmpty()) return blocks;

        TextBlock currentBlock = new TextBlock(lines.get(0));

        for (int i = 1; i < lines.size(); i++) {
            LineWithMetadata prevLine = lines.get(i - 1);
            LineWithMetadata currentLine = lines.get(i);

            boolean sameStyle = prevLine.getStyle().equals(currentLine.getStyle());
            boolean closeVertically = (prevLine.getY() - currentLine.getY()) < (prevLine.getStyle().getFontSize() * 2.0);
            boolean similarIndent = Math.abs(prevLine.getX() - currentLine.getX()) < 5.0;
            boolean isContinuation = currentLine.getTextContent().matches("^[a-z].*") || !sameStyle;

            if (sameStyle && closeVertically && similarIndent && isContinuation) {
                currentBlock.addLine(currentLine);
            } else {
                blocks.add(currentBlock);
                currentBlock = new TextBlock(currentLine);
            }
        }
        blocks.add(currentBlock);
        return blocks;
    }

    private DocumentStats analyzeDocument(List<TextBlock> blocks, int totalPages) {
        Map<Style, Long> styleFrequencies = blocks.stream()
                .filter(b -> b.getText().length() > 200)
                .flatMap(b -> b.getLines().stream())
                .map(LineWithMetadata::getStyle)
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));

        Style bodyStyle = styleFrequencies.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(new Style("Default", 10f));

        return new DocumentStats(bodyStyle, totalPages);
    }

    private List<TextBlock> findHeadings(List<TextBlock> blocks, DocumentStats stats, double threshold) {
        PriorityQueue<HeadingCandidate> candidates = new PriorityQueue<>(Comparator.comparingDouble(HeadingCandidate::getScore));

        for (TextBlock block : blocks) {
            String text = block.getText().trim();
            if (text.isEmpty() || PAGE_NUMBER_PATTERN.matcher(text).matches() || text.length() > 250) {
                continue;
            }

            double score = calculateBlockScore(block, stats);

            if (score > threshold) { // Use the passed-in threshold
                if (candidates.size() < MAX_HEADING_CANDIDATES) {
                    candidates.add(new HeadingCandidate(block, score));
                } else if (score > candidates.peek().getScore()) {
                    candidates.poll();
                    candidates.add(new HeadingCandidate(block, score));
                }
            }
        }

        return candidates.stream()
                .map(HeadingCandidate::getBlock)
                .collect(Collectors.toList());
    }

    private double calculateBlockScore(TextBlock block, DocumentStats stats) {
        String text = block.getText().trim();
        Style blockStyle = block.getPrimaryStyle();
        double relativeSize = blockStyle.getFontSize() / stats.bodyStyle.getFontSize();

        double score = 1.0;
        if (relativeSize > 1.1) score *= (1 + (relativeSize - 1.1) * 2.0);
        if (block.isBold()) score *= 1.5;
        if (text.length() < 80) score *= 1.2;
        if (text.length() < 40) score *= 1.2;
        if (NUMBERING_PATTERN.matcher(text).find()) score *= 1.8;
        if (text.length() > 5 && text.equals(text.toUpperCase()) && !text.matches("[A-Z]")) score *= 1.4;
        if (text.endsWith(".") || text.endsWith(",")) score *= 0.5;

        return score;
    }

    private List<TextBlock> trimLeadingContent(List<TextBlock> headings) {
        int firstRealHeadingIndex = -1;
        for (int i = 0; i < headings.size(); i++) {
            if (START_HEADING_PATTERN.matcher(headings.get(i).getText()).find()) {
                firstRealHeadingIndex = i;
                break;
            }
        }
        return firstRealHeadingIndex != -1 ? headings.subList(firstRealHeadingIndex, headings.size()) : headings;
    }

    private Map<Style, Integer> assignLevelsToStyles(List<TextBlock> headings) {
        Set<Style> uniqueStyles = headings.stream()
                .map(TextBlock::getPrimaryStyle)
                .collect(Collectors.toSet());

        List<Style> sortedStyles = new ArrayList<>(uniqueStyles);
        sortedStyles.sort(Comparator.comparing(Style::getFontSize).reversed()
                .thenComparing(Style::getFontName));

        Map<Style, Integer> levelMap = new HashMap<>();
        for (int i = 0; i < sortedStyles.size(); i++) {
            levelMap.put(sortedStyles.get(i), i + 1);
        }
        return levelMap;
    }

    private List<Bookmark> buildBookmarkTree(List<TextBlock> headings, Map<Style, Integer> styleLevels) {
        if (headings.isEmpty()) return Collections.emptyList();

        List<HeadingInfo> headingInfos = new ArrayList<>();
        for (TextBlock heading : headings) {
            int level = styleLevels.getOrDefault(heading.getPrimaryStyle(), -1);
            if (level != -1) {
                headingInfos.add(new HeadingInfo(new LineProfile(heading.getPrimaryLine(), 0), level));
            }
        }

        for (int i = 1; i < headingInfos.size(); i++) {
            HeadingInfo prev = headingInfos.get(i - 1);
            HeadingInfo curr = headingInfos.get(i);
            if (curr.getLevel() == prev.getLevel() && curr.getProfile().getLine().getX() > prev.getProfile().getLine().getX() + 10) {
                curr.setLevel(curr.getLevel() + 1);
            }
        }

        return headingInfos.stream()
                .map(info -> new Bookmark(info.getProfile().getLine().getTextContent().trim(), info.getProfile().getLine().getPageNum(), info.getLevel()))
                .collect(Collectors.toList());
    }

    private static class TextBlock {
        private final List<LineWithMetadata> lines = new ArrayList<>();
        TextBlock(LineWithMetadata initialLine) { addLine(initialLine); }
        void addLine(LineWithMetadata line) { lines.add(line); }
        List<LineWithMetadata> getLines() { return lines; }
        LineWithMetadata getPrimaryLine() { return lines.get(0); }
        String getText() { return lines.stream().map(LineWithMetadata::getTextContent).collect(Collectors.joining(" ")); }
        Style getPrimaryStyle() { return lines.isEmpty() ? new Style("Default", 10f) : lines.get(0).getStyle(); }
        boolean isBold() { return !lines.isEmpty() && getPrimaryStyle().getFontName().toLowerCase().contains("bold"); }
    }

    private static class DocumentStats {
        final Style bodyStyle;
        final int totalPages;
        DocumentStats(Style bodyStyle, int totalPages) { this.bodyStyle = bodyStyle; this.totalPages = totalPages; }
    }

    private static class HeadingCandidate {
        private final TextBlock block;
        private final double score;
        HeadingCandidate(TextBlock block, double score) { this.block = block; this.score = score; }
        TextBlock getBlock() { return block; }
        double getScore() { return score; }
    }
}