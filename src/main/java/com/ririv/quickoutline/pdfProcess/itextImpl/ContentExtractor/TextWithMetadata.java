package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import java.util.List;

public class TextWithMetadata {
    private final String textContent;
    private final List<MetadataTextExtractionStrategy.TextChunk> textChunks;

    public TextWithMetadata(String textContent, List<MetadataTextExtractionStrategy.TextChunk> textChunks) {
        this.textContent = textContent;
        this.textChunks = textChunks;
    }

    public String getTextContent() {
        return textContent;
    }

    public List<MetadataTextExtractionStrategy.TextChunk> getTextChunks() {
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
