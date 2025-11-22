import { Bookmark } from '../model/Bookmark';
import { BookmarkViewModel, createViewModel } from '../viewmodel/BookmarkViewModel';
import { TextProcessor, Method } from './textProcess/TextProcessor';

export { Method };

interface FindContext {
  item: BookmarkViewModel;
  parent: BookmarkViewModel | null;
  list: BookmarkViewModel[];
  index: number;
}

class OutlineService {
  private textProcessor = new TextProcessor();

  parseTextToPureModel(text: string, method: Method = Method.SEQ): Bookmark[] {
    return this.textProcessor.process(text, method);
  }
  
  parseText(text: string, method: Method = Method.SEQ): BookmarkViewModel[] {
    const bookmarkTree = this.parseTextToPureModel(text, method);
    return bookmarkTree.map(b => createViewModel(b));
  }

  autoFormat(text: string): string {
    const tree = this.textProcessor.process(text, Method.SEQ);
    const vmTree = tree.map(b => createViewModel(b));
    return this.serializeText(vmTree);
  }

  serializeText(viewModels: BookmarkViewModel[], level = 0): string {
    let result = '';
    const indentStr = '    '.repeat(level);
    
    viewModels.forEach(vm => {
      const pagePart = vm.model.pageNumber ? ` [${vm.model.pageNumber}]` : '';
      result += `${indentStr}${vm.model.title}${pagePart}
`;
      if (vm.children && vm.children.length > 0) {
        result += this.serializeText(vm.children, level + 1);
      }
    });
    
    return result;
  }
  
  stripViewModels(viewModels: BookmarkViewModel[]): Bookmark[] {
    return viewModels.map(vm => ({
        title: vm.model.title,
        pageNumber: vm.model.pageNumber,
        children: this.stripViewModels(vm.children),
        dest: vm.model.dest,
    }));
  }

  // --- Tree Manipulation ---

  private traverse(items: BookmarkViewModel[], parent: BookmarkViewModel | null, callback: (ctx: FindContext) => boolean): boolean {
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item) continue;
      const context: FindContext = { item, parent, list: items, index: i };

      if (callback(context)) return true;

      if (item.children && item.children.length > 0) {
        if (this.traverse(item.children, item, callback)) return true;
      }
    }
    return false;
  }

  private findContext(items: BookmarkViewModel[], id: string): FindContext | null {
    let context: FindContext | null = null;
    this.traverse(items, null, (ctx) => {
      if (ctx.item.id === id) {
        context = ctx;
        return true;
      }
      return false;
    });
    return context;
  }
  
  toggleExpand(items: BookmarkViewModel[], id: string): BookmarkViewModel[] {
    return items.map(item => {
      if (item.id === id) {
        return { ...item, isExpanded: !item.isExpanded };
      }
      if (item.children && item.children.length > 0) {
        return { ...item, children: this.toggleExpand(item.children, id) };
      }
      return item;
    });
  }

  renameItem(items: BookmarkViewModel[], id: string, newTitle: string): BookmarkViewModel[] {
    return items.map(item => {
      if (item.id === id) {
        return { ...item, model: { ...item.model, title: newTitle } };
      }
      if (item.children && item.children.length > 0) {
        return { ...item, children: this.renameItem(item.children, id, newTitle) };
      }
      return item;
    });
  }

  deleteItem(items: BookmarkViewModel[], id: string): BookmarkViewModel[] {
    return items
      .filter(item => item.id !== id)
      .map(item => {
        if (item.children && item.children.length > 0) {
          return { ...item, children: this.deleteItem(item.children, id) };
        }
        return item;
      });
  }

  addSibling(items: BookmarkViewModel[], targetId: string, currentPage: number): BookmarkViewModel[] {
    const context = this.findContext(items, targetId);
    if (!context) return items;
    
    const newModel: Bookmark = {
        title: 'New Item',
        pageNumber: context.item.model.pageNumber || currentPage,
        children: []
    };
    const newViewModel = createViewModel(newModel, context.item.indent);
    
    let newRoot = JSON.parse(JSON.stringify(items));
    const newContext = this.findContext(newRoot, targetId);
    if(newContext) {
        newContext.list.splice(newContext.index + 1, 0, newViewModel);
    }
    
    return newRoot;
  }

  addChild(items: BookmarkViewModel[], targetId: string, currentPage: number): BookmarkViewModel[] {
    let newRoot = JSON.parse(JSON.stringify(items));
    const parentContext = this.findContext(newRoot, targetId);
    if(!parentContext) return items;

    const parentItem = parentContext.item;
    const newModel: Bookmark = {
        title: 'New Child',
        pageNumber: parentItem.model.pageNumber || currentPage,
        children: []
    };
    const newViewModel = createViewModel(newModel, parentItem.indent + 1);

    if(!parentItem.children) parentItem.children = [];
    parentItem.children.unshift(newViewModel);
    parentItem.isExpanded = true;
    
    return newRoot;
  }

  promoteItem(items: BookmarkViewModel[], id: string): BookmarkViewModel[] {
      let newRoot = JSON.parse(JSON.stringify(items));
      let foundCtx = this.findContext(newRoot, id);
      
      if (!foundCtx || !foundCtx.parent) {
          return items; 
      }
      
      const { parent: currentParent } = foundCtx;
      
      let grandParentCtx = this.findContext(newRoot, currentParent.id);

      const [itemToMove] = foundCtx.list.splice(foundCtx.index, 1);
      
      if (grandParentCtx) {
          itemToMove.indent = grandParentCtx.item.indent + 1;
          grandParentCtx.list.splice(grandParentCtx.index + 1, 0, itemToMove);
      } else {
          itemToMove.indent = 0;
          const parentIndex = newRoot.findIndex((i: BookmarkViewModel) => i.id === currentParent.id);
          if (parentIndex !== -1) {
               newRoot.splice(parentIndex + 1, 0, itemToMove);
          }
      }
      
      return newRoot;
  }
  
  demoteItem(items: BookmarkViewModel[], id: string): BookmarkViewModel[] {
      let newRoot = JSON.parse(JSON.stringify(items));
      let foundCtx = this.findContext(newRoot, id);

      if (!foundCtx || foundCtx.index === 0) {
        return items;
      }
      
      const prevSibling = foundCtx.list[foundCtx.index - 1];
      const [itemToMove] = foundCtx.list.splice(foundCtx.index, 1);
      
      itemToMove.indent = prevSibling.indent + 1;
      if (!prevSibling.children) prevSibling.children = [];
      prevSibling.children.push(itemToMove);
      prevSibling.isExpanded = true;

      return newRoot;
  }
}

export const outlineService = new OutlineService();