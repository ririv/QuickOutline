import { app, BrowserWindow, shell, ipcMain, dialog } from 'electron'
import { join } from 'node:path'
import { release } from 'node:os'
import { readFile, writeFile } from 'node:fs/promises'
import { PDFDocument, PDFName, PDFRef, PDFDict, PDFArray, PDFString, PDFNumber, StandardFonts, rgb } from 'pdf-lib'
import { v4 as uuidv4 } from 'uuid';

process.env.DIST_ELECTRON = join(__dirname, '..')
process.env.DIST = join(process.env.DIST_ELECTRON, '../dist')
process.env.PUBLIC = process.env.VITE_DEV_SERVER_URL
  ? join(process.env.DIST_ELECTRON, '../public')
  : join(process.env.DIST_ELECTRON, '../dist')

if (release().startsWith('6.1')) app.disableHardwareAcceleration()

if (process.platform === 'win32') app.setAppUserModelId(app.getName())

if (!app.requestSingleInstanceLock()) {
  app.quit()
  process.exit(0)
}

let win: BrowserWindow | null = null
const preload = join(__dirname, '../dist-electron/preload.js')
const url = process.env.VITE_DEV_SERVER_URL
const indexHtml = join(process.env.DIST, 'index.html')

async function createWindow() {
  win = new BrowserWindow({
    title: 'QuickOutline Electron',
    icon: join(process.env.PUBLIC, 'favicon.ico'),
    width: 1200,
    height: 800,
    webPreferences: {
      preload,
      nodeIntegration: false, 
      contextIsolation: true, 
      webSecurity: false 
    },
  })

  if (process.env.VITE_DEV_SERVER_URL) { 
    win.loadURL(url!)
    win.webContents.openDevTools()
  } else {
    win.loadFile(indexHtml)
  }

  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', new Date().toLocaleString())
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https:')) shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.whenReady().then(() => {
  ipcMain.handle('dialog:openFile', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
    })
    
    if (canceled) {
      return null
    } else {
      const filePath = filePaths[0]
      try {
        const content = await readFile(filePath)
        return { filePath, content } 
      } catch (error) {
        console.error('Failed to read file:', error)
        throw error
      }
    }
  })

  // IPC Handler: Save PDF Outline
  ipcMain.handle('dialog:savePdfOutline', async (_, { filePath, outline, offset = 0, scaleType = 'FIT_TO_WIDTH' }) => {
    try {
      const pdfBytes = await readFile(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes);

      const context = pdfDoc.context;
      const pages = pdfDoc.getPages();
      const pageRefs = pages.map(p => p.ref);
      const numPages = pages.length;

      // Recursive function to build outline items
      const buildOutlineItem = (item: any, parentRef: PDFRef) => {
        const originalPage = item.pageNumber || 1;
        const targetPageIndex = originalPage + offset - 1;

        let dest: PDFArray | null = null;
        if (targetPageIndex >= 0 && targetPageIndex < numPages) {
            const destPageRef = pageRefs[targetPageIndex];
            const pageHeight = pages[targetPageIndex].getSize().height;
            
            switch (scaleType) {
                case 'FIT_TO_PAGE':
                    dest = context.obj([destPageRef, PDFName.of('Fit')]);
                    break;
                case 'FIT_TO_WIDTH':
                    dest = context.obj([destPageRef, PDFName.of('FitH'), context.obj(pageHeight)]); 
                    break;
                case 'FIT_TO_HEIGHT':
                    dest = context.obj([destPageRef, PDFName.of('FitV'), context.obj(0)]); 
                    break;
                case 'ACTUAL_SIZE':
                    dest = context.obj([destPageRef, PDFName.of('XYZ'), context.obj(0), context.obj(pageHeight), context.obj(1)]); 
                    break;
                case 'NONE':
                default:
                    dest = context.obj([destPageRef, PDFName.of('XYZ'), context.obj(0), context.obj(pageHeight), null]); 
                    break;
            }
        }

        const outlineItemDict = context.obj({
          Title: PDFString.of(item.title),
          Parent: parentRef,
        });
        
        if (dest) {
            outlineItemDict.set(PDFName.of('Dest'), dest);
        }

        const outlineItemRef = context.register(outlineItemDict);

        let firstChildRef: PDFRef | null = null;
        let lastChildRef: PDFRef | null = null;
        let count = 0; 

        if (item.items && item.items.length > 0) {
           let prevRef: PDFRef | null = null;
           for (const subItem of item.items) {
             const childRef = buildOutlineItem(subItem, outlineItemRef);
             if (!firstChildRef) firstChildRef = childRef;
             
             if (prevRef) {
               const prevDict = context.lookup(prevRef) as PDFDict;
               prevDict.set(PDFName.of('Next'), childRef);
               
               const currentDict = context.lookup(childRef) as PDFDict;
               currentDict.set(PDFName.of('Prev'), prevRef);
             }
             
             prevRef = childRef;
             lastChildRef = childRef;
             count++; 
           }
        }

        if (firstChildRef) outlineItemDict.set(PDFName.of('First'), firstChildRef);
        if (lastChildRef) outlineItemDict.set(PDFName.of('Last'), lastChildRef);
        if (count !== 0) outlineItemDict.set(PDFName.of('Count'), context.obj(count));

        return outlineItemRef;
      };

      // Create Root Outline
      const outlinesDict = context.obj({
        Type: PDFName.of('Outlines'),
        Count: context.obj(outline.length)
      });
      const outlinesRef = context.register(outlinesDict);

      if (outline.length > 0) {
        let firstRef: PDFRef | null = null;
        let lastRef: PDFRef | null = null;
        let prevRef: PDFRef | null = null;

        for (const item of outline) {
          const itemRef = buildOutlineItem(item, outlinesRef);
          if (!firstRef) firstRef = itemRef;
          
          if (prevRef) {
            const prevDict = context.lookup(prevRef) as PDFDict;
            prevDict.set(PDFName.of('Next'), itemRef);
            
            const currentDict = context.lookup(itemRef) as PDFDict;
            currentDict.set(PDFName.of('Prev'), prevRef);
          }

          prevRef = itemRef;
          lastRef = itemRef;
        }

        if (firstRef) outlinesDict.set(PDFName.of('First'), firstRef);
        if (lastRef) outlinesDict.set(PDFName.of('Last'), lastRef);
      }

      pdfDoc.catalog.set(PDFName.of('Outlines'), outlinesRef);

      const newPdfBytes = await pdfDoc.save();
      await writeFile(filePath, newPdfBytes);
      return true;

    } catch (error) {
      console.error('Failed to save PDF outline:', error);
      throw error;
    }
  });

  // IPC Handler: Save PDF Page Labels
  ipcMain.handle('dialog:savePdfPageLabels', async (_, { filePath, rules }) => {
    try {
      const pdfBytes = await readFile(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const context = pdfDoc.context;
      const pages = pdfDoc.getPages();
      const numPages = pages.length;

      const pageLabelsDict = context.obj({
        Type: PDFName.of('PageLabels'),
        Nums: context.obj(new PDFArray())
      });
      const pageLabelsRef = context.register(pageLabelsDict);

      const NumsArray = pageLabelsDict.lookup(PDFName.of('Nums')) as PDFArray;

      rules.sort((a: any, b: any) => a.fromPage - b.fromPage);

      for (const rule of rules) {
        if (rule.fromPage > numPages) continue;

        NumsArray.push(context.obj(rule.fromPage - 1)); 

        const ruleDict = context.obj({
          S: PDFName.of(rule.style),
          P: PDFString.of(rule.prefix),
          St: context.obj(rule.start)
        });
        NumsArray.push(context.obj(ruleDict));
      }

      pdfDoc.catalog.set(PDFName.of('PageLabels'), pageLabelsRef);

      const newPdfBytes = await pdfDoc.save();
      await writeFile(filePath, newPdfBytes);
      return true;

    } catch (error) {
      console.error('Failed to save PDF page labels:', error);
      throw error;
    }
  });

  // IPC Handler: Get PDF Page Labels
  ipcMain.handle('dialog:getPageLabels', async (_, filePath) => {
    try {
      const pdfBytes = await readFile(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const catalog = pdfDoc.catalog;

      const pageLabelsRef = catalog.lookup(PDFName.of('PageLabels'));

      if (!pageLabelsRef) {
        return []; 
      }

      const pageLabelsDict = pageLabelsRef.lookup(PDFName.of('PageLabels')) as PDFDict;
      const numsArray = pageLabelsDict.lookup(PDFName.of('Nums')) as PDFArray;

      const rules: { id: string, fromPage: number, style: string, prefix: string, start: number }[] = [];
      for (let i = 0; i < numsArray.size(); i += 2) {
        const pageIndex = numsArray.lookup(i) as PDFNumber;
        const labelDict = numsArray.lookup(i + 1) as PDFDict;

        const styleName = labelDict.lookup(PDFName.of('S')) as PDFName | null;
        const prefixString = labelDict.lookup(PDFName.of('P')) as PDFString | null;
        const startNumber = labelDict.lookup(PDFName.of('St')) as PDFNumber | null;
        
        let style: string = 'NONE';
        if (styleName) {
            switch (styleName.toString()) {
                case '/D': style = 'DECIMAL_ARABIC_NUMERALS'; break;
                case '/r': style = 'LOWERCASE_ROMAN_NUMERALS'; break;
                case '/R': style = 'UPPERCASE_ROMAN_NUMERALS'; break;
                case '/a': style = 'LOWERCASE_LETTERS'; break;
                case '/A': style = 'UPPERCASE_LETTERS'; break;
            }
        }

        rules.push({
          id: uuidv4(), 
          fromPage: pageIndex.asNumber() + 1, 
          style: style,
          prefix: prefixString ? prefixString.asString() : '',
          start: startNumber ? startNumber.asNumber() : 1,
        });
      }
      return rules;

    } catch (error) {
      console.error('Failed to get PDF page labels:', error);
      throw error;
    }
  });

  // IPC Handler: Generate TOC Page
  ipcMain.handle('dialog:generateTocPage', async (_, { filePath, outline, title, insertPos }) => {
    try {
      const pdfBytes = await readFile(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      
      // Insert page
      const insertIndex = Math.max(0, Math.min(insertPos - 1, pdfDoc.getPageCount()));
      const page = pdfDoc.insertPage(insertIndex);
      const { width, height } = page.getSize();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      // Draw Title
      const titleSize = 20;
      const titleWidth = boldFont.widthOfTextAtSize(title, titleSize);
      page.drawText(title, {
        x: (width - titleWidth) / 2,
        y: height - 50,
        size: titleSize,
        font: boldFont,
        color: rgb(0, 0, 0),
      });

      // Draw Items (Simplified - single page, no wrapping)
      let y = height - 100;
      const fontSize = 12;
      const lineHeight = 18;

      const drawItemRecursive = (items: any[], level: number) => {
        for (const item of items) {
            if (y < 50) return; 

            const indent = level * 20;
            const text = item.title;
            const pageNum = item.pageNumber ? item.pageNumber.toString() : "";

            page.drawText(text, {
                x: 50 + indent,
                y: y,
                size: fontSize,
                font: font,
                color: rgb(0, 0, 0),
            });

            if (pageNum) {
                const pnWidth = font.widthOfTextAtSize(pageNum, fontSize);
                page.drawText(pageNum, {
                    x: width - 50 - pnWidth,
                    y: y,
                    size: fontSize,
                    font: font,
                    color: rgb(0, 0, 0),
                });
            }

            y -= lineHeight;

            if (item.items) {
                drawItemRecursive(item.items, level + 1);
            }
        }
      };

      drawItemRecursive(outline, 0);

      const newPdfBytes = await pdfDoc.save();
      await writeFile(filePath, newPdfBytes);
      return true;

    } catch (error) {
      console.error('Failed to generate TOC page:', error);
      throw error;
    }
  });

  // IPC Handler: Read specific file by path
  ipcMain.handle('dialog:readSpecificFile', async (_, filePath) => {
    try {
      const content = await readFile(filePath);
      return { filePath, content };
    } catch (error) {
      console.error(`Failed to read specific file ${filePath}:`, error);
      throw error;
    }
  });

  createWindow()
})

app.on('window-all-closed', () => {
  win = null
  if (process.platform !== 'darwin') app.quit()
})

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore()
    win.focus()
  }
})

app.on('activate', () => {
  const allWindows = BrowserWindow.getAllWindows()
  if (allWindows.length) {
    allWindows[0].focus()
  } else {
    createWindow()
  }
})
