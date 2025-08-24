package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.itextpdf.kernel.pdf.PdfDocument;
import com.itextpdf.kernel.pdf.PdfPage;
import com.itextpdf.kernel.pdf.canvas.parser.PdfCanvasProcessor;
import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.ContentExtractionHeuristicAnalyzer.*;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

public class ItextContentExtractor {

    private final PdfDocument pdfDocument;
    private final double threshold;

    public ItextContentExtractor(PdfDocument pdfDocument, double threshold) {
        this.pdfDocument = pdfDocument;
        this.threshold = threshold;
    }

    public List<Bookmark> extract() {
        List<LineWithMetadata> lines = extractLinesWithMetadata();
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }
        ContentExtractionHeuristicAnalyzer algorithm = new ContentExtractionHeuristicAnalyzer(lines, threshold, pdfDocument.getNumberOfPages());
        return algorithm.extract();
    }

    private List<LineWithMetadata> extractLinesWithMetadata() {
        List<LineWithMetadata> lines = new ArrayList<>();
        for (int i = 1; i <= pdfDocument.getNumberOfPages(); i++) {
            PdfPage page = pdfDocument.getPage(i);
            MetadataTextExtractionStrategy strategy = new MetadataTextExtractionStrategy();
            new PdfCanvasProcessor(strategy).processPageContent(page);
            groupChunksIntoLines(lines, strategy.getTextChunks(), i, page.getPageSize());
        }
        lines.sort(Comparator.comparingInt(LineWithMetadata::getPageNum).thenComparing(l -> -l.getY()));
        return lines;
    }

    private void groupChunksIntoLines(List<LineWithMetadata> lines, List<MetadataTextExtractionStrategy.TextChunk> chunks, int pageNum, com.itextpdf.kernel.geom.Rectangle pageSize) {
        if (chunks.isEmpty()) return;
        Map<Float, List<MetadataTextExtractionStrategy.TextChunk>> chunksByY = chunks.stream()
                .collect(Collectors.groupingBy(c -> (float) Math.round(c.getY())));

        for (Map.Entry<Float, List<MetadataTextExtractionStrategy.TextChunk>> entry : chunksByY.entrySet()) {
            List<MetadataTextExtractionStrategy.TextChunk> sortedChunks = entry.getValue();
            sortedChunks.sort(Comparator.comparing(MetadataTextExtractionStrategy.TextChunk::getX));

            if (sortedChunks.isEmpty()) continue;

            // Build the line text, adding spaces where needed
            StringBuilder lineTextBuilder = new StringBuilder();
            lineTextBuilder.append(sortedChunks.get(0).getText());

            for (int i = 1; i < sortedChunks.size(); i++) {
                MetadataTextExtractionStrategy.TextChunk prevChunk = sortedChunks.get(i - 1);
                MetadataTextExtractionStrategy.TextChunk currentChunk = sortedChunks.get(i);
                float dist = currentChunk.getX() - (prevChunk.getX() + prevChunk.getWidth());

                // If the gap is larger than a fraction of a space width, add a space
                if (dist > prevChunk.getSingleSpaceWidth() / 2f) {
                    lineTextBuilder.append(" ");
                }
                lineTextBuilder.append(currentChunk.getText());
            }
            String lineText = lineTextBuilder.toString();

            if (lineText.trim().isEmpty()) continue;

            MetadataTextExtractionStrategy.TextChunk firstChunk = sortedChunks.get(0);
            Style style = new Style(firstChunk.getFontName(), firstChunk.getFontSize());
            lines.add(new LineWithMetadata(lineText, style, pageNum, firstChunk.getX(), entry.getKey(), pageSize));
        }
    }
}
