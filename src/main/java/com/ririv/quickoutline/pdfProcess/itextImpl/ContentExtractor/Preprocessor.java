package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;
import java.util.stream.Collectors;

public class Preprocessor {

    private final TocLineFilter tocLineFilter;
    private final HeaderFooterFilter headerFooterFilter;
    private final SkewedTextFilter skewedTextFilter;
    private final BibliographyFilter bibliographyFilter;
    private final CaptionExtractor captionExtractor;

    public Preprocessor() {
        this.tocLineFilter = new TocLineFilter();
        this.headerFooterFilter = new HeaderFooterFilter();
        this.skewedTextFilter = new SkewedTextFilter();
        this.bibliographyFilter = new BibliographyFilter();
        this.captionExtractor = new CaptionExtractor();
    }

    public List<TextBlock> process(List<TextBlock> blocks, DocumentStats stats) {
        // Apply filters in sequence. 
        headerFooterFilter.filter(blocks, stats);
        skewedTextFilter.filter(blocks);
        bibliographyFilter.filter(blocks, stats);
        
        // These filters are slightly different. TocLineFilter should run before others that might depend on page numbers.
        // CaptionExtractor returns a list of blocks to be filtered.
        List<TextBlock> captionBlocks = captionExtractor.extract(blocks);
        for (TextBlock block : captionBlocks) {
            block.setFiltered(true);
        }
        // TocLineFilter is run last as it can sometimes misidentify formatted content.
        tocLineFilter.filter(blocks);


        // Return a new list containing only the blocks that were not filtered out.
        return blocks.stream()
                .filter(block -> !block.isFiltered())
                .collect(Collectors.toList());
    }
}
