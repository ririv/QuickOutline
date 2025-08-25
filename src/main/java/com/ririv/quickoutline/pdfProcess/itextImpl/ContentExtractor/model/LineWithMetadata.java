package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model;

public class LineWithMetadata {
    private final String textContent;
    private final Style style;
    private final int pageNum;
    private final float x;
    private final float y;
    private final float width;
    private final double skew;
    private final com.itextpdf.kernel.geom.Rectangle pageSize;

    public LineWithMetadata(String t, Style s, int p, float x, float y, float width, double skew, com.itextpdf.kernel.geom.Rectangle ps) {
        this.textContent = t;
        this.style = s;
        this.pageNum = p;
        this.x = x;
        this.y = y;
        this.width = width;
        this.skew = skew;
        this.pageSize = ps;
    }

    public String getTextContent() { return textContent; }
    public Style getStyle() { return style; }
    public int getPageNum() { return pageNum; }
    public float getX() { return x; }
    public float getY() { return y; }
    public float getWidth() { return width; }
    public double getSkew() { return skew; }
    public com.itextpdf.kernel.geom.Rectangle getPageSize() { return pageSize; }
}
