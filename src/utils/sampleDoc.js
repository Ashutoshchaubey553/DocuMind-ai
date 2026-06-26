export const SAMPLE_DOCUMENT = {
  name: "rag_architecture_guide.txt",
  text: `Retrieval-Augmented Generation (RAG) Architecture & Implementation Guide
By AI Engineering Group, 2026.

1. Overview of RAG Systems
Retrieval-Augmented Generation (RAG) is a design pattern used to optimize the output of Large Language Models (LLMs) by referencing an authoritative, external knowledge base before generating a response. Standard LLMs are frozen in time and prone to "hallucinations" (generating plausible-sounding but false facts). RAG resolves this by decoupling the knowledge source from the model's parameters. When a user asks a question, the system queries a document store, retrieves relevant passages, and appends them to the LLM prompt as context. This ensures that the generated response is grounded, factual, and verifiable through citations.

2. Document Ingestion and Chunking Strategies
The ingestion pipeline is the foundation of any RAG system. Raw files like PDFs, Word documents, or HTML pages are first parsed into plain text. This text is then broken down into smaller segments called "chunks." Proper chunking is critical: if chunks are too small, they lose vital semantic context; if they are too large, they dilute the specific answer and risk exceeding the LLM's context window. Common chunking strategies include fixed-character splitting and recursive-sentence splitting. It is standard practice to include an "overlap" of words or characters between adjacent chunks (e.g., 20-50 words) to ensure that concepts split across borders are preserved in both contexts.

3. Vector Embeddings and Indexing
Once documents are chunked, they must be converted into numerical representations that capture semantic meaning. This is achieved using embedding models (such as MiniLM or Ada), which output dense vectors in high-dimensional space (e.g., 384 or 1536 dimensions). In this vector space, text segments with similar meanings reside close to one another, regardless of whether they share exact words. These chunk vectors are stored in a Vector Database (like Pinecone, Chroma, or a local cosine index). When a user submits a query, the query itself is embedded using the same model, and a similarity search is performed.

4. Similarity Search and Cosine Distance
To retrieve relevant document chunks, the system calculates the mathematical similarity between the query vector and all chunk vectors in the database. The most common metric for this is Cosine Similarity, which measures the cosine of the angle between two vectors. Cosine similarity outputs a score between -1 and 1, where 1 indicates identical directional alignment. Mathematically, it is defined as the dot product of the vectors divided by the product of their magnitudes. If the vectors are pre-normalized, the cosine similarity is simply the dot product, making calculations extremely fast. The top-K chunks with the highest scores are selected as context.

5. Generation, Prompt Construction, and Citations
The final phase of RAG is Generation. The system constructs a structured prompt combining the user's original query and the retrieved top-K chunks as grounding context. The prompt instructs the LLM: "Answer the query using ONLY the provided text segments. Cite your sources using [ID] notation." The LLM (e.g., Gemini or GPT-4) reads this context and synthesizes a coherent answer. By generating inline citations (like [1] or [2]), the user can verify exactly which chunk was used to support each claim, bridging the gap between open-ended chat and reliable factual lookup.
`
};
