package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor;

import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model.LineWithMetadata;

import java.util.List;

public interface HeuristicTocExtractor {
    List<Bookmark> extract(List<LineWithMetadata> lines, int totalPages, double threshold);
}
