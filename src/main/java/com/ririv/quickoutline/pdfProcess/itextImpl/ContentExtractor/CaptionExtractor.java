package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class CaptionExtractor {

    private static final Pattern CAPTION_KEYWORD_PATTERN = Pattern.compile(
            "^\\s*(figure|fig\\.|图|図|chart|graph|グラフ|table|tbl\\.|表)", Pattern.CASE_INSENSITIVE);

    private static final Pattern NUMBER_PATTERN = Pattern.compile("^\\s*([\\d.a-zA-Z]+)");

    public static class DiscoveredElement {
        public final String id;
        public final int elementType;
        public final TextBlock block;

        DiscoveredElement(String id, int elementType, TextBlock block) {
            this.id = id;
            this.elementType = elementType;
            this.block = block;
        }
    }

    public List<DiscoveredElement> extract(List<TextBlock> blocks) {
        List<DiscoveredElement> candidates = new ArrayList<>();
        for (TextBlock block : blocks) {
            if (block.type != 0 || block.getText().trim().isEmpty()) {
                continue;
            }

            Matcher keywordMatcher = CAPTION_KEYWORD_PATTERN.matcher(block.getText());
            if (keywordMatcher.find()) {
                String keyword = keywordMatcher.group(1).toLowerCase();
                String remainingText = block.getText().substring(keywordMatcher.end());
                
                Matcher numberMatcher = NUMBER_PATTERN.matcher(remainingText);
                String elementId = "";
                if (numberMatcher.find()) {
                    elementId = numberMatcher.group(1);
                }

                int elementType = getElementTypeFromKeyword(keyword);
                candidates.add(new DiscoveredElement(elementId, elementType, block));
            }
        }
        return candidates;
    }

    private int getElementTypeFromKeyword(String keyword) {
        if (keyword.startsWith("fig") || keyword.startsWith("图")) {
            return 4; // Figure
        } else if (keyword.startsWith("tab") || keyword.startsWith("表")) {
            return 6; // Table
        } else if (keyword.startsWith("chart") || keyword.startsWith("graph")) {
            return 11; // Chart/Graph
        }
        return 6; // Default to Table/Caption
    }
}
