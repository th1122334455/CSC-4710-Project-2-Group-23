// Request form: several rooms (one product each), up to 5 photos, then submit.

const MAX_PHOTOS = 5;
const client = getClient();
let products = [];

function productOptionsHtml() {
    let html = '<option value="">Choose a product</option>';
    products.forEach(p => {
        html += `<option value="${p.productID}">${escapeHtml(p.name)} (${escapeHtml(p.type)}, ` +
                `${formatMoney(p.unitprice)} / ${escapeHtml(p.unit)})</option>`;
    });
    return html;
}

function roomCardHtml() {
    return `
    <div class="room-card">
      <div class="room-header">
        <strong class="room-title"></strong>
        <button type="button" class="remove-room-btn secondary">Remove room</button>
      </div>
      <div class="field"><label>Room or area name:</label>
        <input type="text" class="r-name" list="room-options"></div>
      <div class="field"><label>Length (ft):</label>
        <input type="number" class="r-length" min="0" step="0.01"></div>
      <div class="field"><label>Width (ft):</label>
        <input type="number" class="r-width" min="0" step="0.01"></div>
      <div class="field"><label>Or total square feet (used if length and width are empty):</label>
        <input type="number" class="r-size" min="0" step="0.01"></div>
      <div class="field"><label>Area: <span class="r-area">0.00</span> sq ft</label></div>
      <div class="field"><label>Flooring product:</label>
        <select class="r-product">${productOptionsHtml()}</select></div>
      <div class="field"><label>Current flooring (optional):</label>
        <input type="text" class="r-current"></div>
      <div class="field"><label><input type="checkbox" class="r-removal"> Remove the existing floor</label></div>
      <div class="field"><label>Installation preference (optional):</label>
        <input type="text" class="r-pref" list="pref-options"></div>
    </div>`;
}

// area of one room card: length x width if both are filled, else the total square feet
function roomArea(card) {
    const length = Number(card.querySelector('.r-length').value);
    const width = Number(card.querySelector('.r-width').value);
    const size = Number(card.querySelector('.r-size').value);
    const area = (length > 0 && width > 0) ? length * width : size;
    return Number.isFinite(area) && area > 0 ? area : 0;
}

function updateAreas() {
    let total = 0;
    document.querySelectorAll('.room-card').forEach(card => {
        const area = roomArea(card);
        card.querySelector('.r-area').textContent = area.toFixed(2);
        total += area;
    });
    document.getElementById('total-area').textContent = total.toFixed(2);
}

function updateRoomTitles() {
    const cards = document.querySelectorAll('.room-card');
    cards.forEach((card, i) => {
        card.querySelector('.room-title').textContent = 'Room ' + (i + 1);
        card.querySelector('.remove-room-btn').hidden = (cards.length === 1);
    });
}

function addRoom() {
    document.getElementById('rooms').insertAdjacentHTML('beforeend', roomCardHtml());
    updateRoomTitles();
    updateAreas();
}

function addPhoto() {
    const container = document.getElementById('photos');
    if (container.children.length >= MAX_PHOTOS) return;
    container.insertAdjacentHTML('beforeend',
        `<div class="photo-row">
           <input type="text" class="photo-input" placeholder="Photo file name or description">
           <button type="button" class="remove-photo-btn secondary">Remove</button>
         </div>`);
    document.getElementById('add-photo-btn').disabled = (container.children.length >= MAX_PHOTOS);
}

function collectRooms() {
    return Array.from(document.querySelectorAll('.room-card')).map(card => ({
        name: card.querySelector('.r-name').value,
        length: card.querySelector('.r-length').value,
        width: card.querySelector('.r-width').value,
        size: card.querySelector('.r-size').value,
        productID: card.querySelector('.r-product').value,
        currentflooring: card.querySelector('.r-current').value,
        needsremoval: card.querySelector('.r-removal').checked,
        installationpreference: card.querySelector('.r-pref').value
    }));
}

async function submitRequest() {
    const body = {
        clientID: client.clientID,
        preferreddate: document.getElementById('r-date').value,
        address: document.getElementById('r-address').value,
        budget: document.getElementById('r-budget').value,
        notes: document.getElementById('r-notes').value,
        rooms: collectRooms(),
        photos: Array.from(document.querySelectorAll('.photo-input')).map(i => i.value)
    };
    try {
        const data = await api('/requests', 'POST', body);
        window.location.href = 'myrequests.html?submitted=' + data.requestID;
    } catch (err) {
        showFeedback('request-feedback', 'Error: ' + err.message, false);
    }
}

async function init() {
    document.getElementById('r-address').value = client.address || '';
    try {
        products = (await api('/products')).products;
    } catch (err) {
        showFeedback('request-feedback', 'Error: ' + err.message, false);
    }
    if (products.length === 0) {
        showFeedback('request-feedback', 'There are no flooring products yet. Ask Anna to add some.', false);
    }

    document.getElementById('add-room-btn').onclick = addRoom;
    document.getElementById('add-photo-btn').onclick = addPhoto;
    document.getElementById('submit-btn').onclick = submitRequest;

    const rooms = document.getElementById('rooms');
    rooms.addEventListener('input', updateAreas);
    rooms.addEventListener('click', function (event) {
        if (event.target.classList.contains('remove-room-btn')) {
            event.target.closest('.room-card').remove();
            updateRoomTitles();
            updateAreas();
        }
    });
    document.getElementById('photos').addEventListener('click', function (event) {
        if (event.target.classList.contains('remove-photo-btn')) {
            event.target.closest('.photo-row').remove();
            document.getElementById('add-photo-btn').disabled = false;
        }
    });

    addRoom();
}

if (!client) {
    window.location.href = 'signin.html';   // must be signed in
} else {
    init();
}
