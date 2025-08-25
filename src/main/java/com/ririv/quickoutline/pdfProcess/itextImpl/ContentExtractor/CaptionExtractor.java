package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class CaptionExtractor {

    private static final Pattern CAPTION_KEYWORD_PATTERN = Pattern.compile(
            "^\\s*(figure|fig\\.|table|tbl\\.|chart|graph|scheme|plate|diagram|图|表|図|グラフ)", Pattern.CASE_INSENSITIVE);

    private static final Pattern NUMBER_PATTERN = Pattern.compile("^\\s*([\\d.a-zA-Z]+)");

    // Must be public static to be accessible by Preprocessor
    public static class DiscoveredElement {
        public final String id;
        public final int elementType;
        public final TextBlock block;
        public final String remainingText;

        DiscoveredElement(String id, int elementType, TextBlock block, String remainingText) {
            this.id = id;
            this.elementType = elementType;
            this.block = block;
            this.remainingText = remainingText;
        }
    }

    public List<DiscoveredElement> extract(List<TextBlock> blocks) {
        List<DiscoveredElement> candidates = new ArrayList<>();
        for (TextBlock block : blocks) {
            // Check the new `type` field instead of the old `isFiltered()`
            if (block.type != 0 || block.getText().trim().isEmpty()) {
                continue;
            }

            Matcher keywordMatcher = CAPTION_KEYWORD_PATTERN.matcher(block.getText());
            if (keywordMatcher.find()) {
                String remainingText = block.getText().substring(keywordMatcher.end());
                
                Matcher numberMatcher = NUMBER_PATTERN.matcher(remainingText);
                String elementId = "";
                if (numberMatcher.find()) {
                    elementId = numberMatcher.group(1);
                    remainingText = remainingText.substring(numberMatcher.end());
                }

                int elementType = keywordMatcher.group(1).toLowerCase().startsWith("fig") ? 4 : 5;
                
                candidates.add(new DiscoveredElement(elementId, elementType, block, remainingText.trim()));
            }
        }
        return candidates;
    }
}