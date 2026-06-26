# DocuMind AI: Visual RAG & Interactive Research Assistant

DocuMind AI is a premium, fully client-side Retrieval-Augmented Generation (RAG) research assistant. Built with React and Vite, it extracts text from documents, chunks it, generates vector embeddings locally using WebAssembly, performs similarity searches, and queries Gemini for answers—all directly within the user's browser.

A key highlight of the project is the **Interactive 2D Vector Space Visualizer**, which models the mathematical relationship between document chunks as a force-directed physical graph. Chunks pull together or push apart based on their embedding cosine similarities, allowing recruiters to visually inspect the search retrieval process in real-time.

---

## 🌟 Key Features

1. **Local Embeddings (WASM)**: Runs the `all-MiniLM-L6-v2` embedding model inside the browser using `@huggingface/transformers` in a dedicated Web Worker, preventing main thread freezes.
2. **2D Vector Space Graph**: A custom HTML5 Canvas-based physics engine mapping chunk vectors in a similarity-attracted force cluster, visualizing semantic search and context retrieval.
3. **Client-side PDF & Text Parsing**: Parses PDFs entirely in the browser using Mozilla's `pdfjs-dist` worker pipeline.
4. **Citations & Document Viewer**: Answers synthesized by Gemini include inline clickable citations (`[1]`, `[2]`). Hovering over or clicking a citation highlights and scrolls the source document chunk into view.
5. **Zero-Backend Deployment**: Since it runs entirely on the client side, it can be hosted for free on GitHub Pages, Vercel, or Netlify with no database servers or backend subscriptions.
6. **Demo / Offline Fallback Mode**: Contains built-in RAG guide sample texts and synthesized mock responses, letting recruiters evaluate the RAG pipeline instantly without entering a Gemini API key.

---

## 🛠️ Tech Stack

- **Frontend**: React.js (Vite, JavaScript)
- **Styling**: Modern CSS Grid, Glassmorphic panels, Custom Neon Glow animations
- **WASM Embedding Engine**: `@huggingface/transformers` (`xenova/all-MiniLM-L6-v2` - 384 dimensions)
- **PDF Text Parsing**: `pdfjs-dist` (PDF.js)
- **Icons**: `lucide-react`
- **Generative AI Model**: Google Gemini API (`gemini-1.5-flash`)

---

## 🚀 Quick Start

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Ashutoshchaubey553/DocuMind-ai.git
   cd DocuMind-ai
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Launch local development server:
   ```bash
   npm run dev
   ```

4. Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## 💡 How It Works (RAG Pipeline)

```mermaid
graph TD
    A[Upload PDF/TXT/MD] --> B[Client-Side Text Extraction]
    B --> C[Sentence-Aware Word Chunking]
    C --> D[WASM MiniLM Web Worker Embeddings]
    D --> E[Local Memory Vector Index]
    F[User Query] --> G[Query Embedded via WASM Worker]
    G --> H[Cosine Similarity Search]
    H -->|Retrieve Top-K Chunks| I[Construct Grounded prompt]
    I --> J[Call Gemini API]
    J --> K[Render Response with Clickable Citations]
    E -.->|Similarity Matrix| L[2D Force-Directed Cluster Map]
```

1. **Ingestion & Chunking**: The text is parsed, cleaned, and split into overlapping segments using a sentence-aware sliding window chunker.
2. **Embedding**: Chunks are sent to a background Web Worker where the local WASM model converts them to 384-dimensional floating point vectors.
3. **Similarity Index**: When a question is typed, the query is embedded, and a cosine similarity dot-product search matches it against chunk vectors.
4. **Clustering & Visualizer**: Chunks are drawn on a Canvas. Cosine similarities between nodes calculate spring attraction forces, clustering similar content together.
5. **Generative Grounding**: Top scoring chunks are appended to a system prompt, and the Gemini API is called to synthesize an answer restricted purely to the parsed texts, complete with inline citations.

---

## 💼 Resume Highlights for Freshers
- Implemented **WebAssembly (WASM)** client-side neural network execution to run feature-extraction pipelines off the main thread.
- Designed a custom **Spring Physics simulation** on HTML5 Canvas to map high-dimensional embeddings into a semantic grid.
- Engineered a modular, scalable React state context syncing selected indexes across the Chat Assistant, Vector Visualizer, and Document Reader panels.
- Leveraged **Gemini 1.5 API** with prompt engineering bounds to enforce strict citation and hallucination suppression.
