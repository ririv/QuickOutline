package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.awt.geom.Rectangle2D;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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

    private static class SearchResult {
        final Rectangle2D.Float boundingBox;
        final double score;

        SearchResult(Rectangle2D.Float boundingBox, double score) {
            this.boundingBox = boundingBox;
            this.score = score;
        }
    }

    public void extractAndMark(List<TextBlock> allBlocks) {
        List<DiscoveredElement> candidates = findPotentialCaptions(allBlocks);
        findBestAndAssociateWithRegion(candidates, allBlocks);
    }

    private List<DiscoveredElement> findPotentialCaptions(List<TextBlock> blocks) {
        List<DiscoveredElement> candidates = new ArrayList<>();
        for (TextBlock block : blocks) {
            if (block.type != 0 || block.getText().trim().isEmpty()) {
                continue;
            }

            Matcher keywordMatcher = CAPTION_KEYWORD_PATTERN.matcher(block.getText());
            if (keywordMatcher.find()) {
                String keyword = keywordMatcher.group(1).toLowerCase();
                int elementType = getElementTypeFromKeyword(keyword);
                candidates.add(new DiscoveredElement("", elementType, block));
            }
        }
        return candidates;
    }

    private void findBestAndAssociateWithRegion(List<DiscoveredElement> candidates, List<TextBlock> allBlocks) {
        List<Rectangle2D.Float> occupiedRegions = new ArrayList<>();

        for (DiscoveredElement candidate : candidates) {
            SearchResult regionAbove = geometricSearch(candidate, allBlocks, occupiedRegions, -1);
            SearchResult regionBelow = geometricSearch(candidate, allBlocks, occupiedRegions, 1);

            SearchResult bestRegion = null;
            if (regionAbove != null && (regionBelow == null || regionAbove.score > regionBelow.score)) {
                bestRegion = regionAbove;
            } else {
                bestRegion = regionBelow;
            }

            if (bestRegion != null) {
                occupiedRegions.add(bestRegion.boundingBox);
                candidate.block.type = candidate.elementType;

                // Mark all text within the found bounding box as part of the figure/table
                for (TextBlock block : allBlocks) {
                    if (block.type == 0 && bestRegion.boundingBox.contains(block.getX(), block.getY())) {
                        block.type = 4; // Mark as text within a figure
                    }
                }
            }
        }
    }

    private SearchResult geometricSearch(DiscoveredElement candidate, List<TextBlock> allBlocks, List<Rectangle2D.Float> occupiedRegions, int direction) {
        TextBlock startBlock = candidate.block;
        Rectangle2D.Float searchBox = new Rectangle2D.Float(startBlock.getX(), startBlock.getY() - startBlock.getHeight(), startBlock.getWidth(), startBlock.getHeight());

        int startIndex = allBlocks.indexOf(startBlock);
        if (startIndex == -1) return null;

        for (int i = startIndex + direction; i >= 0 && i < allBlocks.size(); i += direction) {
            TextBlock nextBlock = allBlocks.get(i);
            if (shouldStopSearch(nextBlock, searchBox)) {
                break;
            }
            searchBox.add(new Rectangle2D.Float(nextBlock.getX(), nextBlock.getY() - nextBlock.getHeight(), nextBlock.getWidth(), nextBlock.getHeight()));
        }

        for (Rectangle2D.Float occupied : occupiedRegions) {
            if (searchBox.intersects(occupied)) {
                return null; 
            }
        }

        return new SearchResult(searchBox, searchBox.height * searchBox.width);
    }

    private boolean shouldStopSearch(TextBlock nextBlock, Rectangle2D.Float currentBox) {
        if (nextBlock.type != 0) return true;
        if (Math.abs(nextBlock.getY() - (currentBox.y + currentBox.height)) > 50 && Math.abs(nextBlock.getY() - currentBox.y) > 50) return true;
        boolean overlapsHorizontally = (nextBlock.getX() < currentBox.x + currentBox.width) && (nextBlock.getX() + nextBlock.getWidth() > currentBox.x);
        return !overlapsHorizontally;
    }

    private int getElementTypeFromKeyword(String keyword) {
        if (keyword.startsWith("fig") || keyword.startsWith("图")) {
            return 4;
        } else if (keyword.startsWith("tab") || keyword.startsWith("表")) {
            return 6;
        } else if (keyword.startsWith("chart") || keyword.startsWith("graph")) {
            return 11;
        }
        return 6;
    }
}