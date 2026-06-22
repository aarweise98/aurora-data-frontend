import { useState, useRef, useCallback } from 'react'

const INITIAL_NODES = [
  { id: 1, label: 'PostgreSQL', sublabel: 'OnPrem Source', x: 40, y: 80, type: 'source', portLabel: 'JDBC Driver' },
  { id: 2, label: 'MySQL DB', sublabel: 'OnPrem Source', x: 40, y: 220, type: 'source', portLabel: 'JDBC Driver' },
  { id: 3, label: 'Spark ETL', sublabel: 'Transformation', x: 280, y: 80, type: 'transform', portLabel: 'PySpark' },
  { id: 4, label: 'ML Model', sublabel: 'Data Science', x: 280, y: 220, type: 'transform', portLabel: 'MLflow' },
  { id: 5, label: 'Delta Lake', sublabel: 'Silver Layer', x: 520, y: 150, type: 'storage', portLabel: 'Delta' },
  { id: 6, label: 'PowerBI', sublabel: 'Reporting', x: 760, y: 150, type: 'sink', portLabel: 'DirectQuery' },
]

const INITIAL_CONNECTIONS = [
  { id: 1, fromId: 1, toId: 3 },
  { id: 2, fromId: 2, toId: 3 },
  { id: 3, fromId: 2, toId: 4 },
  { id: 4, fromId: 3, toId: 5 },
  { id: 5, fromId: 5, toId: 6 },
]

const NODE_W = 160
const NODE_H = 70

function getNodeCenter(node) {
  return { x: node.x + NODE_W / 2, y: node.y + NODE_H / 2 }
}

function getOutPort(node) {
  return { x: node.x + NODE_W, y: node.y + NODE_H / 2 }
}

function getInPort(node) {
  return { x: node.x, y: node.y + NODE_H / 2 }
}

function makeBezier(from, to) {
  const dx = (to.x - from.x) * 0.5
  return `M ${from.x},${from.y} C ${from.x + dx},${from.y} ${to.x - dx},${to.y} ${to.x},${to.y}`
}

const TYPE_COLORS = {
  source: { bg: 'rgba(0, 200, 255, 0.08)', border: 'rgba(0, 200, 255, 0.35)', dot: '#00c8ff' },
  transform: { bg: 'rgba(100, 0, 255, 0.08)', border: 'rgba(100, 0, 255, 0.35)', dot: '#6400ff' },
  storage: { bg: 'rgba(16, 185, 129, 0.08)', border: 'rgba(16, 185, 129, 0.35)', dot: '#10b981' },
  sink: { bg: 'rgba(245, 158, 11, 0.08)', border: 'rgba(245, 158, 11, 0.35)', dot: '#f59e0b' },
}

export default function DataPipeline() {
  const [nodes, setNodes] = useState(INITIAL_NODES)
  const [connections, setConnections] = useState(INITIAL_CONNECTIONS)
  const [selectedConnId, setSelectedConnId] = useState(null)
  const nodeCounterRef = useRef(INITIAL_NODES.length)
  const connCounterRef = useRef(INITIAL_CONNECTIONS.length)
  const movingNodeIdRef = useRef(null)
  const dragOffsetRef = useRef({ x: 0, y: 0 })
  const connectingFromRef = useRef(null)
  const canvasRef = useRef(null)

  const onNodeMouseDown = useCallback((e, nodeId) => {
    if (e.button !== 0) return
    const node = nodes.find(n => n.id === nodeId)
    movingNodeIdRef.current = nodeId
    dragOffsetRef.current = { x: e.clientX - node.x, y: e.clientY - node.y }
    e.stopPropagation()
  }, [nodes])

  const onCanvasMouseMove = useCallback((e) => {
    if (movingNodeIdRef.current === null) return
    const id = movingNodeIdRef.current
    setNodes(prev => prev.map(n =>
      n.id === id
        ? { ...n, x: e.clientX - dragOffsetRef.current.x, y: e.clientY - dragOffsetRef.current.y }
        : n
    ))
  }, [])

  const onCanvasMouseUp = useCallback(() => {
    movingNodeIdRef.current = null
    connectingFromRef.current = null
  }, [])

  const onOutPortClick = useCallback((e, fromId) => {
    e.stopPropagation()
    if (connectingFromRef.current === null) {
      connectingFromRef.current = fromId
    }
  }, [])

  const onInPortClick = useCallback((e, toId) => {
    e.stopPropagation()
    if (connectingFromRef.current !== null && connectingFromRef.current !== toId) {
      connCounterRef.current++
      setConnections(prev => [...prev, { id: connCounterRef.current, fromId: connectingFromRef.current, toId }])
      connectingFromRef.current = null
    }
  }, [])

  const deleteConnection = useCallback((e, connId) => {
    e.stopPropagation()
    setConnections(prev => prev.filter(c => c.id !== connId))
    setSelectedConnId(null)
  }, [])

  const addNode = useCallback(() => {
    nodeCounterRef.current++
    setNodes(prev => [...prev, {
      id: nodeCounterRef.current,
      label: 'Neuer Knoten',
      sublabel: 'Konfigurieren',
      x: 300,
      y: 300,
      type: 'transform',
      portLabel: 'Custom',
    }])
  }, [])

  const clearAll = useCallback(() => {
    setConnections([])
    setSelectedConnId(null)
  }, [])

  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]))

  return (
    <main className="pipeline-canvas-outer">
      <div className="pipeline-toolbar">
        <button className="toolbar-btn" onClick={addNode}>
          <svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" /></svg> Knoten hinzufügen
        </button>
        <div className="toolbar-divider" />
        <button className="toolbar-btn" style={{ color: 'var(--error-color)' }} onClick={clearAll}>
          <svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg> Verbindungen löschen
        </button>
      </div>

      <div
        className="pipeline-canvas"
        ref={canvasRef}
        onMouseMove={onCanvasMouseMove}
        onMouseUp={onCanvasMouseUp}
        onClick={() => setSelectedConnId(null)}
      >
        <svg className="pipeline-svg" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible' }}>
          {connections.map(conn => {
            const from = nodeMap[conn.fromId]
            const to = nodeMap[conn.toId]
            if (!from || !to) return null
            const fromPt = getOutPort(from)
            const toPt = getInPort(to)
            const midX = (fromPt.x + toPt.x) / 2
            const midY = (fromPt.y + toPt.y) / 2
            const d = makeBezier(fromPt, toPt)
            const isSelected = selectedConnId === conn.id
            return (
              <g key={conn.id}>
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth="12"
                  style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                  onClick={(e) => { e.stopPropagation(); setSelectedConnId(conn.id) }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isSelected ? 'var(--accent-cyan)' : 'var(--border-color)'}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                  strokeDasharray={isSelected ? 'none' : '6,4'}
                  style={{ pointerEvents: 'none' }}
                />
                {isSelected && (
                  <g
                    transform={`translate(${midX}, ${midY})`}
                    style={{ pointerEvents: 'all', cursor: 'pointer' }}
                    onClick={(e) => deleteConnection(e, conn.id)}
                  >
                    <circle r="10" fill="var(--error-color)" />
                    <text x="0" y="4.5" textAnchor="middle" fill="white" fontSize="13" fontWeight="bold">×</text>
                  </g>
                )}
              </g>
            )
          })}
        </svg>

        {nodes.map(node => {
          const colors = TYPE_COLORS[node.type] || TYPE_COLORS.transform
          return (
            <div
              key={node.id}
              className="pipeline-node"
              style={{
                left: node.x,
                top: node.y,
                width: NODE_W,
                height: NODE_H,
                background: colors.bg,
                border: `1px solid ${colors.border}`,
                cursor: 'grab',
                userSelect: 'none',
              }}
              onMouseDown={(e) => onNodeMouseDown(e, node.id)}
            >
              <div
                className="node-connector-in"
                title="Verbindung eingehend"
                onClick={(e) => onInPortClick(e, node.id)}
              />
              <div className="node-content">
                <div className="node-label">{node.label}</div>
                <div className="node-sublabel">{node.sublabel}</div>
                <div className="node-port-tag" style={{ color: colors.dot }}>{node.portLabel}</div>
              </div>
              <div
                className="node-connector-out"
                title="Verbindung ziehen"
                onClick={(e) => onOutPortClick(e, node.id)}
                style={{ background: colors.dot }}
              />
            </div>
          )
        })}
      </div>
    </main>
  )
}
