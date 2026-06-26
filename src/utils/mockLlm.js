/**
 * Generates an intelligent mock LLM response based on the query and retrieved chunks.
 * This simulates the behavior of a real RAG generation model.
 * 
 * @param {string} query The user's prompt.
 * @param {Array<Object>} retrievedChunks Chunks retrieved from local search.
 * @returns {string} The simulated RAG response containing citation markers.
 */
export function getMockLlmResponse(query, retrievedChunks) {
  const q = query.toLowerCase();
  
  // Find which chunk IDs were retrieved to construct citation indexes
  const chunkMap = {};
  retrievedChunks.forEach((c, index) => {
    chunkMap[c.id] = c.id; // Store maps for citation rendering
  });

  const hasChunk = (id) => id in chunkMap;

  // Let's create beautiful contextual answers matching common queries.
  // We check if the query relates to specific sections and whether the corresponding chunk was retrieved.
  
  if ((q.includes('what is rag') || q.includes('overview') || q.includes('explain rag')) && hasChunk(0)) {
    return `**Retrieval-Augmented Generation (RAG)** is a powerful design pattern designed to improve the factual reliability of LLMs [0]. 

Rather than relying purely on the model's internal weights (which are frozen and prone to making things up, known as "hallucination"), RAG queries an external, authoritative source [0]. When you ask a question, the system retrieves relevant portions of documents and appends them directly to the prompt as context. This grounds the final response in verified information and lets users click citations to check the sources [0].`;
  }

  if ((q.includes('chunk') || q.includes('ingest') || q.includes('split')) && hasChunk(1)) {
    return `Document chunking is the process of breaking raw files (like PDFs, TXT, or MD files) into smaller, readable segments [1]. 

Setting the right chunk size is critical:
* **Too small**: You lose context (e.g., separating a term from its definition).
* **Too large**: You dilute the response and waste the LLM's token context window [1].

Additionally, it is standard practice to set an **overlap** (e.g., 20-50 words) [1]. This ensures that any concept split in half on the border of a chunk is preserved in both adjacent chunks, maintaining continuity.`;
  }

  if ((q.includes('embedding') || q.includes('vector') || q.includes('index')) && hasChunk(2)) {
    return `Once documents are chunked, they are processed by an embedding model to create **Vector Embeddings** [2]. 

Embeddings are dense numerical vectors in high-dimensional space (for instance, the MiniLM model we are running locally generates 384 dimensions) [2]. In this space, texts that share semantic concepts are positioned closely together, even if they use different vocabulary. These vectors are then stored in a Vector Index or Database to enable fast similarity searches [2].`;
  }

  if ((q.includes('similarity') || q.includes('cosine') || q.includes('dot product') || q.includes('metric')) && hasChunk(3)) {
    return `To find the best context for a query, the system calculates the **Cosine Similarity** between the query's vector embedding and all chunk embeddings [3]. 

Cosine similarity measures the angle between vectors:
* A score of **1.0** indicates identical directional alignment [3].
* In this application, since our local Web Worker pre-normalizes the vectors, cosine similarity simplifies to the **dot product** of vectors [3]. This allows the search to execute in milliseconds directly in JavaScript. The top scoring chunks are then retrieved [3].`;
  }

  if ((q.includes('generation') || q.includes('prompt') || q.includes('cite') || q.includes('citation')) && hasChunk(4)) {
    return `The final phase of the RAG pipeline is **Generation** [4]. 

The retrieved top-K chunks are compiled together and formatted inside a system prompt along with the user's question [4]. The LLM is explicitly instructed to answer using *only* this context and to cite references using bracket notation (like [0] or [1]) [4]. This lets the UI link the text back to the reader, allowing users to scroll and highlight the source [4].`;
  }

  // General fallback answer synthesizing retrieved chunks dynamically
  let answer = `[DEMO MODE - Mock RAG Response]\n\nBased on your query, the local vector index retrieved the following context chunks: `;
  retrievedChunks.forEach((c, idx) => {
    answer += `Chunk #${c.id} (Match: ${(c.similarity * 100).toFixed(0)}%) `;
  });
  
  answer += `\n\nHere is a summary of the retrieved information:\n\n`;
  
  retrievedChunks.forEach(c => {
    // Take first 2 sentences of chunk text to synthesize a response
    const sentences = c.text.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ');
    answer += `* ${sentences} [${c.id}]\n`;
  });

  answer += `\n*Note: To query a live model for customized synthesis of your documents, enter a Gemini API Key in the Control Panel.*`;
  
  return answer;
}
