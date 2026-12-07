import { BrowserWindow, ipcMain, app } from 'electron';
import path from 'path';
import fs from 'fs';

export function setupPdfPrinting() {
  ipcMain.handle('pdf:generate', async (_, { htmlData, filename, rawHtml }) => {
    // We create a hidden window
    const printWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    const htmlTemplate = rawHtml ? htmlData : `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: 'Helvetica', sans-serif; padding: 2rem; }
            .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 1rem; margin-bottom: 2rem; }
            .content { line-height: 1.6; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Dr. MonCabinet Clinic</h2>
            <p>Official Medical Prescription</p>
          </div>
          <div class="content">
            ${htmlData}
          </div>
        </body>
      </html>
    `;

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlTemplate)}`);
    
    // Wait for internal renderer layout just in case
    await new Promise(resolve => setTimeout(resolve, 500));

    try {
      const pdfBytes = await printWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4'
      });
      
      const savePath = path.join(app.getPath('downloads'), filename || `Prescription_${Date.now()}.pdf`);
      fs.writeFileSync(savePath, pdfBytes);

      printWindow.close();
      return savePath;
    } catch (e) {
      printWindow.close();
      throw e;
    }
  });
}
