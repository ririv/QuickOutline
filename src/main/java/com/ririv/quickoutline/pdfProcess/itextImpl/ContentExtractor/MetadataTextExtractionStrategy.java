package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.itextpdf.kernel.font.PdfFont;
import com.itextpdf.kernel.geom.Rectangle;
import com.itextpdf.kernel.pdf.canvas.parser.EventType;
import com.itextpdf.kernel.pdf.canvas.parser.data.IEventData;
import com.itextpdf.kernel.pdf.canvas.parser.data.TextRenderInfo;
import com.itextpdf.kernel.pdf.canvas.parser.listener.ITextExtractionStrategy;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.TextChunk;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class MetadataTextExtractionStrategy implements ITextExtractionStrategy {

    private final List<TextChunk> textChunks = new ArrayList<>();

    @Override
    public void eventOccurred(IEventData data, EventType type) {
        if (type.equals(EventType.RENDER_TEXT)) {
            TextRenderInfo renderInfo = (TextRenderInfo) data;
            String text = renderInfo.getText();
            if (text == null || text.trim().isEmpty()) {
                return;
            }

            PdfFont font = renderInfo.getFont();
            float fontSize = renderInfo.getFontSize();
            Rectangle baseline = renderInfo.getBaseline().getBoundingRectangle();
            float x = baseline.getX();
            float y = baseline.getY();
            float width = baseline.getWidth();
            float singleSpaceWidth = renderInfo.getSingleSpaceWidth();

            textChunks.add(new TextChunk(text, font.getFontProgram().getFontNames().getFontName(), fontSize, x, y, width, singleSpaceWidth));
        }
    }

    @Override
    public Set<EventType> getSupportedEvents() {
        Set<EventType> events = new HashSet<>();
        events.add(EventType.RENDER_TEXT);
        return events;
    }

    @Override
    public String getResultantText() {
        StringBuilder sb = new StringBuilder();
        for (TextChunk chunk : textChunks) {
            sb.append(chunk.getText());
        }
        return sb.toString();
    }

    public List<TextChunk> getTextChunks() {
        return textChunks;
    }
}
