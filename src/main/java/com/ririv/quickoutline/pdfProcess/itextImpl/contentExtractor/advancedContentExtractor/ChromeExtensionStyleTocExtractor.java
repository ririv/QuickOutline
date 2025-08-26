package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor;

import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.HeuristicTocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.model.*;

import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public class ChromeExtensionStyleTocExtractor implements HeuristicTocExtractor {

    private static final Pattern NUMBERING_PATTERN = Pattern.compile("^\\s*([\\d.]+|[A-Za-z][.]|[IVXLCDM]+[.)]).*");
    private static final Pattern START_HEADING_PATTERN = Pattern.compile("^(chapter|section|appendix|1|I|\s*Abstract|\s*Introduction|\s*Contents|图|表)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAGE_NUMBER_PATTERN = Pattern.compile("^\\s*\\d+\\s*$");
    private static final Pattern ABSTRACT_PATTERN = Pattern.compile("^\\s*(abstract|summary|摘要|要約)\\s*$", Pattern.CASE_INSENSITIVE);
    private static final int MAX_HEADING_CANDIDATES = 200;

    @Override
    public List<Bookmark> extract(List<LineWithMetadata> allLines, int totalPages, double threshold) {
        if (allLines.isEmpty()) {
            return Collections.emptyList();
        }

        List<TextBlock> allBlocks = aggregateLinesIntoBlocks(allLines);
        DocumentStats stats = analyzeDocument(allBlocks, totalPages);
        
        Preprocessor preprocessor = new Preprocessor();
        preprocessor.process(allBlocks, stats);

        findAndClassifyHeadings(allBlocks, stats, threshold);

        List<TextBlock> headings = allBlocks.stream()
                .filter(b -> b.type == 3 || b.type == 5 || b.type == 7 || b.type == 8)
                .collect(Collectors.toList());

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

        if (!lastLine.getStyle().equals(nextLine.getStyle())) return false;

        if (Math.abs(lastLine.getX() - nextLine.getX()) > 5.0) return false;

        String prevText = lastLine.getTextContent().trim();
        if (prevText.endsWith(".") || prevText.endsWith("?") || prevText.endsWith("!") || prevText.endsWith(":")) return false;

        String nextText = nextLine.getTextContent().trim();
        if (nextText.isEmpty() || NUMBERING_PATTERN.matcher(nextText).matches()) return false;

        if (!Character.isLowerCase(nextText.charAt(0))) {
            return prevText.length() <= 60;
        }

        return true;
    }

    private DocumentStats analyzeDocument(List<TextBlock> blocks, int totalPages) {
        Map<Style, Double> styleScores = new HashMap<>();
        List<Double> lineHeights = new ArrayList<>();
        List<Double> charDensities = new ArrayList<>();
        Map<Integer, Integer> lineHashFrequencies = new HashMap<>();

        for (TextBlock block : blocks) {
            if (block.getLines().isEmpty()) continue;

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
            if(block.type != 0) continue;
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

    private void findAndClassifyHeadings(List<TextBlock> blocks, DocumentStats stats, double threshold) {
        PriorityQueue<HeadingCandidate> candidates = new PriorityQueue<>(Comparator.comparingDouble(HeadingCandidate::getScore));
        TextBlock previousBlock = null;

        for (TextBlock block : blocks) {
            if (block.type != 0) { // Only process unclassified blocks
                previousBlock = block;
                continue;
            }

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

        // Classify the best candidates
        for (HeadingCandidate candidate : candidates) {
            classifyHeading(candidate.getBlock(), stats);
        }
    }

    private void classifyHeading(TextBlock block, DocumentStats stats) {
        String text = block.getText().trim();
        if (ABSTRACT_PATTERN.matcher(text).matches()) {
            block.type = 5; // Abstract
            return;
        }

        if (block.getPrimaryLine().getPageNum() == 1 && block.getPrimaryStyle().getFontSize() > stats.dominantTextStyle.getFontSize() + 4) {
             block.type = 3; // Document Title
             return;
        }
        
        // Default to major heading type
        block.type = 7;
    }

    private double calculateBlockScore(TextBlock block, TextBlock previousBlock, DocumentStats stats) {
        double score = 1.0;

        score *= getTypeBonus(block); // Use the pre-classified type as a scoring factor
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

    private double getTypeBonus(TextBlock block) {
        // This is a new factor based on the pre-classification.
        // We currently don't have pre-classification for headings, so this is a placeholder.
        // In a fuller implementation, a block might be pre-identified as a potential heading type.
        return 1.0;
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
}
