import { PageLabelRule, ViewScaleType } from '../model/types';
import { BookmarkViewModel } from '../viewmodel/BookmarkViewModel';
import { outlineService } from './OutlineService'; 

class PdfService {
  async openFile(): Promise<{ filePath: string; content: Uint8Array } | null> {
    return await window.electronAPI.openFile();
  }

  async saveOutline(filePath: string, outline: BookmarkViewModel[], offset: number, scaleType: ViewScaleType): Promise<boolean> {
    const pureModel = outlineService.stripViewModels(outline);
    return await window.electronAPI.savePdfOutline(filePath, pureModel, offset, scaleType);
  }

  async savePageLabels(filePath: string, rules: PageLabelRule[]): Promise<boolean> {
    return await window.electronAPI.savePdfPageLabels(filePath, rules);
  }
}

export const pdfService = new PdfService();