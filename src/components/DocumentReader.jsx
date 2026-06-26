import React, { useEffect, useRef } from 'react';
import { BookOpen, FileText } from 'lucide-react';

export default function DocumentReader({ 
  chunks, 
  retrievedChunks, 
  selectedChunkId, 
  onSelectChunk 
}) {
  const containerRef = useRef(null);
  
  // Auto-scroll selected chunk into view
  useEffect(() => {
    if (selectedChunkId === null || !containerRef.current) return;
    
    const targetElement = document.getElementById(`chunk-card-${selectedChunkId}`);
    if (targetElement) {
      targetElement.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [selectedChunkId]);

  return (
    <div className="panel right">
      <div className="panel-header">
        <div className="panel-title">
          <BookOpen size={16} />
          <span>Document Reader</span>
        </div>
        {chunks.length > 0 && (
          <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'var(--mono)' }}>
            {chunks.length} Chunks
          </span>
        )}
      </div>
      
      <div className="reader-container">
        {chunks.length === 0 ? (
          <div className="no-data-msg">
            <FileText className="no-data-icon" />
            <p style={{ fontSize: '0.85rem', fontWeight: '500' }}>No document indexed yet</p>
            <p style={{ fontSize: '0.75rem' }}>Upload a PDF, TXT, or MD file in the control panel to see document chunks.</p>
          </div>
        ) : (
          <div className="chunk-card-list" ref={containerRef}>
            {chunks.map((chunk) => {
              const selected = selectedChunkId === chunk.id;
              
              // Check if this chunk is in the retrieved chunks list
              const retrievedMatch = retrievedChunks && retrievedChunks.find(rc => rc.id === chunk.id);
              const isRetrieved = !!retrievedMatch;
              const similarityScore = retrievedMatch ? retrievedMatch.similarity : null;

              return (
                <div
                  key={chunk.id}
                  id={`chunk-card-${chunk.id}`}
                  className={`chunk-card ${selected ? 'selected' : ''} ${isRetrieved ? 'retrieved' : ''} ${selected ? 'expanded' : ''}`}
                  onClick={() => onSelectChunk(chunk.id)}
                >
                  <div className="chunk-card-header">
                    <span className="chunk-badge idx">Chunk #{chunk.id}</span>
                    {isRetrieved && similarityScore !== null && (
                      <span className="chunk-badge sim">
                        Match: {(similarityScore * 100).toFixed(1)}%
                      </span>
                    )}
                  </div>
                  
                  <div className="chunk-card-text">
                    {chunk.text}
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.65rem', color: 'var(--color-text-muted)', fontFamily: 'var(--mono)', marginTop: '0.25rem' }}>
                    <span>{chunk.wordCount} words</span>
                    {selected && <span style={{ color: 'var(--accent-cyan)' }}>Active Chunk</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
