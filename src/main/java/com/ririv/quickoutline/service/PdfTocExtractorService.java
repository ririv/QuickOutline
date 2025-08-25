package com.ririv.quickoutline.service;

import com.itextpdf.kernel.pdf.PdfDocument;
import com.itextpdf.kernel.pdf.PdfReader;
import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.pdfProcess.TocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.ChromeExtensionStyleTocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.HeuristicTocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.ItextContentExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.LegacyTocExtractor;
import com.ririv.quickoutline.pdfProcess.itextImpl.ItextTocExtractor;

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
           // Instantiate the desired implementation
           HeuristicTocExtractor algorithm = new ChromeExtensionStyleTocExtractor();
           // Inject it into the extractor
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