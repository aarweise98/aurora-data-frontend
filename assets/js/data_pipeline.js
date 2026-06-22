let activeMovingNode = null;
let offsetX = 0, offsetY = 0;
let nodeCounter = 0;

let connections = [
    { from: 'n-crm', to: 'n-merge' },
    { from: 'n-sap', to: 'n-merge' },
    { from: 'n-merge', to: 'n-etl' },
    { from: 'n-etl', to: 'n-dq' },
    { from: 'n-dq', to: 'n-sync' }
];

let connectionSourceId = null;

function drawConnections() {
    const svg = document.getElementById('svgLayer');
    svg.querySelectorAll('path').forEach(p => p.remove());

    connections.forEach(conn => {
        const fromEl = document.getElementById(conn.from);
        const toEl = document.getElementById(conn.to);
        if (!fromEl || !toEl) return;

        const fromX = parseInt(fromEl.style.left) + 200;
        const fromY = parseInt(fromEl.style.top) + 30;
        const toX = parseInt(toEl.style.left);
        const toY = parseInt(toEl.style.top) + 30;

        const controlOffset = Math.abs(toX - fromX) * 0.5;
        const pathData = `M ${fromX} ${fromY} C ${fromX + controlOffset} ${fromY}, ${toX - controlOffset} ${toY}, ${toX} ${toY}`;

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', pathData);
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', '#22c55e');
        path.setAttribute('stroke-width', '3');
        path.setAttribute('marker-end', 'url(#arrow)');
        svg.appendChild(path);
    });
}

function startConnection(event, sourceId) {
    event.stopPropagation();
    if (!connectionSourceId) {
        connectionSourceId = sourceId;
        event.target.classList.add('connecting');
    } else {
        resetConnectionState();
    }
}

function handleNodeClick(targetNode) {
    if (connectionSourceId && connectionSourceId !== targetNode.id) {
        const exists = connections.some(c => c.from === connectionSourceId && c.to === targetNode.id);
        if (!exists) {
            connections.push({ from: connectionSourceId, to: targetNode.id });
            drawConnections();
        }
        resetConnectionState();
    }
}

function resetConnectionState() {
    document.querySelectorAll('.node-connector-out').forEach(el => el.classList.remove('connecting'));
    connectionSourceId = null;
}

function dragTool(event, title, desc) {
    event.dataTransfer.setData('text/plain', JSON.stringify({ type: 'new', title, desc }));
}

function dragNode(event) {
    activeMovingNode = event.target;
    const rect = activeMovingNode.getBoundingClientRect();
    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;
    event.dataTransfer.setData('text/plain', JSON.stringify({ type: 'move' }));
}

function allowDrop(event) { event.preventDefault(); }

function dropTool(event) {
    event.preventDefault();
    const canvas = document.getElementById('pipelineCanvas');
    const canvasRect = canvas.getBoundingClientRect();
    let x = event.clientX - canvasRect.left;
    let y = event.clientY - canvasRect.top;

    const data = JSON.parse(event.dataTransfer.getData('text/plain'));

    if (data.type === 'new') {
        nodeCounter++;
        const newId = `d-node-${nodeCounter}`;
        const newNode = document.createElement('div');
        newNode.className = 'canvas-node';
        newNode.style.left = `${x - 100}px`;
        newNode.style.top = `${y - 30}px`;
        newNode.id = newId;
        newNode.draggable = true;
        newNode.setAttribute('ondragstart', 'dragNode(event)');
        newNode.setAttribute('onclick', 'handleNodeClick(this)');

        newNode.innerHTML = `
            <div class="node-header">
                <svg viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z"/></svg>
                <span>${data.title}</span>
            </div>
            <div class="node-desc">${data.desc}</div>
            <div class="node-connector-out" onclick="startConnection(event, '${newId}')">+</div>
        `;
        canvas.appendChild(newNode);
    } else if (data.type === 'move' && activeMovingNode) {
        activeMovingNode.style.left = `${x - offsetX}px`;
        activeMovingNode.style.top = `${y - offsetY}px`;
        drawConnections();
        activeMovingNode = null;
    }
}

function clearCanvas() {
    if (confirm('Möchtest du eine neue Pipeline erstellen? Ungespeicherte Änderungen gehen verloren.')) {
        connections = [];
        document.querySelectorAll('.canvas-node').forEach(n => n.remove());
        document.getElementById('pipelineTitle').innerText = 'Untitled_Data_Pipeline';
        drawConnections();
    }
}

window.onload = () => { drawConnections(); };
