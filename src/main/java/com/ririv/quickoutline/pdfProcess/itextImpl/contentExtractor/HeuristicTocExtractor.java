package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor;

import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.LineWithMetadata;

import java.util.List;

public interface HeuristicTocExtractor {
    List<Bookmark> extract(List<LineWithMetadata> lines, int totalPages, double threshold);
}
