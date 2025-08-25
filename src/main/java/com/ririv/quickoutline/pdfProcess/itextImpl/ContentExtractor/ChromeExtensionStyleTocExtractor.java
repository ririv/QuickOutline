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

        // The new algorithm is more self-contained and calculates its own baselines.
        // It doesn't rely on a single 'threshold' parameter in the same way.

        // 1. Aggregate lines into logical blocks
        List<TextBlock> blocks = aggregateLinesIntoBlocks(lines);

        // 2. Perform global analysis to get document stats
        DocumentStats stats = analyzeDocument(blocks, totalPages);

        // 3. Score and filter headings from blocks
        List<TextBlock> headings = findHeadings(blocks, stats);

        // 4. Assign levels based on font size
        Map<Style, Integer> styleLevels = assignLevelsToStyles(headings);

        // 5. Build the final bookmark tree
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

            // Simple aggregation logic: merge if lines are close and have similar indentation and style.
            // The real plugin logic is more complex, this is a faithful starting point.
            boolean sameStyle = prevLine.getStyle().equals(currentLine.getStyle());
            boolean closeVertically = (prevLine.getY() - currentLine.getY()) < (prevLine.getStyle().getFontSize() * 2.0);
            boolean similarIndent = Math.abs(prevLine.getX() - currentLine.getX()) < 10.0; // 10pt tolerance

            if (sameStyle && closeVertically && similarIndent) {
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
        // Simplified version of the plugin's analysis.
        // It calculates the most frequent font style to use as the body style.
        Map<Style, Long> styleFrequencies = blocks.stream()
                .filter(b -> b.getText().length() > 150) // Longer blocks are likely body text
                .flatMap(b -> b.getLines().stream())
                .map(LineWithMetadata::getStyle)
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));

        Style bodyStyle = styleFrequencies.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(new Style("Default", 10f));

        return new DocumentStats(bodyStyle, totalPages);
    }

    private List<TextBlock> findHeadings(List<TextBlock> blocks, DocumentStats stats) {
        List<HeadingCandidate> candidates = new ArrayList<>();

        for (TextBlock block : blocks) {
            double score = 0;
            String text = block.getText().trim();
            if (text.isEmpty() || PAGE_NUMBER_PATTERN.matcher(text).matches()) {
                continue;
            }

            Style blockStyle = block.getPrimaryStyle();
            double relativeSize = blockStyle.getFontSize() / stats.bodyStyle.getFontSize();

            // Scoring based on a simplified interpretation of the plugin's weighted factors
            if (relativeSize > 1.15) score += (relativeSize - 1.15) * 20;
            if (block.isBold()) score += 10;
            if (text.length() < 100) score += 5;
            if (text.length() < 50) score += 5;
            if (NUMBERING_PATTERN.matcher(text).find()) score += 15;
            if (text.endsWith(".") || text.endsWith(":") || text.endsWith(",")) score -= 10;

            if (score > 5) { // This acts as our threshold
                candidates.add(new HeadingCandidate(block, score));
            }
        }

        // In a real scenario, we might use a dynamic threshold or keep the top N candidates.
        // For this implementation, a fixed threshold is a good start.
        return candidates.stream()
                .sorted(Comparator.comparingDouble(HeadingCandidate::getScore).reversed())
                .map(HeadingCandidate::getBlock)
                .collect(Collectors.toList());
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
                // Create a dummy LineProfile to reuse HeadingInfo
                LineProfile profile = new LineProfile(heading.getLines().get(0), 0);
                headingInfos.add(new HeadingInfo(profile, level));
            }
        }

        // Indentation adjustment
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

    // --- Helper classes for the new algorithm ---

    private static class TextBlock {
        private final List<LineWithMetadata> lines = new ArrayList<>();

        void addLine(LineWithMetadata line) {
            lines.add(line);
        }

        List<LineWithMetadata> getLines() {
            return lines;
        }

        String getText() {
            return lines.stream().map(LineWithMetadata::getTextContent).collect(Collectors.joining(" "));
        }

        Style getPrimaryStyle() {
            return lines.isEmpty() ? new Style("Default", 10f) : lines.get(0).getStyle();
        }

        boolean isBold() {
            return !lines.isEmpty() && getPrimaryStyle().getFontName().toLowerCase().contains("bold");
        }
    }

    private static class DocumentStats {
        final Style bodyStyle;
        final int totalPages;

        DocumentStats(Style bodyStyle, int totalPages) {
            this.bodyStyle = bodyStyle;
            this.totalPages = totalPages;
        }
    }

    private static class HeadingCandidate {
        private final TextBlock block;
        private final double score;

        HeadingCandidate(TextBlock block, double score) {
            this.block = block;
            this.score = score;
        }

        TextBlock getBlock() {
            return block;
        }

        double getScore() {
            return score;
        }
    }
}
