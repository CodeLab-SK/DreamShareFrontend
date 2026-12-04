const API_URL = (window.DREAMSHARE_API_URL || window.location.origin).replace(/\/$/, '') + '/api';
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const appDownloadUrl = (window.DREAMSHARE_APP_DOWNLOAD_URL || '').trim();
if (appDownloadUrl) {
    const downloadLink = document.getElementById('app-download-link');
    downloadLink.href = appDownloadUrl;
    downloadLink.hidden = false;
    document.getElementById('app-download-placeholder').hidden = true;
}

// Tab switching logic
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
    });
});

// File input changes
document.getElementById('ip-file-input').addEventListener('change', function(e) {
    const files = [...e.target.files];
    document.getElementById('ip-file-name').textContent = files.length ? `Selected ${files.length}: ${files.map(f => f.name).join(', ')}` : '';
});

document.getElementById('code-file-input').addEventListener('change', function(e) {
    const files = [...e.target.files];
    document.getElementById('code-file-name').textContent = files.length ? `Selected ${files.length}: ${files.map(f => f.name).join(', ')}` : '';
});

// Toast notification
function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    
    // Trigger reflow
    void toast.offsetWidth;
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// FORMATTERS
function formatTime(timestamp) {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}


// --- FEATURE 1: IP SHARE ---

async function fetchLocalData() {
    try {
        const res = await fetch(`${API_URL}/ip/data`);
        if (!res.ok) {
            let detail = '';
            try { detail = (await res.json()).error || ''; } catch (_) {}
            throw new Error(detail || `Server returned ${res.status}`);
        }
        const data = await res.json();
        
        document.getElementById('ip-indicator').textContent = "Connected to Local Hive";
        
        renderLocalItems(data.texts, data.files);
    } catch (error) {
        console.error("Error fetching local data:", error.message || error);
        document.getElementById('ip-indicator').textContent = "Connection Error";
    }
}

function renderLocalItems(texts = [], files = []) {
    const list = document.getElementById('local-items-list');
    list.innerHTML = '';
    
    const allItems = [
        ...texts.map(t => ({ ...t, type: 'text' })),
        ...files.map(f => ({ ...f, type: 'file' }))
    ].sort((a, b) => b.timestamp - a.timestamp); // Newest first

    if (allItems.length === 0) {
        list.innerHTML = '<div class="empty-state">No items shared on this network yet.</div>';
        return;
    }

    allItems.forEach(item => {
        const card = document.createElement('div');
        card.className = 'item-card';
        
        if (item.type === 'text') {
            card.innerHTML = `
                <div class="item-header">
                    <span><i class='bx bx-text'></i> Text Snippet</span>
                    <span class="timestamp">${formatTime(item.timestamp)}</span>
                </div>
                <div class="item-content">
                    <pre>${escapeHtml(item.text)}</pre>
                </div>
                <div class="item-actions">
                    <button class="btn-small" onclick="deleteText('${item.id}')">Delete</button>
                    <button class="btn-small" onclick="copyToClipboard('${escapeJs(item.text)}')">Copy</button>
                </div>
            `;
        } else {
            card.innerHTML = `
                <div class="item-header">
                    <span><i class='bx bx-file'></i> File: ${formatSize(item.size)}</span>
                    <span class="timestamp">${formatTime(item.timestamp)}</span>
                </div>
                <div class="item-content">
                    <strong>${escapeHtml(item.originalname)}</strong>
                </div>
                <div class="item-actions">
                    <button class="btn-small" onclick="deleteFile('${item.filename}')">Delete</button>
                    <button class="btn-small" onclick="window.location.href='${API_URL}/ip/download/${item.filename}'">Download</button>
                </div>
            `;
        }
        
        list.appendChild(card);
    });
}

function escapeHtml(unsafe) {
    return (unsafe||"")
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function escapeJs(str) {
    return (str||"").replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '');
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast("Copied to clipboard!");
    }).catch(() => {
        showToast("Could not copy text");
    });
}

async function deleteText(id) {
    try {
        const res = await fetch(`${API_URL}/ip/text/${id}`, { method: 'DELETE' });
        if (res.ok) {
            showToast("Text deleted");
            fetchLocalData();
        }
    } catch(err) {
        showToast("Failed to delete text");
    }
}

async function deleteFile(filename) {
    try {
        const res = await fetch(`${API_URL}/ip/file/${filename}`, { method: 'DELETE' });
        if (res.ok) {
            showToast("File removed from local network");
            fetchLocalData();
        }
    } catch(err) {
        showToast("Failed to remove file");
    }
}

async function clearAllTexts() {
    if(!confirm("Clear all your shared texts?")) return;
    try {
        const res = await fetch(`${API_URL}/ip/text`, { method: 'DELETE' });
        if (res.ok) {
            showToast("All texts cleared");
            fetchLocalData();
        }
    } catch(err) {
        showToast("Failed to clear texts");
    }
}

async function shareText() {
    const input = document.getElementById('ip-text-input');
    const text = input.value.trim();
    
    if (!text) return showToast("Please enter some text");

    const btn = document.querySelector('#ip-text button');
    btn.disabled = true;

    try {
        const res = await fetch(`${API_URL}/ip/text`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
        });
        
        if (res.ok) {
            input.value = '';
            showToast("Text shared to local network!");
            fetchLocalData();
        }
    } catch(err) {
        showToast("Failed to share text");
    } finally {
        btn.disabled = false;
    }
}

async function shareLocalFile() {
    const fileInput = document.getElementById('ip-file-input');
    if (!fileInput.files.length) return showToast("Please select at least one file");
    if ([...fileInput.files].reduce((n, f) => n + f.size, 0) > MAX_UPLOAD_BYTES) return showToast("Keep the combined upload under 4 MB on Vercel");

    const formData = new FormData();
    [...fileInput.files].forEach(file => formData.append('files', file));

    const btn = document.querySelector('#ip-file button');
    btn.disabled = true;

    try {
        const res = await fetch(`${API_URL}/ip/upload`, {
            method: 'POST',
            body: formData
        });
        
        if (res.ok) {
            fileInput.value = '';
            document.getElementById('ip-file-name').textContent = '';
            showToast("Files shared successfully!");
            fetchLocalData();
        }
    } catch(err) {
        showToast("Failed to share file");
    } finally {
        btn.disabled = false;
    }
}

// --- FEATURE 2: CODE SHARE ---

async function uploadCodeFile() {
    const fileInput = document.getElementById('code-file-input');
    if (!fileInput.files.length) return showToast("Please select at least one file");
    if ([...fileInput.files].reduce((n, f) => n + f.size, 0) > MAX_UPLOAD_BYTES) return showToast("Keep the combined upload under 4 MB on Vercel");

    const formData = new FormData();
    [...fileInput.files].forEach(file => formData.append('files', file));

    const btn = document.querySelector('.code-share-section .btn-secondary');
    btn.disabled = true;
    const originalText = btn.innerHTML;
    btn.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Uploading...`;

    try {
        const res = await fetch(`${API_URL}/code/upload`, {
            method: 'POST',
            body: formData
        });
        
        const data = await res.json();
        if (data.success) {
            document.getElementById('generated-code-box').classList.remove('hidden');
            const codes = data.files || [{code:data.code}];
            const codesList = document.getElementById('generated-codes-list');
            codesList.innerHTML = '';
            codes.forEach(file => {
                const row = document.createElement('div');
                row.className = 'code-display';
                const filename = document.createElement('span');
                filename.className = 'code-filename';
                filename.textContent = file.originalname || 'Shared file';
                const code = document.createElement('strong');
                code.className = 'share-code';
                code.textContent = file.code;
                const copy = document.createElement('button');
                copy.className = 'btn-icon';
                copy.title = 'Copy code';
                copy.innerHTML = "<i class='bx bx-copy'></i>";
                const remove = document.createElement('button');
                remove.className = 'btn-icon';
                remove.title = 'Remove this shared file';
                remove.innerHTML = "<i class='bx bx-trash'></i>";
                const qrLabel = document.createElement('small');
                qrLabel.className = 'file-qr-label';
                qrLabel.textContent = 'Scan to download this file';
                const qr = document.createElement('div');
                qr.className = 'file-qr';
                row.append(filename, code, copy, remove, qrLabel, qr);
                copy.addEventListener('click', () => copyToClipboard(file.code));
                remove.addEventListener('click', () => removeGlobalFile(file.code, row));
                codesList.appendChild(row);
                new QRCode(qr, {
                    text: `${API_URL}/code/download/${encodeURIComponent(file.code)}`,
                    width: 112,
                    height: 112,
                    colorDark: '#0f172a',
                    colorLight: '#ffffff'
                });
            });
            fileInput.value = '';
            document.getElementById('code-file-name').textContent = '';

            document.getElementById('code-timer').style.display = 'block';
            let timeLeft = 10 * 60;
            if (window.codeInterval) clearInterval(window.codeInterval);
            
            const timerEl = document.getElementById('timer-countdown');
            timerEl.textContent = "10:00";
            
            window.codeInterval = setInterval(() => {
                timeLeft--;
                if (timeLeft <= 0) {
                    clearInterval(window.codeInterval);
                    timerEl.textContent = "Expired";
                    document.getElementById('generated-code-box').classList.add('hidden');
                } else {
                    const m = Math.floor(timeLeft / 60).toString().padStart(2, '0');
                    const s = (timeLeft % 60).toString().padStart(2, '0');
                    timerEl.textContent = `${m}:${s}`;
                }
            }, 1000);

            showToast("File uploaded! Use the code to download.");
        }
    } catch(err) {
        showToast("Failed to upload and generate code");
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}

async function removeGlobalFile(code, row) {
    try {
        const res = await fetch(`${API_URL}/code/${encodeURIComponent(code)}`, { method: 'DELETE' });
        if (!res.ok) {
            const detail = await res.text();
            if (res.status === 404 && detail.includes('Cannot DELETE')) {
                throw new Error('The running backend is outdated and has no remove route. Deploy or restart the latest backend. Set DREAMSHARE_API_URL only if the frontend and backend use different domains.');
            }
            throw new Error(`Remove failed (${res.status}). ${detail.slice(0, 120) || 'Redeploy the latest backend and retry.'}`);
        }
        row.remove();
        if (!document.querySelector('#generated-codes-list .code-display')) {
            document.getElementById('generated-code-box').classList.add('hidden');
        }
        showToast('Shared file removed');
    } catch (err) {
        showToast(err.message || 'Could not remove shared file');
    }
}

function copyCode() {
    const code = document.querySelector('#generated-codes-list span')?.textContent || '';
    copyToClipboard(code.trim().split(/\s+/).pop());
}

async function downloadViaCode() {
    const codeInput = document.getElementById('receive-code-input');
    const code = codeInput.value.trim().toUpperCase();
    
    if (code.length < 3) return showToast("Please enter a valid code");

    // Initiate download
    window.location.href = `${API_URL}/code/download/${code}`;
}

// Init
fetchLocalData();
// Poll every 10 seconds for updates
setInterval(() => {
    if (!document.hidden) fetchLocalData();
}, 10000);
