import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = workerUrl;

function readLines(items) {
  const lines = [];
  let line = '';
  let previous;

  for (const item of items) {
    if (!('str' in item)) continue;
    const x = item.transform[4];
    const y = item.transform[5];

    if (previous && Math.abs(y - previous.y) > Math.max(2, previous.height * 0.25)) {
      lines.push(line);
      line = '';
      previous = undefined;
    }

    if (line && previous && x - previous.end > Math.max(1, item.height * 0.12)) line += ' ';
    line += item.str;
    previous = { y, end: x + item.width, height: item.height };

    if (item.hasEOL) {
      lines.push(line);
      line = '';
      previous = undefined;
    }
  }

  if (line) lines.push(line);
  return lines.join('\n');
}

export async function readPdf(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = getDocument({ data, isEvalSupported: false });

  try {
    const pdf = await loadingTask.promise;
    const pages = [];
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      const { items } = await page.getTextContent();
      pages.push(readLines(items));
    }
    return pages.join('\n');
  } finally {
    await loadingTask.destroy();
  }
}
