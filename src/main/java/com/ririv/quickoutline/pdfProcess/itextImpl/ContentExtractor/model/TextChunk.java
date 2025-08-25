package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model;

public class TextChunk {
    private final String text;
    private final String fontName;
    private final float fontSize;
    private final float x;
    private final float y;
    private final float width;
    private final float height;
    private final float singleSpaceWidth;
    private final double skew;

    public TextChunk(String text, float x, float y, float width, float height, String fontName, float fontSize, float singleSpaceWidth, double skew) {
        this.text = text;
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.fontName = fontName;
        this.fontSize = fontSize;
        this.singleSpaceWidth = singleSpaceWidth;
        this.skew = skew;
    }

    public String getText() { return text; }
    public String getFontName() { return fontName; }
    public float getFontSize() { return fontSize; }
    public float getX() { return x; }
    public float getY() { return y; }
    public float getWidth() { return width; }
    public float getSingleSpaceWidth() { return singleSpaceWidth; }
    public double getSkew() { return skew; }

    @Override
    public String toString() {
        return "TextChunk{"
               + "text='" + text + "'"
               + ", fontName='" + fontName + "'"
               + ", fontSize=" + fontSize
               + ", x=" + x
               + ", y=" + y
               + ", width=" + width
               + ", height=" + height
               + ", singleSpaceWidth=" + singleSpaceWidth
               + ", skew=" + skew
               + "}";
    }
}
