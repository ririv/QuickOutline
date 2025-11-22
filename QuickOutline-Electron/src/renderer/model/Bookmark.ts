export interface Bookmark {
    title: string;
    pageNumber?: number;
    children: Bookmark[];
    // Optional: keep track of original PDF dest if needed, but text parsing often loses it
    dest?: any; 
}
