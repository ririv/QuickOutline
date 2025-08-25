package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.subExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.Style;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextBlock;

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
                score += 2;
            }
            float lineX = block.getPrimaryLine().getX();
            float lineWidth = block.getPrimaryLine().getWidth();
            float pageWidth = block.getPrimaryLine().getPageSize().getWidth();
            float centeredness = Math.abs((lineX + lineWidth / 2) - (pageWidth / 2));
            if (centeredness < pageWidth * 0.15) {
                score += 1;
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
        if (blocks.isEmpty() || stats.totalPages < 3) {
            return;
        }

        Map<String, HeaderFooterProfile> profiles = new HashMap<>();
        double headerYThreshold = stats.totalPages > 0 ? blocks.get(0).getPrimaryLine().getPageSize().getHeight() * 0.90 : 0;
        double footerYThreshold = stats.totalPages > 0 ? blocks.get(0).getPrimaryLine().getPageSize().getHeight() * 0.10 : 0;

        // Pass 1: Learn profiles
        for (TextBlock block : blocks) {
            if (block.type != 0) continue; // Already classified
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

        // Identify confirmed header/footer profiles
        List<HeaderFooterProfile> confirmedProfiles = new ArrayList<>();
        for (HeaderFooterProfile profile : profiles.values()) {
            if (isConfirmedHeaderFooter(profile, stats)) {
                confirmedProfiles.add(profile);
            }
        }

        // Pass 2: Filter blocks based on confirmed profiles
        for (TextBlock block : blocks) {
            if (block.type != 0) continue;

            boolean isHeader = block.getY() > headerYThreshold;
            boolean isFooter = block.getY() < footerYThreshold;

            if (isHeader || isFooter) {
                for (HeaderFooterProfile profile : confirmedProfiles) {
                    if (profile.matches(block, isHeader)) {
                        block.type = isHeader ? 1 : 2;
                        break;
                    }
                }
            }
        }
    }

    private boolean isConfirmedHeaderFooter(HeaderFooterProfile profile, DocumentStats stats) {
        // Rule 1: Appears on a very high percentage of pages
        if (profile.count > stats.totalPages * 0.8) {
            return true;
        }

        // Rule 2: Appears on a reasonable number of pages AND is not visually prominent
        boolean appearsFrequently = profile.count > stats.totalPages / 3;
        boolean isNotProminent = profile.maxProminence < stats.dominantTextStyle.getFontSize() + 2;
        if (appearsFrequently && isNotProminent) {
            return true;
        }

        // Rule 3: Contains copyright symbol
        if (COPYRIGHT_PATTERN.matcher(profile.generalizedText).find()) {
            return true;
        }

        return false;
    }
}