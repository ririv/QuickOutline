import { contextBridge, ipcRenderer } from 'electron'
import { OutlineItem, PageLabelRule } from '../src/renderer/types'; // Import types

// Use `contextBridge` to expose Node.js APIs to the renderer.
// The context bridge allows the renderer process to securely access
// a restricted set of Node.js APIs and modules that you define.
// This is essential for maintaining security and preventing
// arbitrary access to the system.

contextBridge.exposeInMainWorld('electronAPI', {
  openFile: () => ipcRenderer.invoke('dialog:openFile'),
  savePdfOutline: (filePath: string, outline: OutlineItem[], offset: number, scaleType: string) => ipcRenderer.invoke('dialog:savePdfOutline', { filePath, outline, offset, scaleType }),
  savePdfPageLabels: (filePath: string, rules: PageLabelRule[]) => ipcRenderer.invoke('dialog:savePdfPageLabels', { filePath, rules }),
  getPageLabels: (filePath: string) => ipcRenderer.invoke('dialog:getPageLabels', filePath),
  readSpecificFile: (filePath: string) => ipcRenderer.invoke('dialog:readSpecificFile', filePath),
  generateTocPage: (filePath: string, outline: OutlineItem[], title: string, insertPos: number) => ipcRenderer.invoke('dialog:generateTocPage', { filePath, outline, title, insertPos }),
  on: (channel: string, callback: (event: any, ...args: any[]) => void) => {
      ipcRenderer.on(channel, callback);
  }
})
