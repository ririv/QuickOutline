package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextBlock;

import java.util.List;

public class Preprocessor {

    private final TocLineFilter tocLineFilter;
    private final HeaderFooterFilter headerFooterFilter;
    private final SkewedTextFilter skewedTextFilter;
    private final BibliographyFilter bibliographyFilter;
    private final CaptionExtractor captionExtractor;
    private final FormulaBlockFilter formulaBlockFilter;

    public Preprocessor() {
        this.tocLineFilter = new TocLineFilter();
        this.headerFooterFilter = new HeaderFooterFilter();
        this.skewedTextFilter = new SkewedTextFilter();
        this.bibliographyFilter = new BibliographyFilter();
        this.captionExtractor = new CaptionExtractor();
        this.formulaBlockFilter = new FormulaBlockFilter();
    }

    public void process(List<TextBlock> blocks, DocumentStats stats) {
        // Apply filters that directly mark the block type.
        headerFooterFilter.filter(blocks, stats);
        skewedTextFilter.filter(blocks);
        bibliographyFilter.filter(blocks, stats);
        tocLineFilter.filter(blocks);
        formulaBlockFilter.filter(blocks);

        // The caption extractor returns a list of elements to be marked.
        List<CaptionExtractor.DiscoveredElement> captions = captionExtractor.extract(blocks);
        for (CaptionExtractor.DiscoveredElement caption : captions) {
            caption.block.type = caption.elementType;
        }
    }
}
