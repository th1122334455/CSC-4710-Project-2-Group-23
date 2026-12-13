// Anna's product management: list, add, edit, delete.

let products = [];      // the rows currently shown
let editingId = null;   // null = the form adds a new product; otherwise the productID being edited

// form field ids, keyed by the product column they fill
const fieldIds = {
    name: 'p-name', type: 'p-type', brand: 'p-brand', material: 'p-material', color: 'p-color',
    unitprice: 'p-price', unit: 'p-unit', dimensions: 'p-dimensions',
    coverage: 'p-coverage', description: 'p-description'
};

function readForm() {
    const values = {};
    for (const [key, id] of Object.entries(fieldIds)) {
        values[key] = document.getElementById(id).value.trim();
    }
    return values;
}

// fills the form from a product, or clears it when product is null
function fillForm(product) {
    for (const [key, id] of Object.entries(fieldIds)) {
        document.getElementById(id).value = product ? (product[key] ?? '') : '';
    }
}

function setEditing(id) {
    editingId = id;
    document.getElementById('form-title').textContent = id === null ? 'Add a product' : 'Edit product';
    document.getElementById('save-btn').textContent = id === null ? 'Add product' : 'Save changes';
    document.getElementById('cancel-btn').hidden = (id === null);
}

function renderTable() {
    const tbody = document.getElementById('product-rows');
    if (products.length === 0) {
        tbody.innerHTML = "<tr><td colspan='8'>No products yet. Add one above.</td></tr>";
        return;
    }
    let html = '';
    products.forEach(p => {
        const details = [];
        if (p.dimensions) details.push(escapeHtml(p.dimensions));
        if (p.coverage) details.push(escapeHtml(p.coverage) + ' sq ft per box');
        html += '<tr>';
        html += `<td>${escapeHtml(p.name)}</td>`;
        html += `<td>${escapeHtml(p.type)}</td>`;
        html += `<td>${escapeHtml(p.brand)}</td>`;
        html += `<td>${escapeHtml(p.material)}</td>`;
        html += `<td>${escapeHtml(p.color)}</td>`;
        html += `<td>${formatMoney(p.unitprice)} / ${escapeHtml(p.unit)}</td>`;
        html += `<td>${details.join('<br>')}</td>`;
        html += `<td class="actions">
                   <button class="edit-btn" data-id="${p.productID}">Edit</button>
                   <button class="delete-btn" data-id="${p.productID}">Delete</button>
                 </td>`;
        html += '</tr>';
    });
    tbody.innerHTML = html;
}

async function loadProducts() {
    try {
        const data = await api('/products');
        products = data.products;
        renderTable();
    } catch (err) {
        showFeedback('product-feedback', 'Error: ' + err.message, false);
    }
}

// Add or Save changes
document.getElementById('save-btn').onclick = async function () {
    const values = readForm();
    try {
        if (editingId === null) {
            await api('/products', 'POST', values);
            showFeedback('product-feedback', 'Product added.', true);
        } else {
            await api('/products/' + editingId, 'PUT', values);
            showFeedback('product-feedback', 'Product updated.', true);
        }
        fillForm(null);
        setEditing(null);
        await loadProducts();
    } catch (err) {
        showFeedback('product-feedback', 'Error: ' + err.message, false);
    }
};

document.getElementById('cancel-btn').onclick = function () {
    fillForm(null);
    setEditing(null);
    document.getElementById('product-feedback').textContent = '';
};

// Edit / Delete buttons are created by renderTable, so listen on the table body
document.getElementById('product-rows').addEventListener('click', async function (event) {
    const id = Number(event.target.dataset.id);
    if (!id) return;
    const product = products.find(p => p.productID === id);

    if (event.target.classList.contains('edit-btn')) {
        fillForm(product);
        setEditing(id);
        document.getElementById('product-feedback').textContent = '';
        window.scrollTo(0, 0);
    }

    if (event.target.classList.contains('delete-btn')) {
        if (!confirm('Delete "' + product.name + '"?')) return;
        try {
            await api('/products/' + id, 'DELETE');
            if (editingId === id) { fillForm(null); setEditing(null); }
            showFeedback('product-feedback', 'Product deleted.', true);
            await loadProducts();
        } catch (err) {
            showFeedback('product-feedback', 'Error: ' + err.message, false);
        }
    }
});

loadProducts();
