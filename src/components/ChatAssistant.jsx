import React, { useState, useRef, useEffect } from 'react';
import { Send, Cpu, User, MessageSquare } from 'lucide-react';

export default function ChatAssistant({
  messages,
  onSendMessage,
  isLoading,
  onSelectChunk,
  hasDocumentIndexed
}) {
  const [input, setInput] = useState('');
  const chatEndRef = useRef(null);

  // Auto-scroll chat to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    
    onSendMessage(input.trim());
    setInput('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      handleSubmit(e);
    }
  };

  // Helper to parse citations "[0]" into clickable spans
  const renderResponseText = (text) => {
    if (!text) return null;
    
    // Matches bracket citations: [0], [1], [10] etc.
    const citationRegex = /\[(\d+)\]/g;
    const elements = [];
    let lastIdx = 0;
    let match;

    while ((match = citationRegex.exec(text)) !== null) {
      const matchStart = match.index;
      const chunkId = parseInt(match[1]);

      // Add normal text before citation
      if (matchStart > lastIdx) {
        elements.push(text.substring(lastIdx, matchStart));
      }

      // Add interactive citation element
      elements.push(
        <span
          key={`citation-${matchStart}-${chunkId}`}
          className="citation"
          onClick={() => onSelectChunk(chunkId)}
          title={`Click to scroll to Chunk #${chunkId}`}
        >
          {chunkId + 1}
        </span>
      );

      lastIdx = citationRegex.lastIndex;
    }

    if (lastIdx < text.length) {
      elements.push(text.substring(lastIdx));
    }

    // Split paragraphs and render nicely
    return elements.map((element, elIdx) => {
      if (typeof element === 'string') {
        return element.split('\n').map((line, lineIdx) => (
          <span key={`txt-${elIdx}-${lineIdx}`}>
            {line}
            {lineIdx < element.split('\n').length - 1 && <br />}
          </span>
        ));
      }
      return element;
    });
  };

  // Quick start suggestions
  const suggestions = [
    "What are the main topics discussed in this document?",
    "Summarize the key takeaways into bullet points.",
    "Detail any methodology or definitions outlined here.",
    "Verify the findings and explain their implications."
  ];

  return (
    <div className="chat-container">
      {/* Messages Window */}
      <div className="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-welcome">
            <div className="welcome-logo">DocuMind AI</div>
            <p style={{ fontSize: '0.95rem', fontWeight: '500', color: 'var(--color-text-primary)' }}>
              Your RAG-Powered Research Assistant
            </p>
            <p style={{ fontSize: '0.8rem', maxWidth: '460px' }}>
              Upload any document on the left. We'll chunk it, embed it locally using WASM MiniLM, and index it. You can chat with it and click references to verify facts instantly.
            </p>

            <div className="welcome-cards">
              {suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  className="welcome-card"
                  onClick={() => setInput(suggestion)}
                  disabled={!hasDocumentIndexed}
                  style={{ 
                    textAlign: 'left',
                    cursor: hasDocumentIndexed ? 'pointer' : 'not-allowed',
                    opacity: hasDocumentIndexed ? 1 : 0.5 
                  }}
                >
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.25rem', fontWeight: '600' }}>
                    <MessageSquare size={12} style={{ color: 'var(--accent-cyan)' }} />
                    <span>Prompt Option #{idx + 1}</span>
                  </div>
                  <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.75rem' }}>
                    "{suggestion}"
                  </span>
                </button>
              ))}
            </div>
            
            {!hasDocumentIndexed && (
              <p style={{ fontSize: '0.7rem', color: 'var(--accent-cyan)', marginTop: '1.5rem', animation: 'pulse-glow 2s infinite' }}>
                * Please upload or load a sample document to start chatting!
              </p>
            )}
          </div>
        ) : (
          messages.map((message) => (
            <div key={message.id} className={`message ${message.role}`}>
              <div className="message-avatar">
                {message.role === 'user' ? <User size={14} /> : <Cpu size={14} />}
              </div>
              <div className="message-content">
                {message.role === 'user' ? (
                  <p>{message.text}</p>
                ) : (
                  <div>{renderResponseText(message.text)}</div>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="message assistant">
            <div className="message-avatar">
              <Cpu size={14} />
            </div>
            <div className="message-content" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                DocuMind is reading retrieved context and thinking...
              </span>
              <span style={{ 
                width: '6px', 
                height: '6px', 
                background: 'var(--accent-cyan)', 
                borderRadius: '50%',
                animation: 'pulse-glow 1s infinite'
              }} />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input Bar */}
      <div className="chat-input-container">
        <form onSubmit={handleSubmit} className="chat-input-form">
          <textarea
            className="chat-text-area"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              !hasDocumentIndexed 
                ? "Upload a document to enable chat..." 
                : "Ask a question about the document... (Shift+Enter for new line)"
            }
            disabled={!hasDocumentIndexed || isLoading}
          />
          <button
            type="submit"
            className="chat-send-btn"
            disabled={!input.trim() || !hasDocumentIndexed || isLoading}
          >
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
