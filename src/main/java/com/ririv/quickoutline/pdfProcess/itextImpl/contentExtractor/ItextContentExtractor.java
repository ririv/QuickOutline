package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor;

import com.itextpdf.kernel.pdf.PdfDocument;
import com.itextpdf.kernel.pdf.PdfPage;
import com.itextpdf.kernel.pdf.canvas.parser.PdfCanvasProcessor;
import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.MetadataTextExtractionStrategy;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.LineWithMetadata;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.Style;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextChunk;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

public class ItextContentExtractor {

    private final PdfDocument pdfDocument;
    private final HeuristicTocExtractor algorithm;
    private double threshold;

    public ItextContentExtractor(PdfDocument pdfDocument, double threshold, HeuristicTocExtractor algorithm) {
        this.pdfDocument = pdfDocument;
        this.algorithm = algorithm;
        this.threshold = threshold;
    }

    public List<Bookmark> extract() {
        List<LineWithMetadata> lines = extractLinesWithMetadata();
        if (lines.isEmpty()) {
            return Collections.emptyList();
        }
        // The threshold is passed to the algorithm implementation
        return algorithm.extract(lines, pdfDocument.getNumberOfPages(), threshold);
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

    private void groupChunksIntoLines(List<LineWithMetadata> lines, List<TextChunk> chunks, int pageNum, com.itextpdf.kernel.geom.Rectangle pageSize) {
        if (chunks.isEmpty()) return;
        Map<Float, List<TextChunk>> chunksByY = chunks.stream()
                .collect(Collectors.groupingBy(c -> (float) Math.round(c.getY())));

        for (Map.Entry<Float, List<TextChunk>> entry : chunksByY.entrySet()) {
            List<TextChunk> sortedChunks = entry.getValue();
            sortedChunks.sort(Comparator.comparing(TextChunk::getX));

            if (sortedChunks.isEmpty()) continue;

            StringBuilder lineTextBuilder = new StringBuilder();
            lineTextBuilder.append(sortedChunks.get(0).getText());

            TextChunk lastChunk = sortedChunks.get(0);

            for (int i = 1; i < sortedChunks.size(); i++) {
                TextChunk prevChunk = sortedChunks.get(i - 1);
                TextChunk currentChunk = sortedChunks.get(i);
                float dist = currentChunk.getX() - (prevChunk.getX() + prevChunk.getWidth());

                if (dist > prevChunk.getSingleSpaceWidth() / 2f) {
                    lineTextBuilder.append(" ");
                }
                lineTextBuilder.append(currentChunk.getText());
                lastChunk = currentChunk;
            }
            String lineText = lineTextBuilder.toString();

            if (lineText.trim().isEmpty()) continue;

            TextChunk firstChunk = sortedChunks.get(0);
            float width = (lastChunk.getX() + lastChunk.getWidth()) - firstChunk.getX();
            double avgSkew = sortedChunks.stream().mapToDouble(TextChunk::getSkew).average().orElse(0.0);
            Style style = new Style(firstChunk.getFontName(), firstChunk.getFontSize());
            lines.add(new LineWithMetadata(lineText, style, pageNum, firstChunk.getX(), entry.getKey(), width, avgSkew, pageSize));
        }
    }
}
