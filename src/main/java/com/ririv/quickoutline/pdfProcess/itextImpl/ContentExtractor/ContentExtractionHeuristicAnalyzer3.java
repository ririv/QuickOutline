package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.model.Bookmark;

import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public class ContentExtractionHeuristicAnalyzer3 {

    private static final Pattern NUMBERING_PATTERN = Pattern.compile("^\\s*([\\d.]+|[A-Za-z][.]|[IVXLCDM]+[.)]).*");
    private static final Pattern START_HEADING_PATTERN = Pattern.compile("^(1|I|\\s*Abstract|\\s*Introduction)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAGE_NUMBER_PATTERN = Pattern.compile("^\\s*\\d+\\s*$");

    private final List<LineWithMetadata> lines;
    private final double threshold;
    private final int totalPages;

    public ContentExtractionHeuristicAnalyzer3(List<LineWithMetadata> lines, double threshold, int totalPages) {
        this.lines = lines;
        this.threshold = threshold;
        this.totalPages = totalPages;
    }

    public List<Bookmark> extract() {
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }

        Set<String> headerFooterText = detectRepeatingHeaderText(lines);
        Style bodyStyle = findBodyStyle(lines, headerFooterText);
        List<LineProfile> profiles = scoreLines(lines, bodyStyle, headerFooterText);
        List<LineProfile> headings = filterHeadings(profiles);

        headings = trimLeadingContent(headings);

        Map<Style, Integer> styleLevels = assignLevelsToStyles(headings);
        return buildBookmarkTree(headings, styleLevels);
    }

    private Set<String> detectRepeatingHeaderText(List<LineWithMetadata> lines) {
        Set<String> hfText = new HashSet<>();
        Map<String, Long> textFrequencies = lines.stream()
                .filter(line -> line.getY() > line.getPageSize().getHeight() * 0.85) // Only consider top 15% of page
                .map(line -> line.getTextContent().trim())
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));

        for (Map.Entry<String, Long> entry : textFrequencies.entrySet()) {
            if (entry.getValue() > totalPages / 2) { // Appears on more than half the pages
                hfText.add(entry.getKey());
            }
        }
        return hfText;
    }

    private Style findBodyStyle(List<LineWithMetadata> lines, Set<String> headerFooterText) {
        return lines.stream()
                .filter(l -> !headerFooterText.contains(l.getTextContent().trim()))
                .filter(l -> l.getTextContent().length() > 100)
                .map(LineWithMetadata::getStyle)
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()))
                .entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(new Style("Default", 10f));
    }

    private List<LineProfile> scoreLines(List<LineWithMetadata> lines, Style bodyStyle, Set<String> headerFooterText) {
        List<LineProfile> profiles = new ArrayList<>();
        for (int i = 0; i < lines.size(); i++) {
            LineWithMetadata line = lines.get(i);
            String trimmedText = line.getTextContent().trim();

            if (headerFooterText.contains(trimmedText) || PAGE_NUMBER_PATTERN.matcher(trimmedText).matches()) {
                continue;
            }

            double score = 0;
            boolean isBold = line.getStyle().getFontName().toLowerCase().contains("bold");
            double relativeSize = bodyStyle.getFontSize() > 0 ? line.getStyle().getFontSize() / bodyStyle.getFontSize() : 1.0;

            score += Math.max(0, (relativeSize - 1) * 25);
            if (isBold) score += 10;
            if (NUMBERING_PATTERN.matcher(trimmedText).matches()) score += 15;
            if (i > 0) {
                LineWithMetadata prevLine = lines.get(i - 1);
                if (line.getPageNum() == prevLine.getPageNum() && (prevLine.getY() - line.getY()) > line.getStyle().getFontSize() * 1.5) score += 5;
            }
            if (trimmedText.endsWith(".")) score -= 5;
            if (!isBold && relativeSize < 1.15) score -= 5;

            profiles.add(new LineProfile(line, score));
        }
        return profiles;
    }

    private List<LineProfile> filterHeadings(List<LineProfile> profiles) {
        return profiles.stream()
                .filter(p -> p.getScore() >= this.threshold)
                .collect(Collectors.toList());
    }

    private List<LineProfile> trimLeadingContent(List<LineProfile> headings) {
        int firstRealHeadingIndex = -1;
        for (int i = 0; i < headings.size(); i++) {
            String text = headings.get(i).getLine().getTextContent();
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

    private Map<Style, Integer> assignLevelsToStyles(List<LineProfile> headings) {
        // Get all unique styles from the filtered headings
        Set<Style> uniqueStyles = headings.stream()
                .map(p -> p.getLine().getStyle())
                .collect(Collectors.toSet());

        // Sort styles primarily by font size (descending).
        // Use font name as a secondary criterion to ensure a stable order.
        List<Style> sortedStyles = new ArrayList<>(uniqueStyles);
        sortedStyles.sort(Comparator.comparing(Style::getFontSize).reversed()
                .thenComparing(Style::getFontName));

        // Assign levels based on the sorted order
        Map<Style, Integer> levelMap = new HashMap<>();
        for (int i = 0; i < sortedStyles.size(); i++) {
            levelMap.put(sortedStyles.get(i), i + 1);
        }
        return levelMap;
    }

    private List<Bookmark> buildBookmarkTree(List<LineProfile> headings, Map<Style, Integer> styleLevels) {
        if (headings.isEmpty()) return Collections.emptyList();
        List<HeadingInfo> headingInfos = new ArrayList<>();
        for (LineProfile profile : headings) {
            int level = styleLevels.getOrDefault(profile.getLine().getStyle(), -1);
            if (level != -1) {
                headingInfos.add(new HeadingInfo(profile, level));
            }
        }
        for (int i = 1; i < headingInfos.size(); i++) {
            HeadingInfo prev = headingInfos.get(i - 1);
            HeadingInfo curr = headingInfos.get(i);
            if (curr.level == prev.level && curr.profile.getLine().getX() > prev.profile.getLine().getX() + 10) {
                curr.level++;
            }
        }
        return headingInfos.stream()
                .map(info -> new Bookmark(info.profile.getLine().getTextContent().trim(), info.profile.getLine().getPageNum(), info.level))
                .collect(Collectors.toList());
    }

    // Helper classes made public to be accessible from ItextAdvancedTocExtractor
    public static class LineWithMetadata {
        private final String textContent; private final Style style; private final int pageNum;
        private final float x; private final float y; private final com.itextpdf.kernel.geom.Rectangle pageSize;
        public LineWithMetadata(String t, Style s, int p, float x, float y, com.itextpdf.kernel.geom.Rectangle ps) { this.textContent = t; this.style = s; this.pageNum = p; this.x = x; this.y = y; this.pageSize = ps; }
        public String getTextContent() { return textContent; } public Style getStyle() { return style; } public int getPageNum() { return pageNum; }
        public float getX() { return x; } public float getY() { return y; } public com.itextpdf.kernel.geom.Rectangle getPageSize() { return pageSize; }
    }

    public static class Style {
        private final String fontName; private final float fontSize;
        public Style(String n, float s) { this.fontName = n; this.fontSize = s; }
        public String getFontName() { return fontName; } public float getFontSize() { return fontSize; }
        @Override public boolean equals(Object o) { if (this == o) return true; if (o == null || getClass() != o.getClass()) return false; Style style = (Style) o; return Float.compare(style.fontSize, fontSize) == 0 && Objects.equals(fontName, style.fontName); }
        @Override public int hashCode() { return Objects.hash(fontName, fontSize); }
    }

    public static class LineProfile {
        private final LineWithMetadata line; private final double score; 
        public LineProfile(LineWithMetadata l, double s) { this.line = l; this.score = s; }
        public LineWithMetadata getLine() { return line; } public double getScore() { return score; }
    }

    public static class HeadingInfo {
        private final LineProfile profile;
        private int level;
        public HeadingInfo(LineProfile p, int l) { this.profile = p; this.level = l; }
    }
}
