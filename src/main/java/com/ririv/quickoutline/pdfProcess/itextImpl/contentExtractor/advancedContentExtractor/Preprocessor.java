package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.subExtractor.*;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.DocumentStats;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextBlock;

import java.util.List;

public class Preprocessor {

    private final TocAnalyser tocAnalyser;
    private final HeaderFooterFilter headerFooterFilter;
    private final SkewedTextFilter skewedTextFilter;
    private final BibliographyFilter bibliographyFilter;
    private final CaptionExtractor captionExtractor;
    private final FormulaBlockFilter formulaBlockFilter;

    public Preprocessor() {
        this.tocAnalyser = new TocAnalyser();
        this.headerFooterFilter = new HeaderFooterFilter();
        this.skewedTextFilter = new SkewedTextFilter();
        this.bibliographyFilter = new BibliographyFilter();
        this.captionExtractor = new CaptionExtractor();
        this.formulaBlockFilter = new FormulaBlockFilter();
    }

    public void process(List<TextBlock> blocks, DocumentStats stats) {
        // The order of these filters is important.
        headerFooterFilter.filter(blocks, stats);
        bibliographyFilter.filter(blocks, stats);
        skewedTextFilter.filter(blocks);
        formulaBlockFilter.filter(blocks);
        tocAnalyser.analyzeAndFilter(blocks, stats);

        // CaptionExtractor is last as it should not run on already classified blocks.
        captionExtractor.extractAndMark(blocks);
    }
}
