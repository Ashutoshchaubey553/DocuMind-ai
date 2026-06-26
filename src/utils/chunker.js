/**
 * Splitting text into overlapping chunks, respecting sentence boundaries.
 * @param {string} text The raw extracted document text.
 * @param {number} size Chunk size in words.
 * @param {number} overlap Chunk overlap in words.
 * @returns {Array<{id: number, text: string, wordCount: number}>} Array of chunks.
 */
export function chunkText(text, size = 150, overlap = 30) {
  if (!text || text.trim() === '') return [];
  
  // Normalize whitespace
  const cleanText = text.replace(/\s+/g, ' ').trim();
  
  // Split into sentences, keeping punctuation
  const sentences = cleanText.split(/(?<=[.!?])\s+/);
  
  const chunks = [];
  let currentChunk = [];
  let currentWordCount = 0;
  
  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i];
    const sentenceWords = sentence.split(' ').filter(w => w.length > 0);
    const sentenceWordCount = sentenceWords.length;
    
    // If a single sentence is larger than the chunk size, split it by words directly
    if (sentenceWordCount > size) {
      if (currentChunk.length > 0) {
        chunks.push(currentChunk.join(' '));
        currentChunk = [];
        currentWordCount = 0;
      }
      
      let wordIdx = 0;
      while (wordIdx < sentenceWords.length) {
        const slice = sentenceWords.slice(wordIdx, wordIdx + size);
        chunks.push(slice.join(' '));
        wordIdx += (size - overlap);
      }
      continue;
    }
    
    // If adding this sentence exceeds size limit, push current chunk and start new one with overlap
    if (currentWordCount + sentenceWordCount > size) {
      if (currentChunk.length > 0) {
        chunks.push(currentChunk.join(' '));
        
        // Take overlap words from the end of the current chunk
        const currentWords = currentChunk.join(' ').split(' ');
        const overlapWords = currentWords.slice(Math.max(0, currentWords.length - overlap));
        currentChunk = [...overlapWords, sentence];
      } else {
        currentChunk = [sentence];
      }
      currentWordCount = currentChunk.join(' ').split(' ').filter(w => w.length > 0).length;
    } else {
      currentChunk.push(sentence);
      currentWordCount += sentenceWordCount;
    }
  }
  
  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join(' '));
  }
  
  // Format into chunks with IDs
  return chunks.map((chunkText, index) => {
    const trimmed = chunkText.trim();
    return {
      id: index,
      text: trimmed,
      wordCount: trimmed.split(' ').filter(w => w.length > 0).length
    };
  });
}
