package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model;

public class HeadingInfo {
    private final LineProfile profile;
    public int level;

    public HeadingInfo(LineProfile p, int l) {
        this.profile = p;
        this.level = l;
    }

    public LineProfile getProfile() {
        return profile;
    }

    public int getLevel() {
        return level;
    }

    public void setLevel(int level) {
        this.level = level;
    }
}
