package com.ririv.quickoutline.service;

import com.itextpdf.kernel.pdf.PdfDocument;
import com.itextpdf.kernel.pdf.PdfReader;
import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.TocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.HeuristicTocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.ItextContentExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.SimpleTocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.ItextTocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.ChromeExtensionStyleTocExtractor;

import java.io.IOException;
import java.util.List;

public class PdfTocExtractorService {

   public String extract(String pdfPath){
       try {
              TocExtractor tocExtractor = new ItextTocExtractor(pdfPath);
              return String.join("\n", tocExtractor.extract());
         } catch (IOException e) {
              e.printStackTrace();
              return "";
       }
   }
   public String extract(String pdfPath, int startPageNum, int endPageNum){
         try {
              TocExtractor tocExtractor = new ItextTocExtractor(pdfPath);
              return tocExtractor.extract(startPageNum, endPageNum).toString();
            } catch (IOException e) {
              e.printStackTrace();
              return "";
         }
   }

   public Bookmark extractFromContent(String pdfPath, double threshold) {
       try {
           PdfDocument pdfDoc = new PdfDocument(new PdfReader(pdfPath));
           HeuristicTocExtractor algorithm = new ChromeExtensionStyleTocExtractor();
           ItextContentExtractor tocExtractor = new ItextContentExtractor(pdfDoc, threshold, algorithm);
           List<Bookmark> bookmarks = tocExtractor.extract();
           pdfDoc.close();
           return Bookmark.convertListToBookmarkTree(bookmarks);
       } catch (IOException e) {
           e.printStackTrace();
           return Bookmark.createRoot(); // Return an empty root bookmark on error
       }
   }
}