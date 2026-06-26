import React, { useState, useEffect, useRef } from 'react';
import { Layers, MessageSquare, Network } from 'lucide-react';

// Components
import ControlPanel from './components/ControlPanel';
import ChatAssistant from './components/ChatAssistant';
import DocumentReader from './components/DocumentReader';
import VectorVisualizer from './components/VectorVisualizer';

// Utilities
import { parsePdf } from './utils/pdfParser';
import { chunkText } from './utils/chunker';
import { searchVectorDb } from './utils/vectorDb';
import { SAMPLE_DOCUMENT } from './utils/sampleDoc';
import { getMockLlmResponse } from './utils/mockLlm';

export default function App() {
  // Configurations State
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('documind_api_key') || '');
  const [chunkSize, setChunkSize] = useState(150);
  const [chunkOverlap, setChunkOverlap] = useState(30);
  
  // Data Pipeline State
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [chunks, setChunks] = useState([]);
  const [tempChunks, setTempChunks] = useState([]); // Temporary state for display/tracking
  
  // RAG Search & Selection State
  const [retrievedChunks, setRetrievedChunks] = useState([]);
  const [selectedChunkId, setSelectedChunkId] = useState(null);
  
  // Chat Interface State
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'vis'
  
  // Engine loading logs
  const [processingStatus, setProcessingStatus] = useState({
    step: 'idle', // 'idle' | 'parsing' | 'loading-model' | 'embedding' | 'ready'
    progress: 0,
    text: 'Awaiting document upload...',
    chunksCount: 0
  });

  // Stable references to prevent React hooks closure bugs in the Web Worker event listener
  const apiKeyRef = useRef(apiKey);
  const chunksRef = useRef(chunks);
  const tempChunksRef = useRef(tempChunks);
  const workerRef = useRef(null);
  const currentQueryRef = useRef(''); // Tracks current query during worker roundtrips

  // Keep refs in sync with state changes
  useEffect(() => {
    apiKeyRef.current = apiKey;
  }, [apiKey]);

  useEffect(() => {
    chunksRef.current = chunks;
  }, [chunks]);

  useEffect(() => {
    tempChunksRef.current = tempChunks;
  }, [tempChunks]);

  // Initialize Web Worker for local embeddings
  useEffect(() => {
    // Create the worker relative to App.jsx
    workerRef.current = new Worker(new URL('./worker.js', import.meta.url), {
      type: 'module'
    });

    // Handle incoming messages from the worker thread
    workerRef.current.onmessage = (event) => {
      const { type, status, data, error, embeddings, isQuery, current, total } = event.data;

      if (type === 'load-progress') {
        setProcessingStatus(prev => ({
          ...prev,
          step: 'loading-model',
          progress: Math.round((data.loaded / data.total) * 100),
          text: `Downloading model weights: ${Math.round(data.loaded / 1024 / 1024)}MB / ${Math.round(data.total / 1024 / 1024)}MB`
        }));
      } else if (type === 'status') {
        if (status === 'initializing') {
          setProcessingStatus(prev => ({
            ...prev,
            step: 'loading-model',
            progress: 5,
            text: 'Setting up Hugging Face pipeline in worker thread...'
          }));
        } else if (status === 'ready') {
          setProcessingStatus(prev => ({
            ...prev,
            step: 'idle',
            progress: 100,
            text: 'Embedding engine loaded successfully.'
          }));
        }
      } else if (type === 'embed-status') {
        setProcessingStatus(prev => ({
          ...prev,
          step: 'embedding',
          progress: 0,
          text: `Preparing embedding extraction for ${total} segments...`
        }));
      } else if (type === 'embed-progress') {
        setProcessingStatus(prev => ({
          ...prev,
          step: 'embedding',
          progress: Math.round((current / total) * 100),
          text: `Generating embeddings: segment ${current} of ${total}`
        }));
      } else if (type === 'embed-result') {
        if (isQuery) {
          // Process query embedding similarity
          handleQueryEmbedding(embeddings[0]);
        } else {
          // Process document chunks embeddings
          handleDocumentEmbeddings(embeddings);
        }
      } else if (type === 'error') {
        setProcessingStatus(prev => ({
          ...prev,
          step: 'idle',
          progress: 0,
          text: `Error: ${error}`
        }));
        setIsLoading(false);
      }
    };

    // Trigger initial loading of the transformers model in the background worker
    workerRef.current.postMessage({ type: 'load' });

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  // Set API Key securely
  const handleApiKeyChange = (value) => {
    setApiKey(value);
    apiKeyRef.current = value;
    localStorage.setItem('documind_api_key', value);
  };

  // Run chunking and embeddings when a file is processed
  const handleFileExtraction = async (fileName, text) => {
    try {
      setProcessingStatus({
        step: 'parsing',
        progress: 80,
        text: 'Structuring raw text into coherent sentences...'
      });

      // Split text into semantic chunks
      const parsedChunks = chunkText(text, chunkSize, chunkOverlap);
      setTempChunks(parsedChunks);
      tempChunksRef.current = parsedChunks; // Update ref immediately

      // Trigger Web Worker to run local embeddings calculation
      workerRef.current.postMessage({
        type: 'embed',
        data: {
          texts: parsedChunks.map(c => c.text),
          isQuery: false
        }
      });
    } catch (err) {
      setProcessingStatus({
        step: 'idle',
        progress: 0,
        text: `Ingestion failed: ${err.message}`
      });
    }
  };

  // Handle uploaded files (PDF, TXT, MD)
  const handleFileUpload = async (file) => {
    if (!file) return;

    // Reset previous document states
    handleDeleteFile();

    setUploadedFiles([{ name: file.name, size: file.size }]);
    setProcessingStatus({
      step: 'parsing',
      progress: 25,
      text: `Parsing text from ${file.name}...`
    });

    try {
      let text = '';
      if (file.name.endsWith('.pdf')) {
        const parsed = await parsePdf(file);
        text = parsed.fullText;
      } else {
        text = await file.text();
      }

      if (!text || text.trim() === '') {
        throw new Error("No readable text found in document.");
      }

      await handleFileExtraction(file.name, text);
    } catch (err) {
      setProcessingStatus({
        step: 'idle',
        progress: 0,
        text: `Error parsing file: ${err.message}`
      });
    }
  };

  // Trigger Demo Mode Loading
  const handleTriggerDemo = () => {
    handleDeleteFile();
    setUploadedFiles([{ name: SAMPLE_DOCUMENT.name, size: SAMPLE_DOCUMENT.text.length }]);
    setProcessingStatus({
      step: 'parsing',
      progress: 50,
      text: 'Loading sample RAG documentation guide...'
    });
    handleFileExtraction(SAMPLE_DOCUMENT.name, SAMPLE_DOCUMENT.text);
  };

  // Delete current file and clear workspace states
  const handleDeleteFile = () => {
    setUploadedFiles([]);
    setChunks([]);
    chunksRef.current = [];
    setTempChunks([]);
    tempChunksRef.current = [];
    setRetrievedChunks([]);
    setSelectedChunkId(null);
    setMessages([]);
    setProcessingStatus({
      step: 'idle',
      progress: 0,
      text: 'Awaiting document upload...'
    });
  };

  // Combine embeddings with chunk objects when worker returns results
  const handleDocumentEmbeddings = (embeddings) => {
    // Read from ref to avoid hook closures
    const finalChunks = tempChunksRef.current.map((chunk, idx) => ({
      ...chunk,
      embedding: embeddings[idx]
    }));
    
    setChunks(finalChunks);
    chunksRef.current = finalChunks; // Sync ref immediately
    
    setProcessingStatus({
      step: 'ready',
      progress: 100,
      text: `Successfully indexed ${finalChunks.length} chunks.`,
      chunksCount: finalChunks.length
    });
  };

  // Send query text to embedding worker
  const handleSendMessage = (text) => {
    if (!text.trim() || chunksRef.current.length === 0) return;

    setIsLoading(true);
    currentQueryRef.current = text;

    // Push user message to UI immediately
    setMessages(prev => [...prev, {
      id: Date.now(),
      role: 'user',
      text
    }]);

    // Request vector embedding for the search query in Web Worker
    workerRef.current.postMessage({
      type: 'embed',
      data: {
        texts: [text],
        isQuery: true
      }
    });
  };

  // Process RAG search and LLM completion when query embedding is ready
  const handleQueryEmbedding = async (queryEmbedding) => {
    const userQuery = currentQueryRef.current;
    
    // Read current chunks from stable ref
    const currentChunks = chunksRef.current;

    // 1. Vector Search: Retrieve top 4 matching chunks
    const matches = searchVectorDb(queryEmbedding, currentChunks, 4);
    setRetrievedChunks(matches);
    
    // Select the best match to highlight in document viewer
    if (matches.length > 0) {
      setSelectedChunkId(matches[0].id);
    }

    // Read api key from ref to avoid closures
    const currentApiKey = apiKeyRef.current;

    // 2. Generation Mode: Check if API key is loaded
    if (!currentApiKey) {
      // Demo Mode: Wait briefly to simulate API network call, then return mock response
      setTimeout(() => {
        const mockResponse = getMockLlmResponse(userQuery, matches);
        setMessages(prev => [...prev, {
          id: Date.now() + 1,
          role: 'assistant',
          text: mockResponse
        }]);
        setIsLoading(false);
      }, 1000);
      return;
    }

    // Live Mode: Perform API query to Google Gemini model
    try {
      // Build structured grounding prompt containing retrieved document fragments
      const contextPrompt = `You are a helpful AI research assistant. Answer the user's question based strictly on the provided document excerpts.
      
Excerpts:
${matches.map(c => `[Chunk #${c.id}]: "${c.text}"`).join('\n\n')}

User Question: "${userQuery}"

Instructions:
1. Base your answer solely on the provided excerpts. If the information is not in the excerpts, state clearly that the document doesn't contain it. Do not use outside knowledge.
2. Cite the source chunks using [Chunk #ID] inline as [ID] (e.g., "[0]" if referencing Chunk #0). Every factual claim you make must carry at least one citation.
3. Keep your response structured, concise, and highly professional.`;

      // Call Gemini 1.5 Flash endpoint
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${currentApiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [{
              parts: [{
                text: contextPrompt
              }]
            }]
          })
        }
      );

      const result = await response.json();
      
      if (result.error) {
        throw new Error(result.error.message || 'API Call failed');
      }

      const textReply = result.candidates?.[0]?.content?.parts?.[0]?.text || 
                        "Error: Could not retrieve a valid response from the model.";

      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        text: textReply
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        text: `RAG Generation Error: ${err.message}. Please check your API key validity and network connection.`
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const hasDocumentIndexed = chunks.length > 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', overflow: 'hidden' }}>
      {/* Top Banner Navigation */}
      <header className="app-header">
        <div className="logo-container">
          <div className="logo-icon">D</div>
          <span className="logo-text">DocuMind AI</span>
          <span className="logo-badge">Local RAG</span>
        </div>
        
        <div className="header-actions">
          <div className="api-status-badge">
            <span className={`status-dot ${apiKey ? 'active' : ''}`} />
            <span>API: {apiKey ? 'Gemini Live' : 'Demo Mode'}</span>
          </div>
          <div className="api-status-badge">
            <span className={`status-dot ${processingStatus.step === 'loading-model' ? '' : 'active'}`} />
            <span>Embedding: {processingStatus.step === 'loading-model' ? 'Loading WASM...' : 'Ready'}</span>
          </div>
        </div>
      </header>

      {/* Main Grid Workspace */}
      <main className="dashboard-grid">
        {/* Left configurations column */}
        <ControlPanel
          apiKey={apiKey}
          onApiKeyChange={handleApiKeyChange}
          onFileUpload={handleFileUpload}
          uploadedFiles={uploadedFiles}
          onDeleteFile={handleDeleteFile}
          chunkSize={chunkSize}
          onChunkSizeChange={setChunkSize}
          chunkOverlap={chunkOverlap}
          onChunkOverlapChange={setChunkOverlap}
          processingStatus={processingStatus}
          onTriggerDemo={handleTriggerDemo}
        />

        {/* Center Panel (Chat Assistant / Vector Explorer) */}
        <div className="panel" style={{ borderRight: '1px solid var(--border-color)' }}>
          <div className="tabs-header">
            <button 
              className={`tab-btn ${activeTab === 'chat' ? 'active' : ''}`} 
              onClick={() => setActiveTab('chat')}
            >
              <MessageSquare size={14} />
              <span>Chat Assistant</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'vis' ? 'active' : ''}`} 
              onClick={() => setActiveTab('vis')}
              disabled={!hasDocumentIndexed}
              style={{ cursor: hasDocumentIndexed ? 'pointer' : 'not-allowed', opacity: hasDocumentIndexed ? 1 : 0.5 }}
            >
              <Network size={14} />
              <span>Vector Space Explorer</span>
            </button>
          </div>

          <div style={{ flex: 1, overflow: 'hidden' }}>
            {activeTab === 'chat' ? (
              <ChatAssistant
                messages={messages}
                onSendMessage={handleSendMessage}
                isLoading={isLoading}
                onSelectChunk={setSelectedChunkId}
                hasDocumentIndexed={hasDocumentIndexed}
              />
            ) : (
              <VectorVisualizer
                chunks={chunks}
                retrievedChunks={retrievedChunks}
                selectedChunkId={selectedChunkId}
                onSelectChunk={setSelectedChunkId}
              />
            )}
          </div>
        </div>

        {/* Right Panel: Document Viewer */}
        <DocumentReader
          chunks={chunks}
          retrievedChunks={retrievedChunks}
          selectedChunkId={selectedChunkId}
          onSelectChunk={setSelectedChunkId}
        />
      </main>
    </div>
  );
}
