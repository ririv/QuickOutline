package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;
import java.util.stream.Collectors;

public class Preprocessor {

    private final TocLineFilter tocLineFilter;
    private final HeaderFooterFilter headerFooterFilter;
    private final CaptionFilter captionFilter;
    private final SkewedTextFilter skewedTextFilter;
    private final BibliographyFilter bibliographyFilter;

    public Preprocessor() {
        this.tocLineFilter = new TocLineFilter();
        this.headerFooterFilter = new HeaderFooterFilter();
        this.captionFilter = new CaptionFilter();
        this.skewedTextFilter = new SkewedTextFilter();
        this.bibliographyFilter = new BibliographyFilter();
    }

    public List<TextBlock> process(List<TextBlock> blocks, DocumentStats stats) {
        // Apply filters in sequence. Each filter sets the `isFiltered` flag on the blocks.
        tocLineFilter.filter(blocks);
        headerFooterFilter.filter(blocks, stats);
        captionFilter.filter(blocks);
        skewedTextFilter.filter(blocks);
        bibliographyFilter.filter(blocks, stats);

        // Return a new list containing only the blocks that were not filtered out.
        return blocks.stream()
                .filter(block -> !block.isFiltered())
                .collect(Collectors.toList());
    }
}