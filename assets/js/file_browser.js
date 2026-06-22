function toggleSelect(element) {
    document.querySelectorAll('.explorer-item').forEach(item => item.classList.remove('selected'));
    element.classList.add('selected');
}

const gridModeBtn = document.getElementById('gridModeBtn');
const listModeBtn = document.getElementById('listModeBtn');
const viewContainer = document.getElementById('explorerViewContainer');

gridModeBtn.addEventListener('click', () => {
    listModeBtn.classList.remove('active');
    gridModeBtn.classList.add('active');
    viewContainer.className = 'file-container view-grid';
});

listModeBtn.addEventListener('click', () => {
    gridModeBtn.classList.remove('active');
    listModeBtn.classList.add('active');
    viewContainer.className = 'file-container view-list';
});
