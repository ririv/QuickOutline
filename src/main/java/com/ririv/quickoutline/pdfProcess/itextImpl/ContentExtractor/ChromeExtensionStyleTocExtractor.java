package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.*;

import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public class ChromeExtensionStyleTocExtractor implements HeuristicTocExtractor {

    private static final Pattern NUMBERING_PATTERN = Pattern.compile("^\\s*([\\d.]+|[A-Za-z][.]|[IVXLCDM]+[.)]).*");
    private static final Pattern START_HEADING_PATTERN = Pattern.compile("^(1|I|\\s*Abstract|\\s*Introduction|\\s*Contents)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAGE_NUMBER_PATTERN = Pattern.compile("^\\s*\\d+\\s*$");
    private static final int MAX_HEADING_CANDIDATES = 200;

    @Override
    public List<Bookmark> extract(List<LineWithMetadata> lines, int totalPages, double threshold) {
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }

        List<TextBlock> initialBlocks = aggregateLinesIntoBlocks(lines, null, false);
        DocumentStats stats = analyzeDocument(initialBlocks, totalPages);
        List<TextBlock> blocks = aggregateLinesIntoBlocks(lines, stats, true);

        List<TextBlock> headings = findHeadings(blocks, stats, threshold);

        headings.sort(Comparator.comparingInt((TextBlock b) -> b.getPrimaryLine().getPageNum())
                .thenComparingDouble(b -> -b.getPrimaryLine().getY()));

        headings = trimLeadingContent(headings);

        Map<Style, Integer> styleLevels = assignLevelsToStyles(headings);
        return buildBookmarkTree(headings, styleLevels);
    }

    private List<TextBlock> aggregateLinesIntoBlocks(List<LineWithMetadata> lines, DocumentStats stats, boolean useRefinedLogic) {
        List<TextBlock> blocks = new ArrayList<>();
        if (lines.isEmpty()) return blocks;

        TextBlock currentBlock = new TextBlock(lines.get(0));

        for (int i = 1; i < lines.size(); i++) {
            LineWithMetadata currentLine = lines.get(i);
            if (shouldMerge(currentBlock, currentLine, stats, useRefinedLogic)) {
                currentBlock.addLine(currentLine);
            } else {
                blocks.add(currentBlock);
                currentBlock = new TextBlock(currentLine);
            }
        }
        blocks.add(currentBlock);
        return blocks;
    }

    private boolean shouldMerge(TextBlock block, LineWithMetadata nextLine, DocumentStats stats, boolean useRefinedLogic) {
        if (!useRefinedLogic || stats == null) { // Fallback to simple logic if stats are not available
            LineWithMetadata lastLine = block.getLines().get(block.getLines().size() - 1);
            if (lastLine.getPageNum() != nextLine.getPageNum()) return false;
            double verticalGap = lastLine.getY() - nextLine.getY();
            return verticalGap <= lastLine.getStyle().getFontSize() * 1.8;
        }

        LineWithMetadata lastLine = block.getLines().get(block.getLines().size() - 1);
        if (lastLine.getPageNum() != nextLine.getPageNum()) return false;

        double verticalGap = lastLine.getY() - nextLine.getY();
        double threshold = calculateMergeThreshold(block, new TextBlock(nextLine), stats);

        return verticalGap <= threshold;
    }

    private double calculateMergeThreshold(TextBlock b1, TextBlock b2, DocumentStats stats) {
        float b1Height = b1.getHeight();
        int b1Lines = b1.getLines().size();
        if (b1Lines == 0) return 0;
        float b1FontSize = b1.getPrimaryStyle().getFontSize();

        double r = (Math.max(1.3 * (b1Height / b1Lines), stats.medianLineHeight) + 1.3 * b1FontSize) / 2.0;

        boolean similarAlignment = Math.abs(b1.getX() - b2.getX()) < 2.0 && Math.abs(b1.getWidth() - b2.getWidth()) < 10.0;
        if (similarAlignment) {
            r *= 1.3;
        }

        if (b1.getCharPattern().getPatternType() != b2.getCharPattern().getPatternType()) {
            r /= 1.5;
        }

        if (NUMBERING_PATTERN.matcher(b2.getText()).matches()) {
             r /= 1.3;
        }

        return r;
    }

    private DocumentStats analyzeDocument(List<TextBlock> blocks, int totalPages) {
        Map<Style, Double> styleScores = new HashMap<>();
        List<Double> lineHeights = new ArrayList<>();
        List<Double> charDensities = new ArrayList<>();
        Map<Integer, Integer> lineHashFrequencies = new HashMap<>();
        int totalLines = 0;

        for (TextBlock block : blocks) {
            if (block.getLines().isEmpty()) continue;
            totalLines += block.getLines().size();

            for (LineWithMetadata line : block.getLines()) {
                int hash = line.getTextContent().trim().hashCode();
                lineHashFrequencies.put(hash, lineHashFrequencies.getOrDefault(hash, 0) + 1);
            }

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

        List<TextBlock> preliminaryHeadings = new ArrayList<>();
        for (TextBlock block : blocks) {
            double preliminaryScore = 1.0;
            double relativeSize = block.getPrimaryStyle().getFontSize() / dominantStyle.getFontSize();
            if (relativeSize > 1.1) preliminaryScore *= 2.0;
            if (block.isBold()) preliminaryScore *= 1.5;
            if (block.getText().length() < 100) preliminaryScore *= 1.2;

            if (preliminaryScore > 2.0) {
                preliminaryHeadings.add(block);
            }
        }

        int dominantHeadingPatternType = preliminaryHeadings.stream()
                .map(b -> b.getCharPattern().getPatternType())
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()))
                .entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(0);

        return new DocumentStats(dominantStyle, medianLineHeight, medianCharDensity, totalPages, dominantHeadingPatternType, lineHashFrequencies);
    }

    private List<TextBlock> findHeadings(List<TextBlock> blocks, DocumentStats stats, double threshold) {
        PriorityQueue<HeadingCandidate> candidates = new PriorityQueue<>(Comparator.comparingDouble(HeadingCandidate::getScore));
        TextBlock previousBlock = null;

        for (TextBlock block : blocks) {
            String text = block.getText().trim();
            if (text.isEmpty() || PAGE_NUMBER_PATTERN.matcher(text).matches() || text.length() > 250) {
                previousBlock = block;
                continue;
            }

            double score = calculateBlockScore(block, previousBlock, stats);

            if (score > threshold) {
                if (candidates.size() < MAX_HEADING_CANDIDATES) {
                    candidates.add(new HeadingCandidate(block, score));
                } else if (score > candidates.peek().getScore()) {
                    candidates.poll();
                    candidates.add(new HeadingCandidate(block, score));
                }
            }
            previousBlock = block;
        }

        return candidates.stream()
                .map(HeadingCandidate::getBlock)
                .collect(Collectors.toList());
    }

    private double calculateBlockScore(TextBlock block, TextBlock previousBlock, DocumentStats stats) {
        double score = 1.0;

        score *= getFontSizeFactor(block, stats);
        score *= getLengthPenalty(block);
        score *= getWidthPenalty(block);
        score *= getAlignmentBonus(block);
        score *= getPunctuationPenalty(block);
        score *= getPagePositionBonus(block, stats);
        score *= getFontDeviationBonus(block, stats);
        score *= getLineContinuityBonus(block);
        score *= getKeywordPenalty(block);
        score *= getTitleKeywordBonus(previousBlock);
        score *= getSpecialCharPenalty(block);
        score *= getCharacterTypeMatchFactor(block, stats);
        score *= getContentFrequencyPenalty(block, stats);

        return score;
    }

    private double getTitleKeywordBonus(TextBlock previousBlock) {
        if (previousBlock != null) {
            String[] tokens = previousBlock.getText().trim().split("\\s+");
            if (tokens.length <= 3) {
                for (String token : tokens) {
                    if (token.equalsIgnoreCase("title")) {
                        return 3.0;
                    }
                }
            }
        }
        return 1.0;
    }

    private double getKeywordPenalty(TextBlock block) {
        String text = block.getText().toLowerCase();
        if (text.startsWith("figure ") || text.startsWith("table ") || text.startsWith("fig.")) {
            return 0.5;
        }
        return 1.0;
    }

    private double getCharacterTypeMatchFactor(TextBlock block, DocumentStats stats) {
        int currentPatternType = block.getCharPattern().getPatternType();
        if (currentPatternType == stats.dominantHeadingCharPatternType) {
            return 1.0;
        } else {
            return 0.5;
        }
    }

    private double getContentFrequencyPenalty(TextBlock block, DocumentStats stats) {
        int hash = block.getText().trim().hashCode();
        int frequency = stats.lineHashFrequencies.getOrDefault(hash, 0);
        if (frequency <= 1) return 1.0;

        double freqRatio = (double) frequency / Math.max(1, stats.totalPages);
        double clampedFreq = Math.max(0, Math.min(1, freqRatio / 0.3));
        double charCount = block.getText().length();
        return 1.0 - 0.5 * clampedFreq * (1.0 / Math.max(1.0, charCount * charCount));
    }

    private double getFontSizeFactor(TextBlock block, DocumentStats stats) {
        double relativeSize = block.getPrimaryStyle().getFontSize() / stats.dominantTextStyle.getFontSize();
        if (relativeSize > 1.1) {
            return 1.0 + (relativeSize - 1.1) * 2.0;
        }
        return 1.0;
    }

    private double getLengthPenalty(TextBlock block) {
        int len = block.getText().length();
        if (len > 150) return 0.5;
        if (len > 80) return 0.8;
        if (len < 10) return 1.2;
        return 1.0;
    }

    private double getWidthPenalty(TextBlock block) {
        double pageWidth = block.getPrimaryLine().getPageSize().getWidth();
        if (pageWidth <= 0) return 1.0;
        double relativeWidth = block.getPrimaryLine().getWidth() / pageWidth;
        return Math.max(0.1, 1.0 - (relativeWidth * relativeWidth));
    }

    private double getAlignmentBonus(TextBlock block) {
        float lineX = block.getPrimaryLine().getX();
        float lineWidth = block.getPrimaryLine().getWidth();
        float pageWidth = block.getPrimaryLine().getPageSize().getWidth();
        float centeredness = Math.abs((lineX + lineWidth / 2) - (pageWidth / 2));
        if (centeredness < pageWidth * 0.1) {
            return 1.5;
        }
        return 1.0;
    }

    private double getPunctuationPenalty(TextBlock block) {
        String text = block.getText().trim();
        if (text.isEmpty()) return 1.0;
        long punctuationCount = text.chars().filter(c -> ".?!,;:".indexOf(c) >= 0).count();
        double ratio = (double) punctuationCount / text.length();
        return Math.max(0.1, 1.0 - (9 * ratio * ratio));
    }

    private double getPagePositionBonus(TextBlock block, DocumentStats stats) {
        double relativePosition = block.getPrimaryLine().getY() / block.getPrimaryLine().getPageSize().getHeight();
        return Math.max(0.1, relativePosition);
    }

    private double getFontDeviationBonus(TextBlock block, DocumentStats stats) {
        double size = block.getPrimaryStyle().getFontSize();
        double deviation = Math.abs(size - stats.dominantTextStyle.getFontSize());
        return 1.0 + (deviation / stats.dominantTextStyle.getFontSize());
    }

    private double getLineContinuityBonus(TextBlock block) {
        return block.getLines().size() == 1 ? 1.2 : 0.8;
    }

    private double getSpecialCharPenalty(TextBlock block) {
        long atCount = block.getText().chars().filter(c -> c == '@').count();
        return 1.0 / ((1.0 + atCount) * (1.0 + atCount));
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
        private String cachedText = null;
        private CharacterPattern charPattern = null;

        TextBlock(LineWithMetadata initialLine) { addLine(initialLine); }
        void addLine(LineWithMetadata line) {
            lines.add(line);
            cachedText = null; // Invalidate cache
            charPattern = null;
        }
        List<LineWithMetadata> getLines() { return lines; }
        LineWithMetadata getPrimaryLine() { return lines.get(0); }
        String getText() {
            if (cachedText == null) {
                cachedText = lines.stream().map(LineWithMetadata::getTextContent).collect(Collectors.joining(" "));
            }
            return cachedText;
        }
        Style getPrimaryStyle() { return lines.isEmpty() ? new Style("Default", 10f) : lines.get(0).getStyle(); }
        boolean isBold() { return !lines.isEmpty() && getPrimaryStyle().getFontName().toLowerCase().contains("bold"); }
        float getX() { return lines.isEmpty() ? 0f : getPrimaryLine().getX(); }
        float getY() { return lines.isEmpty() ? 0f : getPrimaryLine().getY(); }
        float getWidth() {
            if (lines.isEmpty()) return 0f;
            return lines.stream().map(LineWithMetadata::getWidth).max(Float::compareTo).orElse(0f);
        }

        float getHeight() {
            if (lines.isEmpty()) return 0f;
            float top = lines.get(0).getY();
            float bottom = lines.get(lines.size() - 1).getY() - lines.get(lines.size() - 1).getStyle().getFontSize();
            return top - bottom;
        }
        CharacterPattern getCharPattern() {
            if (charPattern == null) {
                charPattern = new CharacterPattern(getText());
            }
            return charPattern;
        }
    }

    private static class DocumentStats {
        final Style dominantTextStyle;
        final double medianLineHeight;
        final double medianCharDensity;
        final int totalPages;
        final int dominantHeadingCharPatternType;
        final Map<Integer, Integer> lineHashFrequencies; // For C-Factor

        DocumentStats(Style dominantTextStyle, double medianLineHeight, double medianCharDensity, int totalPages, int dominantHeadingCharPatternType, Map<Integer, Integer> lineHashFrequencies) {
            this.dominantTextStyle = dominantTextStyle;
            this.medianLineHeight = medianLineHeight;
            this.medianCharDensity = medianCharDensity;
            this.totalPages = totalPages;
            this.dominantHeadingCharPatternType = dominantHeadingCharPatternType;
            this.lineHashFrequencies = lineHashFrequencies;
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
