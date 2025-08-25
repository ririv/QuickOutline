package com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.advancedContentExtractor.subExtractor;

import com.ririv.quickoutline.pdfProcess.itextImpl.contentExtractor.model.TextBlock;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

public class FormulaBlockFilter {

    private static final Map<Character, Integer> SYMBOL_WEIGHTS = Map.ofEntries(
            Map.entry('=', 10),
            Map.entry('{', 5), Map.entry('}', 5),
            Map.entry('+', 5),
            Map.entry('/', 3), Map.entry('*', 3),
            Map.entry('-', 1), Map.entry('~', 1),
            Map.entry('[', 1), Map.entry(']', 1),
            Map.entry('(', 1), Map.entry(')', 1)
    );

    private static final Pattern EQUATION_NUMBER_PATTERN = Pattern.compile(".*\\(\\d+(\\.\\d+)?\\)\\s*$");

    public void filter(List<TextBlock> blocks) {
        for (TextBlock block : blocks) {
            if (block.type == 0 && (isFormulaBySymbolDensity(block) || isFormulaByNumbering(block))) {
                block.type = 13; // Mark as Formula/Equation
            }
        }
    }

    private boolean isFormulaBySymbolDensity(TextBlock block) {
        int score = 0;
        for (char c : block.getText().toCharArray()) {
            score += SYMBOL_WEIGHTS.getOrDefault(c, 0);
        }
        return score >= 10; // Increased threshold for higher confidence
    }

    private boolean isFormulaByNumbering(TextBlock block) {
        return EQUATION_NUMBER_PATTERN.matcher(block.getText().trim()).matches();
    }
}