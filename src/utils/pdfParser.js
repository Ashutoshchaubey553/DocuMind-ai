import * as pdfjsLib from 'pdfjs-dist';

// Dynamically point to matching PDF.js worker on unpkg CDN for smooth Vite builds
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.mjs`;

/**
 * Extracts all text from a PDF file page by page inside the browser.
 * @param {File} file PDF file uploaded by the user.
 * @returns {Promise<{fullText: string, pagesText: Array<{pageNum: number, text: string}>}>}
 */
export async function parsePdf(file) {
  const arrayBuffer = await file.arrayBuffer();
  
  // Load the PDF document
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  
  let fullText = '';
  const pagesText = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    
    // Concatenate items on page
    const pageText = textContent.items
      .map(item => item.str)
      .join(' ')
      .replace(/\s+/g, ' '); // Normalize spaces
      
    pagesText.push({ pageNum: i, text: pageText });
    fullText += pageText + '\n\n';
  }
  
  return { 
    fullText: fullText.trim(), 
    pagesText 
  };
}
