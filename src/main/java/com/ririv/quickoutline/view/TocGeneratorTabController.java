package com.ririv.quickoutline.view;

import com.google.inject.Inject;
import com.ririv.quickoutline.event.AppEventBus;
import com.ririv.quickoutline.event.ExtractTocFromContentEvent;
import com.ririv.quickoutline.event.ShowMessageEvent;
import com.ririv.quickoutline.model.Bookmark;
import com.ririv.quickoutline.service.PdfTocPageGeneratorService;
import com.ririv.quickoutline.state.BookmarkSettingsState;
import com.ririv.quickoutline.state.CurrentFileState;
import com.ririv.quickoutline.utils.LocalizationManager;
import com.ririv.quickoutline.view.controls.message.Message;
import javafx.beans.binding.Bindings;
import javafx.event.ActionEvent;
import javafx.fxml.FXML;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.control.Slider;

import java.io.IOException;
import java.util.ResourceBundle;

public class TocGeneratorTabController {

    private final PdfTocPageGeneratorService pdfTocPageGeneratorService;
    private final CurrentFileState currentFileState;
    private final BookmarkSettingsState bookmarkSettingsState;
    private final AppEventBus eventBus;
    private final ResourceBundle bundle = LocalizationManager.getResourceBundle();

    @FXML private Button generateFromContentBtn;
    @FXML private Slider thresholdSlider;
    @FXML private Label thresholdValueLabel;

    @Inject
    public TocGeneratorTabController(PdfTocPageGeneratorService pdfTocPageGeneratorService, CurrentFileState currentFileState, BookmarkSettingsState bookmarkSettingsState, AppEventBus eventBus) {
        this.pdfTocPageGeneratorService = pdfTocPageGeneratorService;
        this.currentFileState = currentFileState;
        this.bookmarkSettingsState = bookmarkSettingsState;
        this.eventBus = eventBus;
    }

    @FXML
    public void initialize() {
        // Bind the slider value to the state property
        bookmarkSettingsState.heuristicThresholdProperty().bind(thresholdSlider.valueProperty());

        // Bind the label to display the slider's value, formatted to one decimal place
        thresholdValueLabel.textProperty().bind(Bindings.createStringBinding(
                () -> String.format("%.1f", thresholdSlider.getValue()),
                thresholdSlider.valueProperty()
        ));
    }

    @FXML
    void generateFromContentAction(ActionEvent event) {
        if (currentFileState.getSrcFile() == null) {
            eventBus.publish(new ShowMessageEvent(bundle.getString("message.choosePDFFile"), Message.MessageType.WARNING));
            return;
        }
        eventBus.publish(new ExtractTocFromContentEvent());
    }

    @FXML
    void generateTocPageAction(ActionEvent event) {
        if (currentFileState.getSrcFile() == null) {
            eventBus.publish(new ShowMessageEvent(bundle.getString("message.choosePDFFile"), Message.MessageType.WARNING));
            return;
        }

        String srcFile = currentFileState.getSrcFile().toString();
        String destFile = currentFileState.getDestFile().toString();
        Bookmark rootBookmark = bookmarkSettingsState.getRootBookmark();

        if (rootBookmark == null || rootBookmark.getChildren().isEmpty()) {
            eventBus.publish(new ShowMessageEvent(bundle.getString("message.noContentToSet"), Message.MessageType.WARNING));
            return;
        }

        try {
            pdfTocPageGeneratorService.createTocPage(srcFile, destFile, rootBookmark.getChildren());
            eventBus.publish(new ShowMessageEvent(bundle.getString("alert.FileSavedAt") + destFile, Message.MessageType.SUCCESS));
        } catch (IOException e) {
            eventBus.publish(new ShowMessageEvent("Failed to generate TOC page: " + e.getMessage(), Message.MessageType.ERROR));
            e.printStackTrace();
        }
    }
}