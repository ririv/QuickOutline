import { Bookmark } from '../model/Bookmark';
import { v4 as uuidv4 } from 'uuid';

export interface BookmarkViewModel {
    id: string;
    model: Bookmark;
    children: BookmarkViewModel[];
    
    // UI State
    isExpanded: boolean;
    isSelected: boolean;
    indent: number;
}

// Factory function to create a ViewModel from a Model
export function createViewModel(model: Bookmark, indent = 0): BookmarkViewModel {
    return {
        id: uuidv4(),
        model: model,
        children: model.children.map(child => createViewModel(child, indent + 1)),
        isExpanded: true,
        isSelected: false,
        indent: indent
    };
}
