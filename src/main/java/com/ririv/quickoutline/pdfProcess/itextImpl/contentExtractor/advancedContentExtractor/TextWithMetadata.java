package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextChunk;
import java.util.List;

public class TextWithMetadata {
    private final String textContent;
    private final List<TextChunk> textChunks;

    public TextWithMetadata(String textContent, List<TextChunk> textChunks) {
        this.textContent = textContent;
        this.textChunks = textChunks;
    }

    public String getTextContent() {
        return textContent;
    }

    public List<TextChunk> getTextChunks() {
        return textChunks;
    }

    @Override
    public String toString() {
        return "TextWithMetadata{"
               + "textContent='" + textContent + "'"
               + ", textChunks=" + textChunks
               + "}";
    }
}