package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class CaptionExtractor {

    // A more comprehensive, multi-lingual keyword list
    private static final Pattern CAPTION_KEYWORD_PATTERN = Pattern.compile(
            "^\\s*(figure|fig\\.|table|tbl\\.|chart|graph|scheme|plate|diagram|图|表|図|グラフ)", Pattern.CASE_INSENSITIVE);

    private static final Pattern NUMBER_PATTERN = Pattern.compile("^\\s*([\\d.a-zA-Z]+)");

    private static class DiscoveredElement {
        final String id;
        final int elementType;
        final TextBlock block;
        final String remainingText;

        DiscoveredElement(String id, int elementType, TextBlock block, String remainingText) {
            this.id = id;
            this.elementType = elementType;
            this.block = block;
            this.remainingText = remainingText;
        }
    }

    // This method will be expanded later to include Phase 2 (Geometric Search)
    public List<TextBlock> extract(List<TextBlock> blocks) {
        List<DiscoveredElement> candidates = findPotentialCaptions(blocks);
        
        // For now, we will consider all candidates found in phase 1 as valid.
        // The geometric association logic will be added in a future step.
        List<TextBlock> confirmedCaptions = new ArrayList<>();
        for (DiscoveredElement candidate : candidates) {
            confirmedCaptions.add(candidate.block);
        }
        return confirmedCaptions;
    }

    private List<DiscoveredElement> findPotentialCaptions(List<TextBlock> blocks) {
        List<DiscoveredElement> candidates = new ArrayList<>();
        for (TextBlock block : blocks) {
            if (block.isFiltered() || block.getText().trim().isEmpty()) {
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

                // Simple element type for now. 4 for Figure-like, 5 for Table-like.
                int elementType = keywordMatcher.group(1).toLowerCase().startsWith("fig") ? 4 : 5;
                
                candidates.add(new DiscoveredElement(elementId, elementType, block, remainingText.trim()));
            }
        }
        return candidates;
    }
}
