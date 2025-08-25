package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.*;

import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public class ChromeExtensionStyleTocExtractor implements HeuristicTocExtractor {

    private static final Pattern NUMBERING_PATTERN = Pattern.compile("^\\s*([\\d.]+|[A-Za-z][.]|[IVXLCDM]+[.)]).*");
    private static final Pattern START_HEADING_PATTERN = Pattern.compile("^(1|I|\\s*Abstract|\\s*Introduction)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAGE_NUMBER_PATTERN = Pattern.compile("^\\s*\\d+\\s*$");

    @Override
    public List<Bookmark> extract(List<LineWithMetadata> lines, int totalPages, double threshold) {
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }

        List<TextBlock> blocks = aggregateLinesIntoBlocks(lines);
        DocumentStats stats = analyzeDocument(blocks, totalPages);
        List<TextBlock> headings = findHeadings(blocks, stats);

        headings.sort(Comparator.comparingInt((TextBlock b) -> b.getLines().get(0).getPageNum())
                .thenComparingDouble(b -> -b.getLines().get(0).getY()));

        headings = trimLeadingContent(headings);

        Map<Style, Integer> styleLevels = assignLevelsToStyles(headings);
        return buildBookmarkTree(headings, styleLevels);
    }

    private List<TextBlock> aggregateLinesIntoBlocks(List<LineWithMetadata> lines) {
        List<TextBlock> blocks = new ArrayList<>();
        if (lines.isEmpty()) {
            return blocks;
        }

        TextBlock currentBlock = new TextBlock();
        currentBlock.addLine(lines.get(0));

        for (int i = 1; i < lines.size(); i++) {
            LineWithMetadata prevLine = lines.get(i - 1);
            LineWithMetadata currentLine = lines.get(i);

            boolean sameStyle = prevLine.getStyle().equals(currentLine.getStyle());
            boolean closeVertically = (prevLine.getY() - currentLine.getY()) < (prevLine.getStyle().getFontSize() * 2.0);
            boolean similarIndent = Math.abs(prevLine.getX() - currentLine.getX()) < 10.0;

            if (sameStyle && closeVertically && similarIndent && !currentLine.getTextContent().trim().matches("^\\d+$")) {
                currentBlock.addLine(currentLine);
            } else {
                blocks.add(currentBlock);
                currentBlock = new TextBlock();
                currentBlock.addLine(currentLine);
            }
        }
        blocks.add(currentBlock);
        return blocks;
    }

    private DocumentStats analyzeDocument(List<TextBlock> blocks, int totalPages) {
        Map<Style, Long> styleFrequencies = blocks.stream()
                .filter(b -> b.getText().length() > 150)
                .flatMap(b -> b.getLines().stream())
                .map(LineWithMetadata::getStyle)
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));

        Style bodyStyle = styleFrequencies.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(new Style("Default", 10f));

        return new DocumentStats(bodyStyle, totalPages);
    }

    private double calculateBlockScore(TextBlock block, DocumentStats stats) {
        String text = block.getText().trim();
        Style blockStyle = block.getPrimaryStyle();
        double relativeSize = blockStyle.getFontSize() / stats.bodyStyle.getFontSize();

        double score = 0;
        if (relativeSize > 1.1) score += (relativeSize - 1.1) * 25;
        if (block.isBold()) score += 10;
        if (text.length() < 120) score += 2;
        if (text.length() < 80) score += 5;
        if (text.length() < 50) score += 5;
        if (NUMBERING_PATTERN.matcher(text).find()) score += 15;
        if (text.length() > 5 && text.equals(text.toUpperCase()) && !text.matches("[A-Z]")) score += 10;
        if (text.endsWith(".") || text.endsWith(":") || text.endsWith(",")) score -= 10;

        return score;
    }

    private List<TextBlock> findHeadings(List<TextBlock> blocks, DocumentStats stats) {
        List<HeadingCandidate> candidates = new ArrayList<>();
        final int MAX_CANDIDATES = 200;
        double lowestScoreInCandidates = Double.MAX_VALUE;
        int lowestScoreIndex = -1;

        for (TextBlock block : blocks) {
            String text = block.getText().trim();
            if (text.isEmpty() || PAGE_NUMBER_PATTERN.matcher(text).matches()) {
                continue;
            }

            double score = calculateBlockScore(block, stats);

            if (candidates.size() < MAX_CANDIDATES) {
                candidates.add(new HeadingCandidate(block, score));
                if (score < lowestScoreInCandidates) {
                    lowestScoreInCandidates = score;
                    lowestScoreIndex = candidates.size() - 1;
                }
            } else if (score > lowestScoreInCandidates) {
                candidates.set(lowestScoreIndex, new HeadingCandidate(block, score));
                lowestScoreInCandidates = Double.MAX_VALUE;
                for (int i = 0; i < candidates.size(); i++) {
                    if (candidates.get(i).getScore() < lowestScoreInCandidates) {
                        lowestScoreInCandidates = candidates.get(i).getScore();
                        lowestScoreIndex = i;
                    }
                }
            }
        }

        return candidates.stream()
                .map(HeadingCandidate::getBlock)
                .collect(Collectors.toList());
    }

    private List<TextBlock> trimLeadingContent(List<TextBlock> headings) {
        int firstRealHeadingIndex = -1;
        for (int i = 0; i < headings.size(); i++) {
            String text = headings.get(i).getText();
            if (START_HEADING_PATTERN.matcher(text).find()) {
                firstRealHeadingIndex = i;
                break;
            }
        }
        if (firstRealHeadingIndex != -1) {
            return headings.subList(firstRealHeadingIndex, headings.size());
        }
        return headings;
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
                LineProfile profile = new LineProfile(heading.getLines().get(0), 0);
                headingInfos.add(new HeadingInfo(profile, level));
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
        void addLine(LineWithMetadata line) { lines.add(line); }
        List<LineWithMetadata> getLines() { return lines; }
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