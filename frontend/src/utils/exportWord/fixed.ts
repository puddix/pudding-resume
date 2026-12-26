import { Document, Packer, Paragraph } from 'docx';
import { a4Size, fixedPage, pngBytes } from './images';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

export async function exportFixedWord(pdf: Blob, onPage: (page: number, total: number) => void) {
  GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = getDocument({ data: await pdf.arrayBuffer() });
  const canvas = document.createElement('canvas');
  const pages: Paragraph[] = [];
  try {
    const documentPDF = await task.promise;
    for (let i = 1; i <= documentPDF.numPages; i++) {
      onPage(i, documentPDF.numPages);
      const page = await documentPDF.getPage(i);
      const viewport = page.getViewport({ scale: 3 }); // 216 dpi
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      pages.push(fixedPage(await pngBytes(canvas), i));
      page.cleanup();
    }
  } finally {
    canvas.width = canvas.height = 0;
    await task.destroy();
  }
  return Packer.toBlob(new Document({
    sections: [{
      properties: { page: {
        size: a4Size,
        margin: { top: 0, bottom: 0, left: 0, right: 0, header: 0, footer: 0 },
      } },
      children: pages,
    }],
  }));
}
