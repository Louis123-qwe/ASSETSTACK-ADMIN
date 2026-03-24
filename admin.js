// =============================================
// ASSET STACK — Admin JS v3
// Firebase Auth Login + Full Dashboard
// =============================================

import { initializeApp }                          from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getDatabase, ref, push, set, remove, update, onValue }
                                                   from "https://www.gstatic.com/firebasejs/10.7.0/firebase-database.js";
import { getAuth, signInWithEmailAndPassword,
         signOut, onAuthStateChanged }             from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

// ── Firebase Config ──
const firebaseConfig = {
    apiKey:            "AIzaSyDzqvg6xz-acaxKrKEQ7Ht5M9mzcrGAIhw",
    authDomain:        "asset-stack.firebaseapp.com",
    databaseURL:       "https://asset-stack-default-rtdb.firebaseio.com",
    projectId:         "asset-stack",
    storageBucket:     "asset-stack.firebasestorage.app",
    messagingSenderId: "324975878662",
    appId:             "1:324975878662:web:91f270faa2d57151ad9987"
};

const app  = initializeApp(firebaseConfig);
const db   = getDatabase(app);
const auth = getAuth(app);


// ── Admin star rating picker ──
let adminRatingValue = 0;

window.setAdminRating = (val) => {
    adminRatingValue = val;
    document.getElementById('pRating').value = val;
    document.querySelectorAll('.astar').forEach((s, i) => {
        s.classList.toggle('filled', i < val);
    });
};

// ── DOM ──
const loginScreen  = document.getElementById('login-screen');
const dashboard    = document.getElementById('dashboard');
const loginError   = document.getElementById('login-error');
const loginBtn     = document.getElementById('login-btn');
const navEmail     = document.getElementById('nav-email');
const pushBtn      = document.getElementById('pushBtn');
const cancelBtn    = document.getElementById('cancel-btn');
const assetList    = document.getElementById('asset-list');
const listSearch   = document.getElementById('list-search');
const totalEl      = document.getElementById('total-count');
const catEl        = document.getElementById('cat-count');
const finEl        = document.getElementById('fin-count');
const techEl       = document.getElementById('tech-count');

// ── State ──
let allAssets = [];
let editingId = null;
let dbListener = null;

const catEmoji = {
    'Financial Utility': '💰',
    'Tech Stack':        '💻',
    'Marketing Tool':    '📣',
    'Bounty':            '🎯'
};

// ═══════════════════════════════════════
// AUTH STATE — Gate the whole dashboard
// ═══════════════════════════════════════
onAuthStateChanged(auth, (user) => {
    if (user) {
        // Logged in — show dashboard
        loginScreen.style.display  = 'none';
        dashboard.classList.add('visible');
        navEmail.textContent = user.email;
        startDbListener();
    } else {
        // Logged out — show login
        loginScreen.style.display  = 'flex';
        dashboard.classList.remove('visible');
        if (dbListener) dbListener(); // detach listener
    }
});

// ═══════════════════════════════════════
// LOGIN
// ═══════════════════════════════════════
loginBtn.addEventListener('click', async () => {
    const email    = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
        showError('Please enter your email and password.');
        return;
    }

    loginBtn.classList.add('loading');
    loginBtn.textContent = 'Signing in…';
    loginError.classList.remove('show');

    try {
        await signInWithEmailAndPassword(auth, email, password);
        // onAuthStateChanged handles the redirect
    } catch (e) {
        let msg = 'Invalid email or password.';
        if (e.code === 'auth/too-many-requests') msg = 'Too many attempts. Try again later.';
        if (e.code === 'auth/network-request-failed') msg = 'Network error. Check your connection.';
        showError(msg);
        loginBtn.classList.remove('loading');
        loginBtn.textContent = 'Sign In';
    }
});

// Allow Enter key on password field
document.getElementById('login-password').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') loginBtn.click();
});

function showError(msg) {
    loginError.textContent = msg;
    loginError.classList.add('show');
}

// ═══════════════════════════════════════
// SIGN OUT
// ═══════════════════════════════════════
window.signOutAdmin = async () => {
    await signOut(auth);
    showToast('Signed out successfully.');
};

// ═══════════════════════════════════════
// REALTIME DB LISTENER
// ═══════════════════════════════════════
function startDbListener() {
    dbListener = onValue(ref(db, 'products'), (snapshot) => {
        const data = snapshot.val();
        allAssets = data
            ? Object.keys(data).map(k => ({ id: k, ...data[k] })).reverse()
            : [];

        // Stats
        totalEl.textContent = allAssets.length;
        catEl.textContent   = new Set(allAssets.map(a => a.category)).size;
        finEl.textContent   = allAssets.filter(a => a.category === 'Financial Utility').length;
        techEl.textContent  = allAssets.filter(a => a.category === 'Tech Stack').length;

        renderList(allAssets);
    });
}

// ═══════════════════════════════════════
// RENDER ASSET LIST
// ═══════════════════════════════════════
function renderList(assets) {
    if (!assets.length) {
        assetList.innerHTML = '<div class="empty-list">No assets deployed yet.</div>';
        return;
    }
    assetList.innerHTML = assets.map(a => {
        const thumb = a.image
            ? `<img src="${a.image}" alt="${a.name}" onerror="this.parentElement.textContent='${catEmoji[a.category] || '📦'}'"/>`
            : catEmoji[a.category] || '📦';
        return `
        <div class="asset-item" id="item-${a.id}">
            <div class="asset-thumb">${thumb}</div>
            <div class="asset-info">
                <div class="asset-name">${a.name}</div>
                <div class="asset-meta">
                    ${a.price} · <span class="asset-cat">${a.category}</span>
                </div>
                <div class="asset-rating">
                    ${[1,2,3,4,5].map(i => `<span class="s ${(a.ratingSum && a.ratingCount && Math.round(a.ratingSum/a.ratingCount) >= i) ? 'on' : ''}">${'★'}</span>`).join('')}
                    ${a.ratingCount ? `<span style="font-size:10px;color:var(--muted);margin-left:4px;">(${a.ratingCount} vote${a.ratingCount>1?'s':''})</span>` : ''}
                </div>
                <div style="font-size:10px;color:var(--muted);margin-top:4px;">
                    👁 ${a.clicks||0} clicks · 📊 ${a.modalOpens||0} views
                </div>
            </div>
            <div class="asset-btns">
                <button class="btn-edit" onclick="editAsset('${a.id}')">Edit</button>
                <button class="btn-del"  onclick="deleteAsset('${a.id}')">Remove</button>
            </div>
        </div>`;
    }).join('');
}

// ── List search ──
listSearch.addEventListener('input', () => {
    const q = listSearch.value.toLowerCase();
    renderList(q
        ? allAssets.filter(a =>
            a.name.toLowerCase().includes(q) ||
            (a.category || '').toLowerCase().includes(q))
        : allAssets
    );
});

// ═══════════════════════════════════════
// DEPLOY / UPDATE ASSET
// ═══════════════════════════════════════
pushBtn.addEventListener('click', async () => {
    const name        = document.getElementById('pName').value.trim();
    const category    = document.getElementById('pCategory').value;
    const description = document.getElementById('pDesc').value.trim();
    const price       = document.getElementById('pPrice').value.trim() || 'Free';
    const link        = document.getElementById('pLink').value.trim();
    const image       = document.getElementById('pImage').value.trim();
    const rating      = parseInt(document.getElementById('pRating').value) || 0;

    if (!name || !link) {
        showToast('⚠️ Asset Name and Link are required.');
        return;
    }

    const user = auth.currentUser;
    if (!user) { showToast('❌ You must be signed in.'); return; }

    pushBtn.classList.add('loading');
    pushBtn.textContent = editingId ? 'Updating…' : 'Deploying…';

    const payload = { name, category, description, price, link, timestamp: Date.now() };
    if (image) payload.image = image;
    payload.defaultRating = rating;
    payload.ratingSum   = rating;
    payload.ratingCount = rating > 0 ? 1 : 0;

    try {
        if (editingId) {
            await update(ref(db, `products/${editingId}`), payload);
            showToast('✅ Asset updated!');
            cancelEdit();
        } else {
            await push(ref(db, 'products'), payload);
            showToast('✅ Deployed to live feed!');
        }
        clearForm();
    } catch (e) {
        showToast('❌ Error: Check Firebase Rules.');
        console.error(e);
    } finally {
        pushBtn.classList.remove('loading');
        pushBtn.textContent = editingId ? 'Update Asset' : '⚡ Deploy to Live Feed';
    }
});

// ═══════════════════════════════════════
// EDIT ASSET
// ═══════════════════════════════════════
window.editAsset = (id) => {
    const a = allAssets.find(x => x.id === id);
    if (!a) return;
    editingId = id;

    document.getElementById('pName').value     = a.name        || '';
    document.getElementById('pCategory').value = a.category    || 'Financial Utility';
    document.getElementById('pDesc').value     = a.description || '';
    document.getElementById('pPrice').value    = a.price       || '';
    document.getElementById('pLink').value     = a.link        || '';
    document.getElementById('pImage').value    = a.image       || '';
    window.setAdminRating(a.defaultRating || 0);

    const preview = document.getElementById('img-preview');
    preview.innerHTML = a.image
        ? `<img src="${a.image}" alt="Preview">`
        : 'Image preview will appear here';

    pushBtn.textContent        = 'Update Asset';
    cancelBtn.style.display    = 'block';
    document.getElementById('form-badge').textContent = 'Editing';

    // Scroll form into view
    document.querySelector('.panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast('📝 Editing: ' + a.name);
};

// ── Cancel edit ──
window.cancelEdit = () => {
    editingId = null;
    clearForm();
    pushBtn.textContent = '⚡ Deploy to Live Feed';
    cancelBtn.style.display = 'none';
    document.getElementById('form-badge').textContent = 'New';
};
cancelBtn.addEventListener('click', window.cancelEdit);

// ═══════════════════════════════════════
// DELETE ASSET
// ═══════════════════════════════════════
window.deleteAsset = async (id) => {
    const a = allAssets.find(x => x.id === id);
    if (!confirm(`Remove "${a?.name}" from the live feed?`)) return;
    try {
        await remove(ref(db, `products/${id}`));
        showToast('🗑️ Asset removed.');
    } catch (e) {
        showToast('❌ Error removing asset.');
    }
};

// ═══════════════════════════════════════
// IMAGE PREVIEW
// ═══════════════════════════════════════
document.getElementById('pImage').addEventListener('input', (e) => {
    const preview = document.getElementById('img-preview');
    const url = e.target.value.trim();
    preview.innerHTML = url
        ? `<img src="${url}" alt="Preview" onerror="this.parentElement.innerHTML='⚠️ Could not load image';">`
        : 'Image preview will appear here';
});

// ── Helpers ──
function clearForm() {
    ['pName','pDesc','pPrice','pLink','pImage'].forEach(id => {
        document.getElementById(id).value = '';
    });
    document.getElementById('img-preview').innerHTML = 'Image preview will appear here';
    adminRatingValue = 0;
    document.getElementById('pRating').value = 0;
    document.querySelectorAll('.astar').forEach(s => s.classList.remove('filled'));
}

function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 3200);
}
  
