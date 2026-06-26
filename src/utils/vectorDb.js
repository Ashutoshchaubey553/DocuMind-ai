/**
 * Calculates the cosine similarity between two vector embeddings.
 * @param {Array<number>} a Vector A.
 * @param {Array<number>} b Vector B.
 * @returns {number} Cosine similarity score between -1 and 1.
 */
export function cosineSimilarity(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Searches the local vector store for the top K most similar text chunks.
 * @param {Array<number>} queryEmbedding Embedding of the user query.
 * @param {Array<Object>} chunks List of chunks, each containing { id, text, embedding }.
 * @param {number} k Number of top results to retrieve.
 * @returns {Array<Object>} The top K retrieved chunks, enriched with a similarity score.
 */
export function searchVectorDb(queryEmbedding, chunks, k = 3) {
  if (!queryEmbedding || !chunks || chunks.length === 0) return [];
  
  const chunksWithScores = chunks.map(chunk => {
    if (!chunk.embedding) return { ...chunk, similarity: 0 };
    
    // Compute similarity
    const score = cosineSimilarity(queryEmbedding, chunk.embedding);
    
    return {
      ...chunk,
      similarity: score
    };
  });
  
  // Sort descending by similarity score
  chunksWithScores.sort((a, b) => b.similarity - a.similarity);
  
  // Return top K
  return chunksWithScores.slice(0, k);
}
