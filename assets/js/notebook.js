const clusterWidgetBtn = document.getElementById('clusterWidgetBtn');
const clusterDropdown = document.getElementById('clusterDropdown');
const userMenuBtn = document.getElementById('userMenuBtn');
const userDropdown = document.getElementById('userDropdown');

clusterWidgetBtn.addEventListener('click', (e) => { e.stopPropagation(); userDropdown.classList.remove('show'); clusterDropdown.classList.toggle('show'); });
userMenuBtn.addEventListener('click', (e) => { e.stopPropagation(); clusterDropdown.classList.remove('show'); userDropdown.classList.toggle('show'); });
document.addEventListener('click', () => { clusterDropdown.classList.remove('show'); userDropdown.classList.remove('show'); });

function switchCluster(name, meta, status) {
    document.getElementById('activeClusterName').innerText = name;
    document.getElementById('activeClusterMeta').innerHTML = meta;
    document.getElementById('activeClusterDot').className = 'cluster-status-dot' + (status === 'offline' ? ' offline' : '');
}

let cellCounter = 2;
function addNewCell(buttonElement) {
    cellCounter++;
    const currentSplitter = buttonElement.closest('.insert-cell-splitter');

    const newCell = document.createElement('div');
    newCell.className = 'code-cell cell-animate-in';
    newCell.innerHTML = `
        <div class="cell-header">
            <span>In [${cellCounter}]</span>
            <div><span style="color: var(--text-muted)">Bereit</span></div>
        </div>
        <div class="cell-body">
            <div class="code-editor" contenteditable="true" spellcheck="false"># Neue Zelle generiert... Schreibe Python oder SQL Code</div>
            <button class="run-fab"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button>
        </div>
    `;

    const newSplitter = document.createElement('div');
    newSplitter.className = 'insert-cell-splitter';
    newSplitter.innerHTML = `
        <div class="insert-actions-wrapper">
            <button class="insert-btn" onclick="addNewCell(this)"><span>+</span> Code</button>
            <button class="insert-btn"><span>+</span> Markdown</button>
        </div>
    `;

    currentSplitter.after(newSplitter);
    currentSplitter.after(newCell);
}
