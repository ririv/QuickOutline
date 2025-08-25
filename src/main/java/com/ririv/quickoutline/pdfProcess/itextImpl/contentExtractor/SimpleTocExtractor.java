package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor;

import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.HeadingInfo;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.LineProfile;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.LineWithMetadata;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.Style;

import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

public class SimpleTocExtractor implements HeuristicTocExtractor {

    private static final Pattern NUMBERING_PATTERN = Pattern.compile("^\\s*([\\d.]+|[A-Za-z][.]|[IVXLCDM]+[.)]).*");
    private static final Pattern START_HEADING_PATTERN = Pattern.compile("^(1|I|\\s*Abstract|\\s*Introduction)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAGE_NUMBER_PATTERN = Pattern.compile("^\\s*\\d+\\s*$");

    @Override
    public List<Bookmark> extract(List<LineWithMetadata> lines, int totalPages, double threshold) {
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }

        Set<String> headerFooterText = detectRepeatingHeaderText(lines, totalPages);
        Style bodyStyle = findBodyStyle(lines, headerFooterText);
        List<LineProfile> profiles = scoreLines(lines, bodyStyle, headerFooterText);
        List<LineProfile> headings = filterHeadings(profiles, threshold);

        headings = trimLeadingContent(headings);

        Map<Style, Integer> styleLevels = assignLevelsToStyles(headings);
        return buildBookmarkTree(headings, styleLevels);
    }

    private Set<String> detectRepeatingHeaderText(List<LineWithMetadata> lines, int totalPages) {
        Set<String> hfText = new HashSet<>();
        Map<String, Long> textFrequencies = lines.stream()
                .filter(line -> line.getY() > line.getPageSize().getHeight() * 0.85)
                .map(line -> line.getTextContent().trim())
                .collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));

        for (Map.Entry<String, Long> entry : textFrequencies.entrySet()) {
            if (entry.getValue() > totalPages / 2) {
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

    private List<LineProfile> filterHeadings(List<LineProfile> profiles, double threshold) {
        return profiles.stream()
                .filter(p -> p.getScore() >= threshold)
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
        Map<Style, Double> averageScores = headings.stream()
                .collect(Collectors.groupingBy(p -> p.getLine().getStyle(), Collectors.averagingDouble(LineProfile::getScore)));
        List<Map.Entry<Style, Double>> sortedStyles = new ArrayList<>(averageScores.entrySet());
        sortedStyles.sort(Map.Entry.<Style, Double>comparingByValue().reversed());
        Map<Style, Integer> levelMap = new HashMap<>();
        for (int i = 0; i < sortedStyles.size(); i++) {
            levelMap.put(sortedStyles.get(i).getKey(), i + 1);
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
            if (curr.getLevel() == prev.getLevel() && curr.getProfile().getLine().getX() > prev.getProfile().getLine().getX() + 10) {
                curr.setLevel(curr.getLevel() + 1);
            }
        }
        return headingInfos.stream()
                .map(info -> new Bookmark(info.getProfile().getLine().getTextContent().trim(), info.getProfile().getLine().getPageNum(), info.getLevel()))
                .collect(Collectors.toList());
    }
}