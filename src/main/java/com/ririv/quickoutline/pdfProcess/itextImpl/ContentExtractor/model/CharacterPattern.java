package com.ririv.quickoutline.pdfProcess.itextImpl.ContentExtractor.model;

// Represents the character distribution pattern of a string.
public class CharacterPattern {
    private final int[] counts = new int[12];
    private int total = 0;

    public CharacterPattern(String text) {
        for (char c : text.toCharArray()) {
            int type = getCharType(c);
            counts[type]++;
            total++;
        }
    }

    // This is a simplified Java port of the nf() function in the JS.
    private int getCharType(char c) {
        if (Character.isUpperCase(c)) return 2;
        if (Character.isLowerCase(c)) return 3;
        if (Character.isDigit(c)) return 1;
        if (Character.isWhitespace(c)) return 10;
        if (c == '.' || c == '?' || c == '!') return 6;
        if (c == '-' || c == '_') return 7; // Punctuation Dash
        if (Character.isISOControl(c)) return 0; // Control character
        // Other punctuation, symbols etc.
        return 8;
    }

    // This is a port of the ig() function, which classifies the overall pattern.
    public int getPatternType() {
        if (total == 0) return 0;

        // Simplified logic from the JS's complex weighting system (eg map).
        // It prioritizes certain patterns over others.
        if (isMostly(2)) return 2; // Mostly uppercase
        if (isMostly(3)) return 3; // Mostly lowercase
        if (isMostly(1)) return 1; // Mostly numeric
        if (counts[6] > 0) return 6; // Contains sentence-ending punctuation

        return 0; // Default/mixed
    }

    private boolean isMostly(int typeIndex) {
        if (total == 0) return false;
        return (double) counts[typeIndex] / total > 0.7;
    }
}
