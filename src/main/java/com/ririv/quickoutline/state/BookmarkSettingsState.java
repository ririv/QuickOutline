package com.ririv.quickoutline.state;

import com.ririv.quickoutline.model.Bookmark;
import javafx.beans.property.DoubleProperty;
import javafx.beans.property.ObjectProperty;
import javafx.beans.property.SimpleDoubleProperty;
import javafx.beans.property.SimpleObjectProperty;

public class BookmarkSettingsState {
    private final ObjectProperty<Integer> offset = new SimpleObjectProperty<>(null);
    private final ObjectProperty<Bookmark> rootBookmark = new SimpleObjectProperty<>();
    private final DoubleProperty heuristicThreshold = new SimpleDoubleProperty(15.0);

    public double getHeuristicThreshold() {
        return heuristicThreshold.get();
    }

    public DoubleProperty heuristicThresholdProperty() {
        return heuristicThreshold;
    }

    public void setHeuristicThreshold(double heuristicThreshold) {
        this.heuristicThreshold.set(heuristicThreshold);
    }

    public Integer getOffset() {
        return offset.get();
    }

    public ObjectProperty<Integer> offsetProperty() {
        return offset;
    }

    public void setOffset(Integer offset) {
        this.offset.set(offset);
    }

    public Bookmark getRootBookmark() {
        return rootBookmark.get();
    }

    public ObjectProperty<Bookmark> rootBookmarkProperty() {
        return rootBookmark;
    }

    public void setRootBookmark(Bookmark rootBookmark) {
        this.rootBookmark.set(rootBookmark);
    }
}
