import { pipeline, env } from '@huggingface/transformers';

// Disable loading local models since they reside in Hugging Face Hub (CDN)
env.allowLocalModels = false;

let embedder = null;

// Initialize or return the cached embedding pipeline
async function getEmbedder() {
  if (!embedder) {
    embedder = await pipeline('feature-extraction', 'xenova/all-MiniLM-L6-v2', {
      progress_callback: (progress) => {
        // Send loading status back to main thread
        self.postMessage({
          type: 'load-progress',
          data: progress
        });
      }
    });
  }
  return embedder;
}

// Listen for messages from the main React application
self.addEventListener('message', async (event) => {
  const { type, data } = event.data;

  if (type === 'load') {
    try {
      self.postMessage({ type: 'status', status: 'initializing' });
      await getEmbedder();
      self.postMessage({ type: 'status', status: 'ready' });
    } catch (error) {
      self.postMessage({ type: 'error', error: `Failed to load embedding model: ${error.message}` });
    }
  }

  if (type === 'embed') {
    try {
      const { texts, isQuery } = data;
      const pipe = await getEmbedder();
      
      const embeddings = [];
      self.postMessage({ 
        type: 'embed-status', 
        status: 'generating', 
        total: texts.length, 
        current: 0 
      });

      for (let i = 0; i < texts.length; i++) {
        const text = texts[i];
        
        // Extract embeddings (mean pooled and normalized for direct cosine similarity calculation)
        const output = await pipe(text, { pooling: 'mean', normalize: true });
        const embedding = Array.from(output.data);
        embeddings.push(embedding);

        self.postMessage({ 
          type: 'embed-progress', 
          current: i + 1, 
          total: texts.length 
        });
      }

      self.postMessage({ 
        type: 'embed-result', 
        embeddings, 
        isQuery 
      });
    } catch (error) {
      self.postMessage({ type: 'error', error: `Embedding generation failed: ${error.message}` });
    }
  }
});
