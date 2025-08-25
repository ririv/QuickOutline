package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model;

public class TextChunk {
    private final String text;
    private final String fontName;
    private final float fontSize;
    private final float x;
    private final float y;
    private final float width;
    private final float singleSpaceWidth;

    public TextChunk(String text, String fontName, float fontSize, float x, float y, float width, float singleSpaceWidth) {
        this.text = text;
        this.fontName = fontName;
        this.fontSize = fontSize;
        this.x = x;
        this.y = y;
        this.width = width;
        this.singleSpaceWidth = singleSpaceWidth;
    }

    public String getText() {
        return text;
    }

    public String getFontName() {
        return fontName;
    }

    public float getFontSize() {
        return fontSize;
    }

    public float getX() {
        return x;
    }

    public float getY() {
        return y;
    }

    public float getWidth() {
        return width;
    }

    public float getSingleSpaceWidth() {
        return singleSpaceWidth;
    }

    @Override
    public String toString() {
        return "TextChunk{"
               + "text='" + text + "'"
               + ", fontName='" + fontName + "'"
               + ", fontSize=" + fontSize
               + ", x=" + x
               + ", y=" + y
               + ", width=" + width
               + ", singleSpaceWidth=" + singleSpaceWidth
               + "}";
    }
}
