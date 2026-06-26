import React, { useRef, useEffect, useState } from 'react';
import { ZoomIn, ZoomOut, RefreshCw, Maximize2 } from 'lucide-react';
import { cosineSimilarity } from '../utils/vectorDb';

export default function VectorVisualizer({ chunks, retrievedChunks, selectedChunkId, onSelectChunk }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  
  // Physics simulation state
  const [nodes, setNodes] = useState([]);
  const [queryNode, setQueryNode] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  
  // Viewport transforms (pan & zoom)
  const [transform, setTransform] = useState({ x: 0, y: 0, zoom: 1 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  
  // Size tracking
  const [dimensions, setDimensions] = useState({ width: 600, height: 400 });

  // Update canvas sizing
  useEffect(() => {
    if (!containerRef.current) return;
    
    const updateSize = () => {
      setDimensions({
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight
      });
    };
    
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(containerRef.current);
    
    return () => observer.disconnect();
  }, []);

  // Initialize/Update nodes when chunks change
  useEffect(() => {
    if (chunks.length === 0) {
      setNodes([]);
      setQueryNode(null);
      return;
    }

    // Precalculate cosine similarities between all chunks to drive the clustering forces
    const similarityMatrix = {};
    chunks.forEach(c1 => {
      similarityMatrix[c1.id] = {};
      chunks.forEach(c2 => {
        if (c1.id === c2.id) {
          similarityMatrix[c1.id][c2.id] = 1.0;
        } else {
          similarityMatrix[c1.id][c2.id] = cosineSimilarity(c1.embedding, c2.embedding);
        }
      });
    });

    // Initialize node positions randomly around the center
    const width = dimensions.width;
    const height = dimensions.height;
    
    const initialNodes = chunks.map(chunk => {
      // Find if this node already exists to preserve position
      const existing = nodes.find(n => n.id === chunk.id);
      
      return {
        id: chunk.id,
        text: chunk.text,
        wordCount: chunk.wordCount,
        x: existing ? existing.x : width / 2 + (Math.random() - 0.5) * 200,
        y: existing ? existing.y : height / 2 + (Math.random() - 0.5) * 200,
        vx: 0,
        vy: 0,
        radius: 8 + Math.min(chunk.wordCount / 30, 8), // Node size relative to chunk length
        similarities: similarityMatrix[chunk.id] || {}
      };
    });

    setNodes(initialNodes);
    
    // Set query node if retrieved chunks exist
    if (retrievedChunks && retrievedChunks.length > 0) {
      setQueryNode({
        x: width / 2,
        y: height / 2 - 100,
        vx: 0,
        vy: 0,
        radius: 12,
        text: "User Query"
      });
    } else {
      setQueryNode(null);
    }
  }, [chunks, dimensions.width, dimensions.height]);

  // Handle active query node updates
  useEffect(() => {
    if (retrievedChunks && retrievedChunks.length > 0 && nodes.length > 0) {
      // Pull query node to active view
      setQueryNode(prev => {
        if (!prev) {
          return {
            x: dimensions.width / 2,
            y: dimensions.height / 2,
            vx: 0,
            vy: 0,
            radius: 12,
            text: "User Query"
          };
        }
        return prev;
      });
    } else {
      setQueryNode(null);
    }
  }, [retrievedChunks]);

  // Main physics simulation loop
  useEffect(() => {
    if (nodes.length === 0) return;

    let animationId;
    const friction = 0.82;
    const centerGravity = 0.015;
    const repulsionStrength = 220;
    const attractionStrength = 0.08;
    const queryAttractionStrength = 0.06;

    const tick = () => {
      const width = dimensions.width;
      const height = dimensions.height;
      const centerX = width / 2;
      const centerY = height / 2;

      // 1. Gravity pulling nodes toward the canvas center
      nodes.forEach(node => {
        const dx = centerX - node.x;
        const dy = centerY - node.y;
        node.vx += dx * centerGravity;
        node.vy += dy * centerGravity;
      });

      if (queryNode) {
        const dx = centerX - queryNode.x;
        const dy = centerY - queryNode.y;
        queryNode.vx += dx * 0.02;
        queryNode.vy += dy * 0.02;
      }

      // 2. Repulsion & Cosine Similarity Attraction between node pairs
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const nodeA = nodes[i];
          const nodeB = nodes[j];

          const dx = nodeB.x - nodeA.x;
          const dy = nodeB.y - nodeA.y;
          const distSq = dx * dx + dy * dy + 0.1;
          const dist = Math.sqrt(distSq);

          // Force spacing
          const minDist = nodeA.radius + nodeB.radius + 35;
          if (dist < minDist) {
            const force = (minDist - dist) * 0.12;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;

            nodeA.vx -= fx;
            nodeA.vy -= fy;
            nodeB.vx += fx;
            nodeB.vy += fy;
          } else {
            // General repulsion so they spread out
            const force = repulsionStrength / distSq;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;

            nodeA.vx -= fx;
            nodeA.vy -= fy;
            nodeB.vx += fx;
            nodeB.vy += fy;
          }

          // Attraction based on embedding similarity
          const sim = nodeA.similarities[nodeB.id] || 0;
          if (sim > 0.35) {
            // Stronger similarity pulls nodes closer
            const strength = (sim - 0.35) * attractionStrength;
            const fx = dx * strength;
            const fy = dy * strength;

            nodeA.vx += fx;
            nodeA.vy += fy;
            nodeB.vx -= fx;
            nodeB.vy -= fy;
          }
        }
      }

      // 3. Query node forces (attracts top retrieved chunks)
      if (queryNode && retrievedChunks) {
        retrievedChunks.forEach(retrieved => {
          const node = nodes.find(n => n.id === retrieved.id);
          if (node) {
            const dx = node.x - queryNode.x;
            const dy = node.y - queryNode.y;
            const dist = Math.sqrt(dx * dx + dy * dy) || 1;
            
            // Query attracts retrieved nodes strongly based on their matching score
            const force = dist * queryAttractionStrength * (retrieved.similarity || 0.5);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;

            queryNode.vx += fx;
            queryNode.vy += fy;
            node.vx -= fx;
            node.vy -= fy;
          }
        });
      }

      // 4. Update coordinates & apply damping/friction
      nodes.forEach(node => {
        node.x += node.vx;
        node.y += node.vy;
        node.vx *= friction;
        node.vy *= friction;

        // Keep inside boundary box
        const pad = node.radius + 15;
        node.x = Math.max(pad, Math.min(width - pad, node.x));
        node.y = Math.max(pad, Math.min(height - pad, node.y));
      });

      if (queryNode) {
        queryNode.x += queryNode.vx;
        queryNode.y += queryNode.vy;
        queryNode.vx *= friction;
        queryNode.vy *= friction;
        
        const pad = queryNode.radius + 15;
        queryNode.x = Math.max(pad, Math.min(width - pad, queryNode.x));
        queryNode.y = Math.max(pad, Math.min(height - pad, queryNode.y));
      }

      // Render updated frame
      render();
      
      animationId = requestAnimationFrame(tick);
    };

    // Main draw function
    const render = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clear screen
      ctx.clearRect(0, 0, dimensions.width, dimensions.height);

      ctx.save();
      // Apply panning and zoom transforms
      ctx.translate(transform.x, transform.y);
      ctx.scale(transform.zoom, transform.zoom);

      // Draw background coordinate grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
      ctx.lineWidth = 1;
      const gridSize = 40;
      const mapWidth = dimensions.width * 2;
      const mapHeight = dimensions.height * 2;
      
      for (let x = -mapWidth; x < mapWidth; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, -mapHeight);
        ctx.lineTo(x, mapHeight);
        ctx.stroke();
      }
      for (let y = -mapHeight; y < mapHeight; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(-mapWidth, y);
        ctx.lineTo(mapWidth, y);
        ctx.stroke();
      }

      // Draw connections for strong similarity matches (clustering edges)
      ctx.strokeStyle = 'rgba(79, 172, 254, 0.05)';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const sim = nodes[i].similarities[nodes[j].id] || 0;
          if (sim > 0.5) {
            ctx.strokeStyle = `rgba(0, 242, 254, ${Math.min((sim - 0.5) * 0.4, 0.15)})`;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
      }

      // Draw connections from Query Node to retrieved results
      if (queryNode && retrievedChunks) {
        retrievedChunks.forEach(retrieved => {
          const node = nodes.find(n => n.id === retrieved.id);
          if (node) {
            // Draw connection line
            ctx.beginPath();
            ctx.moveTo(queryNode.x, queryNode.y);
            ctx.lineTo(node.x, node.y);
            
            // Create nice dashed search-beam effect
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.3)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.setLineDash([]); // Reset
          }
        });
      }

      // Draw nodes
      nodes.forEach(node => {
        const isRetrieved = retrievedChunks && retrievedChunks.some(r => r.id === node.id);
        const isSelected = selectedChunkId === node.id;
        const isHovered = hoveredNode && hoveredNode.id === node.id;

        ctx.beginPath();
        ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);

        // Core colors & glows
        if (isSelected) {
          ctx.fillStyle = '#00f2fe';
          ctx.strokeStyle = 'rgba(0, 242, 254, 0.4)';
          ctx.lineWidth = 6;
          ctx.stroke();
        } else if (isRetrieved) {
          ctx.fillStyle = '#10b981';
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
          ctx.lineWidth = 4 + Math.sin(Date.now() / 150) * 2; // Pulsing ring
          ctx.stroke();
        } else if (isHovered) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.lineWidth = 4;
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(79, 172, 254, 0.6)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.fill();

        // Draw index text inside nodes
        ctx.fillStyle = isSelected || isRetrieved || isHovered ? '#000000' : '#ffffff';
        ctx.font = `bold ${Math.max(node.radius - 2, 7)}px var(--sans)`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.id, node.x, node.y);
      });

      // Draw Query Node (if active)
      if (queryNode) {
        ctx.beginPath();
        ctx.arc(queryNode.x, queryNode.y, queryNode.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#9d4edd';
        ctx.strokeStyle = 'rgba(157, 78, 221, 0.5)';
        ctx.lineWidth = 8 + Math.sin(Date.now() / 200) * 3;
        ctx.stroke();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px var(--sans)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Q', queryNode.x, queryNode.y);
      }

      ctx.restore();
    };

    // Run tick loop
    animationId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animationId);
  }, [nodes, queryNode, retrievedChunks, selectedChunkId, hoveredNode, transform, dimensions]);

  // Translate mouse coordinate to canvas coordinate taking zoom and panning into account
  const getCanvasCoords = (clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Relative to canvas element
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    
    // Reverse transform math
    return {
      x: (x - transform.x) / transform.zoom,
      y: (y - transform.y) / transform.zoom
    };
  };

  // Find node under cursor
  const getNodeAtCoords = (x, y) => {
    // Check nodes
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const dist = Math.sqrt((node.x - x) ** 2 + (node.y - y) ** 2);
      if (dist < node.radius + 10) return { type: 'chunk', data: node };
    }
    
    // Check query node
    if (queryNode) {
      const dist = Math.sqrt((queryNode.x - x) ** 2 + (queryNode.y - y) ** 2);
      if (dist < queryNode.radius + 10) return { type: 'query', data: queryNode };
    }
    
    return null;
  };

  // Interaction handlers
  const handleMouseDown = (e) => {
    if (e.button === 0) { // Left click
      const coords = getCanvasCoords(e.clientX, e.clientY);
      const hit = getNodeAtCoords(coords.x, coords.y);
      
      if (hit && hit.type === 'chunk') {
        onSelectChunk(hit.data.id);
      } else {
        setIsDragging(true);
        setDragStart({ x: e.clientX - transform.x, y: e.clientY - transform.y });
      }
    }
  };

  const handleMouseMove = (e) => {
    const coords = getCanvasCoords(e.clientX, e.clientY);
    const hit = getNodeAtCoords(coords.x, coords.y);
    
    if (hit && hit.type === 'chunk') {
      setHoveredNode(hit.data);
    } else {
      setHoveredNode(null);
    }

    if (isDragging) {
      setTransform(prev => ({
        ...prev,
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      }));
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const zoomIntensity = 0.08;
    const mouseCoords = getCanvasCoords(e.clientX, e.clientY);
    
    // Calculate new zoom factor
    const zoomFactor = e.deltaY < 0 ? (1 + zoomIntensity) : (1 - zoomIntensity);
    const nextZoom = Math.max(0.4, Math.min(4.0, transform.zoom * zoomFactor));

    // Zoom centered on cursor
    setTransform(prev => ({
      zoom: nextZoom,
      x: e.clientX - canvasRef.current.getBoundingClientRect().left - mouseCoords.x * nextZoom,
      y: e.clientY - canvasRef.current.getBoundingClientRect().top - mouseCoords.y * nextZoom
    }));
  };

  // Toolbar actions
  const zoom = (factor) => {
    setTransform(prev => {
      const nextZoom = Math.max(0.4, Math.min(4.0, prev.zoom * factor));
      // Zoom toward center
      const centerX = dimensions.width / 2;
      const centerY = dimensions.height / 2;
      return {
        zoom: nextZoom,
        x: centerX - (centerX - prev.x) * (nextZoom / prev.zoom),
        y: centerY - (centerY - prev.y) * (nextZoom / prev.zoom)
      };
    });
  };

  const resetView = () => {
    setTransform({ x: 0, y: 0, zoom: 1 });
    // Randomize velocities to trigger new physics settle
    setNodes(prev => prev.map(n => ({
      ...n,
      vx: (Math.random() - 0.5) * 15,
      vy: (Math.random() - 0.5) * 15
    })));
  };

  return (
    <div className="visualizer-container" ref={containerRef}>
      <div className="visualizer-canvas-wrapper">
        <canvas
          ref={canvasRef}
          width={dimensions.width}
          height={dimensions.height}
          className="visualizer-canvas"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        />
        
        {/* Controls Toolbar overlay */}
        <div className="visualizer-controls">
          <button className="vis-btn" onClick={() => zoom(1.2)} title="Zoom In">
            <ZoomIn size={14} />
          </button>
          <button className="vis-btn" onClick={() => zoom(0.85)} title="Zoom Out">
            <ZoomOut size={14} />
          </button>
          <button className="vis-btn" onClick={resetView} title="Recenter & Re-simulate">
            <RefreshCw size={14} />
          </button>
        </div>

        {/* Hover info panel */}
        {hoveredNode && (
          <div className="visualizer-overlay-info">
            <div className="visualizer-overlay-title">Chunk #{hoveredNode.id}</div>
            <div className="visualizer-overlay-desc">
              "{hoveredNode.text.slice(0, 140)}..."
              <div style={{ marginTop: '0.25rem', fontSize: '0.65rem', color: 'var(--color-text-muted)', fontFamily: 'var(--mono)' }}>
                Length: {hoveredNode.wordCount} words
              </div>
            </div>
          </div>
        )}

        {/* Legend Overlay */}
        <div className="visualizer-overlay-info" style={{ top: '1rem', left: '1rem', bottom: 'auto', pointerEvents: 'none' }}>
          <div className="visualizer-overlay-title" style={{ fontSize: '0.65rem' }}>Vector Space Legend</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', marginTop: '0.25rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(79, 172, 254, 0.8)' }} />
              <span>Standard Chunk</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10b981', boxShadow: '0 0 8px #10b981' }} />
              <span>Retrieved context chunk (Top Match)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#00f2fe', boxShadow: '0 0 8px #00f2fe' }} />
              <span>Selected (Viewing in Document Reader)</span>
            </div>
            {queryNode && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.7rem' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#9d4edd', boxShadow: '0 0 8px #9d4edd' }} />
                <span>Active User Query Node</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
