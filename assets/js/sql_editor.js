const warehouseBtn = document.getElementById('warehouseBtn');
const warehouseDropdown = document.getElementById('warehouseDropdown');
const suggestBox = document.getElementById('sqlSuggestBox');

warehouseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    warehouseDropdown.classList.toggle('show');
});

document.addEventListener('click', () => {
    warehouseDropdown.classList.remove('show');
    suggestBox.style.display = 'none';
});

function selectWarehouse(name) {
    document.getElementById('activeWarehouseName').innerText = name;
    const items = document.querySelectorAll('.dropdown-item');
    items.forEach(item => {
        if (item.innerText.includes(name)) item.classList.add('active-item');
        else item.classList.remove('active-item');
    });
}

function handleSqlTyping(event, editorElement) {
    const text = editorElement.innerText.toUpperCase();

    if (text.trim().endsWith('SEL') || text.trim().endsWith('FRO')) {
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const rect = range.getBoundingClientRect();
            suggestBox.style.left = `${rect.left}px`;
            suggestBox.style.top = `${rect.top + 20}px`;
            suggestBox.style.display = 'block';
        }
    } else if (event.key === 'Escape' || event.key === 'Enter') {
        suggestBox.style.display = 'none';
    }
}

function insertSuggestion(value) {
    const editor = document.getElementById('sqlEditor');
    editor.focus();
    suggestBox.style.display = 'none';
}
