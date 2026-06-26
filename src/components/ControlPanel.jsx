import React, { useState } from 'react';
import { Key, UploadCloud, FileText, Trash2, Settings, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';

export default function ControlPanel({
  apiKey,
  onApiKeyChange,
  onFileUpload,
  uploadedFiles,
  onDeleteFile,
  chunkSize,
  onChunkSizeChange,
  chunkOverlap,
  onChunkOverlapChange,
  processingStatus, // { step: 'idle'|'parsing'|'loading-model'|'embedding'|'ready', progress: 0, text: '' }
  onTriggerDemo
}) {
  const [showKey, setShowKey] = useState(false);

  const handleDragOver = (e) => {
    e.preventDefault();
    e.currentTarget.classList.add('drag-active');
  };

  const handleDragLeave = (e) => {
    e.currentTarget.classList.remove('drag-active');
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-active');
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(e.target.files[0]);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <Settings size={16} />
          <span>Control Panel</span>
        </div>
      </div>
      
      <div className="panel-content">
        {/* API Configurations */}
        <div className="form-group">
          <label className="form-label">Gemini API Key</label>
          <div className="input-wrapper">
            <Key size={14} className="input-icon" />
            <input
              type={showKey ? 'text' : 'password'}
              className="text-input"
              placeholder="AIzaSy..."
              value={apiKey}
              onChange={(e) => onApiKeyChange(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              style={{
                position: 'absolute',
                right: '0.75rem',
                background: 'none',
                border: 'none',
                color: 'var(--color-text-secondary)',
                fontSize: '0.7rem',
                cursor: 'pointer'
              }}
            >
              {showKey ? 'Hide' : 'Show'}
            </button>
          </div>
          <span style={{ fontSize: '0.65rem', color: 'var(--color-text-muted)', lineHeight: '1.3' }}>
            Get a free key from{' '}
            <a 
              href="https://aistudio.google.com/" 
              target="_blank" 
              rel="noopener noreferrer" 
              style={{ color: 'var(--accent-cyan)', textDecoration: 'underline' }}
            >
              Google AI Studio
            </a>. Keys are stored locally in your browser.
          </span>
        </div>

        {/* Demo Mode Fallback Alert */}
        {!apiKey && (
          <div className="mock-alert">
            <div className="mock-alert-title">
              <AlertTriangle size={12} />
              <span>Demo Mode Active</span>
            </div>
            <span>No API key provided. Querying will return mock answers using pre-loaded documents. Click below to load the sample environment instantly.</span>
            <button 
              className="btn-secondary" 
              onClick={onTriggerDemo}
              style={{ marginTop: '0.5rem', padding: '0.35rem 0.5rem', fontSize: '0.75rem', width: '100%' }}
            >
              Load Sample Document
            </button>
          </div>
        )}

        {/* Chunker Settings */}
        <div className="form-group" style={{ padding: '0.75rem', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '10px' }}>
          <div className="form-label" style={{ marginBottom: '0.5rem', color: 'var(--color-text-primary)', display: 'flex', justifyContent: 'space-between' }}>
            <span>Chunking Strategy</span>
          </div>
          
          <div className="form-group" style={{ marginBottom: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
              <span>Chunk Size</span>
              <span style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--mono)' }}>{chunkSize} words</span>
            </div>
            <input
              type="range"
              min="50"
              max="400"
              step="10"
              value={chunkSize}
              onChange={(e) => onChunkSizeChange(parseInt(e.target.value))}
              className="slider-input"
              disabled={processingStatus.step !== 'idle' && processingStatus.step !== 'ready'}
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
              <span>Overlap Size</span>
              <span style={{ color: 'var(--accent-blue)', fontFamily: 'var(--mono)' }}>{chunkOverlap} words</span>
            </div>
            <input
              type="range"
              min="0"
              max="150"
              step="5"
              value={chunkOverlap}
              onChange={(e) => onChunkOverlapChange(parseInt(e.target.value))}
              className="slider-input"
              disabled={processingStatus.step !== 'idle' && processingStatus.step !== 'ready'}
            />
          </div>
        </div>

        {/* Drag and Drop Upload */}
        <div className="form-group">
          <label className="form-label">Upload Documents</label>
          <div 
            className="uploader-box"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => document.getElementById('file-selector').click()}
          >
            <UploadCloud className="uploader-icon" />
            <div className="uploader-title">Drag & drop your file here</div>
            <div className="uploader-subtitle">Supports PDF, TXT, MD (Max 5MB)</div>
            <input
              id="file-selector"
              type="file"
              accept=".pdf,.txt,.md"
              style={{ display: 'none' }}
              onChange={handleFileChange}
              disabled={processingStatus.step !== 'idle' && processingStatus.step !== 'ready'}
            />
          </div>
        </div>

        {/* Uploaded Files Section */}
        {uploadedFiles.length > 0 && (
          <div className="form-group">
            <label className="form-label">Uploaded Files ({uploadedFiles.length})</label>
            <div className="document-list">
              {uploadedFiles.map((file, idx) => (
                <div className="document-item" key={idx}>
                  <div className="doc-info">
                    <FileText size={14} className="doc-icon" />
                    <span className="doc-name" title={file.name}>{file.name}</span>
                  </div>
                  <button 
                    className="doc-delete" 
                    onClick={() => onDeleteFile(file.name)}
                    disabled={processingStatus.step !== 'idle' && processingStatus.step !== 'ready'}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Vectorization Engine Pipeline Monitor */}
        {processingStatus.step !== 'idle' && (
          <div className="pipeline-status">
            <div className="form-label" style={{ fontSize: '0.7rem', color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <span>Local RAG Pipeline Monitor</span>
            </div>
            
            {/* Step 1: Parsing */}
            <div className="pipeline-step">
              <span className={`step-indicator ${
                processingStatus.step === 'parsing' ? 'active' : 
                ['loading-model', 'embedding', 'ready'].includes(processingStatus.step) ? 'complete' : ''
              }`} />
              <span>Parsing Document Text</span>
            </div>

            {/* Step 2: Downloading Embed Model */}
            <div className="pipeline-step">
              <span className={`step-indicator ${
                processingStatus.step === 'loading-model' ? 'active' : 
                ['embedding', 'ready'].includes(processingStatus.step) ? 'complete' : ''
              }`} />
              <span style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                <span>Downloading WASM embedding model</span>
              </span>
            </div>

            {/* Step 3: Embeddings generation */}
            <div className="pipeline-step">
              <span className={`step-indicator ${
                processingStatus.step === 'embedding' ? 'active' : 
                processingStatus.step === 'ready' ? 'complete' : ''
              }`} />
              <span>Generating Vector Embeddings</span>
            </div>

            {/* Text description/progress logs */}
            <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', fontFamily: 'var(--mono)', marginTop: '0.25rem' }}>
              {processingStatus.text}
            </div>

            {/* Progress bar */}
            <div className="pipeline-progress-bar">
              <div 
                className="pipeline-progress-fill" 
                style={{ width: `${processingStatus.progress}%` }} 
              />
            </div>
          </div>
        )}

        {/* Success confirmation */}
        {processingStatus.step === 'ready' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-green)', fontSize: '0.8rem', padding: '0.5rem 0', fontWeight: '500' }}>
            <CheckCircle2 size={16} />
            <span>Vector index ready! ({processingStatus.chunksCount} chunks indexed)</span>
          </div>
        )}
      </div>
    </div>
  );
}
