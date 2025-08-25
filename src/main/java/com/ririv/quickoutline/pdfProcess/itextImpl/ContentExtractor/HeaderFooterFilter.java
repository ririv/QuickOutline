package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.Style;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

public class HeaderFooterFilter {

    private static final Pattern COPYRIGHT_PATTERN = Pattern.compile("copyright|\\u00a9", Pattern.CASE_INSENSITIVE);

    private static class HeaderFooterProfile {
        final Style style;
        final boolean isHeader;
        final String generalizedText;
        double maxProminence = 0;
        long totalChars = 0;
        int count = 0;

        HeaderFooterProfile(TextBlock block, boolean isHeader) {
            this.style = block.getPrimaryStyle();
            this.isHeader = isHeader;
            this.generalizedText = generalize(block.getText());
            updateWith(block);
        }

        private String generalize(String text) {
            return text.replaceAll("\\d+", "#N#");
        }

        void updateWith(TextBlock block) {
            this.count++;
            this.totalChars += block.getText().length();
            this.maxProminence = Math.max(this.maxProminence, calculateProminence(block));
        }

        private double calculateProminence(TextBlock block) {
            double score = block.getPrimaryStyle().getFontSize();
            if (block.isBold()) {
                score *= 1.5;
            }
            if (COPYRIGHT_PATTERN.matcher(block.getText()).find()) {
                score *= 1.5; // Give bonus to copyright notices as they are strong footer signals
            }
            return score;
        }

        String getKey() {
            return style.toString() + "|" + isHeader + "|" + generalizedText;
        }

        boolean matches(TextBlock block, boolean isHeader) {
            return this.isHeader == isHeader &&
                   this.style.equals(block.getPrimaryStyle()) &&
                   this.generalizedText.equals(generalize(block.getText()));
        }
    }

    public void filter(List<TextBlock> blocks, DocumentStats stats) {
        if (blocks.isEmpty() || stats.totalPages < 5) {
            return;
        }

        Map<String, HeaderFooterProfile> profiles = new HashMap<>();
        double headerYThreshold = stats.totalPages > 0 ? blocks.get(0).getPrimaryLine().getPageSize().getHeight() * 0.90 : 0;
        double footerYThreshold = stats.totalPages > 0 ? blocks.get(0).getPrimaryLine().getPageSize().getHeight() * 0.10 : 0;

        // Pass 1: Learn profiles
        for (TextBlock block : blocks) {
            float y = block.getY();
            boolean isHeader = y > headerYThreshold;
            boolean isFooter = y < footerYThreshold;

            if (isHeader || isFooter) {
                if (block.getText().trim().length() < 150) {
                    HeaderFooterProfile profile = new HeaderFooterProfile(block, isHeader);
                    profiles.compute(profile.getKey(), (k, v) -> {
                        if (v == null) return profile;
                        v.updateWith(block);
                        return v;
                    });
                }
            }
        }

        // Identify confirmed header/footer profiles based on accumulated stats
        List<HeaderFooterProfile> confirmedProfiles = new ArrayList<>();
        double totalCharsThreshold = stats.totalPages * 20; // Heuristic: must have at least 20 chars per page on average
        double maxProminenceThreshold = stats.dominantTextStyle.getFontSize() + 1; // Must not be much larger than body text

        for (HeaderFooterProfile profile : profiles.values()) {
            if (profile.count > stats.totalPages / 3 && profile.totalChars > totalCharsThreshold && profile.maxProminence < maxProminenceThreshold) {
                confirmedProfiles.add(profile);
            }
        }

        // Pass 2: Filter blocks based on confirmed profiles
        for (TextBlock block : blocks) {
            if (block.isFiltered()) continue;

            float y = block.getY();
            boolean isHeader = y > headerYThreshold;
            boolean isFooter = y < footerYThreshold;

            if (isHeader || isFooter) {
                for (HeaderFooterProfile profile : confirmedProfiles) {
                    if (profile.matches(block, isHeader)) {
                        block.setFiltered(true);
                        break;
                    }
                }
            }
        }
    }
}