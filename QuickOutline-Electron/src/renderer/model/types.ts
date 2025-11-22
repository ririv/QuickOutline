export interface OutlineItem {
  id: string; // Unique identifier for UI manipulation
  title: string;
  dest: any; // PDF.js destination object (array or string)
  items: OutlineItem[];
  pageNumber?: number; // Resolved page number
  indent?: number; // Indentation level for UI rendering (optional, mainly for flat lists)
  
  // UI States
  isExpanded?: boolean;
  isSelected?: boolean;
  viewScale?: ViewScaleType;
}

export type ViewScaleType = 
  | "FIT_TO_PAGE" 
  | "ACTUAL_SIZE" 
  | "FIT_TO_WIDTH" 
  | "FIT_TO_HEIGHT" 
  | "NONE";

export type PageLabelNumberingStyle = 
  | "DECIMAL_ARABIC_NUMERALS" 
  | "UPPERCASE_ROMAN_NUMERALS" 
  | "LOWERCASE_ROMAN_NUMERALS" 
  | "UPPERCASE_LETTERS" 
  | "LOWERCASE_LETTERS"
  | "NONE";

export const PageLabelStyleMap = {
    "None": "NONE",
    "1, 2, 3, ...": "DECIMAL_ARABIC_NUMERALS",
    "i, ii, iii, ...": "LOWERCASE_ROMAN_NUMERALS",
    "I, II, III, ...": "UPPERCASE_ROMAN_NUMERALS",
    "a, b, c, ...": "LOWERCASE_LETTERS",
    "A, B, C, ...": "UPPERCASE_LETTERS",
};

export interface PageLabelRule {
  id: string; // Client-side ID for list rendering
  fromPage: number; // The physical page number (1-indexed) in the PDF where this rule starts
  style: PageLabelNumberingStyle;
  prefix: string;
  start: number; // The label number/letter this rule starts with
}
