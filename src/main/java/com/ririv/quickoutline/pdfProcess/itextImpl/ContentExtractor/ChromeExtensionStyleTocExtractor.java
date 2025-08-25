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
    public List<Bookmark> extract(List<LineWithMetadata> lines, int totalPages) {
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }

        List<TextBlock> blocks = aggregateLinesIntoBlocks(lines);
        DocumentStats stats = analyzeDocument(blocks, totalPages);
        List<TextBlock> headings = findHeadings(blocks, stats);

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
            LineWithMetadata currentLine = lines.get(i);
            if (shouldMerge(currentBlock, currentLine)) {
                currentBlock.addLine(currentLine);
            } else {
                blocks.add(currentBlock);
                currentBlock = new TextBlock(currentLine);
            }
        }
        blocks.add(currentBlock);
        return blocks;
    }

    private boolean shouldMerge(TextBlock block, LineWithMetadata nextLine) {
        LineWithMetadata lastLine = block.getLines().get(block.getLines().size() - 1);
        if (lastLine.getPageNum() != nextLine.getPageNum()) return false;

        double verticalGap = lastLine.getY() - nextLine.getY();
        if (verticalGap > lastLine.getStyle().getFontSize() * 1.8) return false;

        if (!lastLine.getStyle().equals(nextLine.getStyle())) {
            if (!lastLine.getStyle().getFontName().equals(nextLine.getStyle().getFontName()) ||
                Math.abs(lastLine.getStyle().getFontSize() - nextLine.getStyle().getFontSize()) > 0.5) {
                return false;
            }
        }

        if (Math.abs(lastLine.getX() - nextLine.getX()) > 5.0) return false;

        String prevText = lastLine.getTextContent().trim();
        if (prevText.endsWith(".") || prevText.endsWith("?") || prevText.endsWith("!")) return false;

        String nextText = nextLine.getTextContent().trim();
        if (nextText.isEmpty() || !Character.isLowerCase(nextText.charAt(0))) {
            return prevText.length() <= 60;
        }

        return true;
    }

    private DocumentStats analyzeDocument(List<TextBlock> blocks, int totalPages) {
        Map<Style, Double> styleScores = new HashMap<>();
        List<Double> lineHeights = new ArrayList<>();
        List<Double> charDensities = new ArrayList<>();

        for (TextBlock block : blocks) {
            if (block.getLines().isEmpty()) continue;
            double area = block.getHeight() * block.getPrimaryLine().getPageSize().getWidth();
            if (area == 0) continue;

            double usageScore = Math.pow(block.getText().length(), 2) / area;
            Style style = block.getPrimaryStyle();
            styleScores.put(style, styleScores.getOrDefault(style, 0.0) + usageScore);

            lineHeights.add((double) block.getHeight());
            if (block.getHeight() > 0) {
                charDensities.add((double) block.getText().length() / block.getHeight());
            }
        }

        Style dominantStyle = styleScores.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(new Style("Default", 10f));

        Collections.sort(lineHeights);
        Collections.sort(charDensities);

        double medianLineHeight = lineHeights.isEmpty() ? 12.0 : lineHeights.get(lineHeights.size() / 2);
        double medianCharDensity = charDensities.isEmpty() ? 1.0 : charDensities.get(charDensities.size() / 2);

        return new DocumentStats(dominantStyle, medianLineHeight, medianCharDensity, totalPages);
    }

    private List<TextBlock> findHeadings(List<TextBlock> blocks, DocumentStats stats) {
        PriorityQueue<HeadingCandidate> candidates = new PriorityQueue<>(Comparator.comparingDouble(HeadingCandidate::getScore));

        for (TextBlock block : blocks) {
            String text = block.getText().trim();
            if (text.isEmpty() || PAGE_NUMBER_PATTERN.matcher(text).matches() || text.length() > 250) {
                continue;
            }

            double score = calculateBlockScore(block, stats);

            // Pure dynamic thresholding: only keep the best N candidates.
            if (candidates.size() < MAX_HEADING_CANDIDATES) {
                candidates.add(new HeadingCandidate(block, score));
            } else if (score > candidates.peek().getScore()) {
                candidates.poll(); // Remove the lowest score candidate
                candidates.add(new HeadingCandidate(block, score));
            }
        }

        // Filter out candidates that are below a certain percentage of the lowest score in the top candidates
        final double finalThreshold = candidates.isEmpty() ? 0 : (candidates.peek().getScore() * 0.1); // Use 10% of lowest score as final gate

        return candidates.stream()
                .filter(c -> c.getScore() > finalThreshold)
                .map(HeadingCandidate::getBlock)
                .collect(Collectors.toList());
    }

    private double calculateBlockScore(TextBlock block, DocumentStats stats) {
        String text = block.getText().trim();
        Style blockStyle = block.getPrimaryStyle();
        double relativeSize = blockStyle.getFontSize() / stats.dominantTextStyle.getFontSize();

        double score = 1.0;
        if (relativeSize > 1.1) score *= (1 + (relativeSize - 1.1) * 2.0);
        if (block.isBold()) score *= 1.5;
        if (text.length() < 80) score *= 1.2;
        if (text.length() < 40) score *= 1.2;
        if (NUMBERING_PATTERN.matcher(text).find()) score *= 1.8;
        if (text.length() > 5 && text.equals(text.toUpperCase()) && !text.matches("[A-Z]")) score *= 1.4;

        if (block.getHeight() > 0) {
            double charDensity = (double) text.length() / block.getHeight();
            if (charDensity < stats.medianCharDensity * 0.8) {
                score *= 1.2;
            }
        }

        if (text.endsWith(".")) score *= 0.5;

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
        float getHeight() {
            if (lines.isEmpty()) return 0f;
            float top = lines.get(0).getY();
            float bottom = lines.get(lines.size() - 1).getY() - lines.get(lines.size() - 1).getStyle().getFontSize();
            return top - bottom;
        }
    }

    private static class DocumentStats {
        final Style dominantTextStyle;
        final double medianLineHeight;
        final double medianCharDensity;
        final int totalPages;

        DocumentStats(Style dominantTextStyle, double medianLineHeight, double medianCharDensity, int totalPages) {
            this.dominantTextStyle = dominantTextStyle;
            this.medianLineHeight = medianLineHeight;
            this.medianCharDensity = medianCharDensity;
            this.totalPages = totalPages;
        }
    }

    private static class HeadingCandidate {
        private final TextBlock block;
        private final double score;
        HeadingCandidate(TextBlock block, double score) { this.block = block; this.score = score; }
        TextBlock getBlock() { return block; }
        double getScore() { return score; }
    }
}
