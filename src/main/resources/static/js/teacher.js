/* =============================================
   teacher.js — ExamAI Müəllim Kabineti
   Spring Boot API ilə əlaqə
   ============================================= */

const API = '/api';
let questions   = [];
let allRooms    = [];
let allResults  = [];

/* ── Auth guard ─────────────────────────────── */
(function () {
    const token = localStorage.getItem('examai_token');
    const role  = localStorage.getItem('examai_role');
    if (!token || role !== 'teacher') {
        window.location.href = 'index.html';
        return;
    }
    if (token.split('.').length !== 3) {
        localStorage.removeItem('examai_token');
        localStorage.removeItem('examai_role');
        window.location.href = 'index.html';
    }
})();

/* ── Init ────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
    await loadRooms();
    await loadAllSubmissions();
    loadProfile();
});

/* ── Token helper ────────────────────────────── */
function authHeaders() {
    const token = localStorage.getItem('examai_token');
    if (!token) { logout(); return {}; }
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
}

async function extractError(res) {
    try {
        const data = await res.json();
        return data.message || data.error || JSON.stringify(data);
    } catch {
        return `Xəta (${res.status})`;
    }
}

function handle401() {
    showToast('Sessiyanız başa çatdı. Yenidən daxil olun...', 'error');
    setTimeout(() => logout(), 2000);
}

/* ═══════════════════════════════════════
   NAVIGATION
═══════════════════════════════════════ */
const sectionTitles = {
    overview: 'İcmal',
    rooms:    'Siniflər',
    results:  'Nəticələr',
    grades:   'Qiymətlər',
    profile:  'Profil'
};

function showSection(name, btn) {
    document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const section = document.getElementById('section-' + name);
    if (section) section.classList.add('active');
    if (btn) btn.classList.add('active');

    document.getElementById('topbarTitle').textContent = sectionTitles[name] || '';

    if (name === 'results') populateRoomFilter();

    if (name === 'grades') {
        renderGrades(allResults);
        const sel = document.getElementById('gradesRoomFilter');
        if (sel) {
            sel.innerHTML = '<option value="">Bütün siniflər</option>';
            allRooms.forEach(r => {
                const opt = document.createElement('option');
                opt.value = r.id;
                opt.textContent = r.title || r.roomCode;
                sel.appendChild(opt);
            });
        }
    }
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('show');
}

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('show');
}

async function loadProfile() {
    try {
        const res = await fetch('/api/teacher/profile', { headers: authHeaders() });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) return;
        const data = await res.json();

        const fullName = data.fullName || '';
        const email    = data.email    || '';
        const avatar   = data.avatarUrl || '';

        document.getElementById('sidebarName').textContent         = fullName || 'Müəllim';
        document.getElementById('profileFullName').textContent     = fullName || '—';
        document.getElementById('profileEmailDisplay').textContent = email    || '—';
        document.getElementById('editEmail').value                 = email;

        const parts = fullName.trim().split(' ');
        document.getElementById('editFirstName').value = parts[0] || '';
        document.getElementById('editLastName').value  = parts.slice(1).join(' ') || '';

        if (avatar) {
            const img = `<img src="${avatar}" alt="avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
            document.getElementById('profileAvatarLg').innerHTML = img;
            document.getElementById('sidebarAvatar').innerHTML   = img;
        } else {
            const initial = (fullName[0] || 'M').toUpperCase();
            document.getElementById('profileAvatarLg').textContent = initial;
            document.getElementById('sidebarAvatar').textContent   = initial;
        }
    } catch (e) {
        console.warn('Profil yüklənmədi:', e);
    }
}

/* ═══════════════════════════════════════
   ROOMS
═══════════════════════════════════════ */
async function loadRooms() {
    try {
        const res = await fetch(`${API}/teacher/rooms`, { headers: authHeaders() });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) return;
        allRooms = await res.json();
        renderRooms(allRooms);
        updateStats();
        populateRoomFilter();
    } catch (e) {
        console.warn('Siniflər yüklənmədi:', e);
    }
}

function statusInfo(status) {
    switch (status) {
        case 'ACTIVE':  return { css: 'active',  label: 'Aktiv' };
        case 'CLOSED':  return { css: 'inactive', label: 'Bağlı' };
        default:        return { css: 'pending',  label: 'Hazırlanır' };
    }
}

function renderRooms(rooms) {
    const grid         = document.getElementById('roomsGrid');
    const overviewList = document.getElementById('overviewRoomsList');
    document.getElementById('roomCountBadge').textContent = rooms.length;

    if (!rooms.length) {
        grid.innerHTML = `
            <div class="empty-state" style="grid-column:1/-1">
                <svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                <h3>Hələ sinif yoxdur</h3><p>İlk sinfinizi yaradın.</p>
            </div>`;
        overviewList.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                <h3>Sinif yoxdur</h3><p>Yeni sinif yaradaraq başlayın.</p>
            </div>`;
        return;
    }

    const makeCard = (r) => {
        const st = statusInfo(r.status);
        let actionBtns = '';
        if (r.status === 'DRAFT') {
            actionBtns = `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();activateRoom('${r.id}')">Aktivləşdir</button>`;
        } else if (r.status === 'ACTIVE') {
            actionBtns = `<button class="btn btn-danger btn-sm" onclick="event.stopPropagation();closeRoom('${r.id}')">Bağla</button>`;
        }
        return `
        <div class="room-card" onclick="openRoomDetail('${r.id}')">
            <div class="room-card-top">
                <div>
                    <div class="room-name">${escHtml(r.title || '—')}</div>
                    <div class="room-subject">${escHtml(r.language || '')}</div>
                </div>
                <span class="room-status ${st.css}">${st.label}</span>
            </div>
            <div class="room-code-box">
                <div>
                    <div class="room-code-label">Sinif kodu</div>
                    <div class="room-code-value">${escHtml(r.roomCode || '—')}</div>
                </div>
                <button class="room-code-copy" title="Kopyala" onclick="event.stopPropagation(); copyCode('${r.roomCode}')">
                    <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
            </div>
            <div class="room-meta">
                <span>
                    <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                    ${r.durationMinutes || '—'} dəq
                </span>
                <span>
                    <svg viewBox="0 0 24 24"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
                    ${escHtml(r.language || '—')}
                </span>
            </div>
            <div class="room-card-actions">
                ${actionBtns}
                <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();viewRoomResults('${r.id}')">
                    <svg viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
                    Nəticələr
                </button>
            </div>
        </div>`;
    };

    grid.innerHTML = rooms.map(makeCard).join('');
    overviewList.innerHTML = `<div style="display:flex;flex-direction:column;">` +
        rooms.slice(0, 3).map(r => {
            const st = statusInfo(r.status);
            return `
            <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 0;border-bottom:1px solid var(--gray-100);">
                <div>
                    <div style="font-weight:600;font-size:14px;">${escHtml(r.title || '—')}</div>
                    <div style="font-size:12px;color:var(--gray-500);">Kod: <strong>${escHtml(r.roomCode || '')}</strong></div>
                </div>
                <span class="room-status ${st.css}">${st.label}</span>
            </div>`;
        }).join('') + `</div>`;
}

async function activateRoom(roomId) {
    try {
        const res = await fetch(`${API}/teacher/rooms/${roomId}/activate`, { method: 'PATCH', headers: authHeaders() });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) { showToast(await extractError(res), 'error'); return; }
        showToast('Sinif aktivləşdirildi!', 'success');
        loadRooms();
    } catch { showToast('Şəbəkə xətası baş verdi.', 'error'); }
}

async function closeRoom(roomId) {
    if (!confirm('Bu sinfi bağlamaq istədiyinizə əminsiniz?')) return;
    try {
        const res = await fetch(`${API}/teacher/rooms/${roomId}/close`, { method: 'PATCH', headers: authHeaders() });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) { showToast(await extractError(res), 'error'); return; }
        showToast('Sinif bağlandı.', 'info');
        loadRooms();
    } catch { showToast('Şəbəkə xətası baş verdi.', 'error'); }
}

function openCreateRoomModal() {
    questions = [];
    renderQuestions();
    ['roomName', 'roomSubject', 'examDuration', 'examCriteria', 'examRules', 'newQuestionInput'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    document.getElementById('examDate').value = '';
    openModal('createRoomModal');
}

async function createRoom() {
    const title           = document.getElementById('roomName').value.trim();
    const language        = document.getElementById('roomSubject').value.trim() || 'JAVA';
    const durationMinutes = parseInt(document.getElementById('examDuration').value);
    const criteria        = document.getElementById('examCriteria').value.trim();
    const rules           = document.getElementById('examRules').value.trim() || 'Orijinal kod yazın.';

    if (!title || !durationMinutes || !criteria) {
        showToast('Bütün məcburi sahələri doldurun.', 'error');
        return;
    }
    if (isNaN(durationMinutes) || durationMinutes < 1) {
        showToast('Müddət ən az 1 dəqiqə olmalıdır.', 'error');
        return;
    }

    const btn = document.getElementById('createRoomBtn');
    setLoading(btn, true);
    try {
        const res = await fetch(`${API}/teacher/rooms`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ title, language, rules, criteria, durationMinutes, questions: questions.length ? questions : [] })
        });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) throw new Error(await extractError(res));
        showToast('Sinif uğurla yaradıldı!', 'success');
        closeModal('createRoomModal');
        loadRooms();
    } catch (e) {
        showToast(e.message || 'Sinif yaradılmadı.', 'error');
    } finally {
        setLoading(btn, false);
    }
}

function addQuestion() {
    const input = document.getElementById('newQuestionInput');
    const text  = input.value.trim();
    if (!text) return;
    questions.push(text);
    input.value = '';
    renderQuestions();
}

function removeQuestion(idx) {
    questions.splice(idx, 1);
    renderQuestions();
}

function renderQuestions() {
    const list = document.getElementById('questionsList');
    if (!questions.length) {
        list.innerHTML = `<div style="font-size:13px;color:var(--gray-400);padding:8px 0;">Hələ sual əlavə edilməyib.</div>`;
        return;
    }
    list.innerHTML = questions.map((q, i) => `
        <div class="question-item">
            <div class="question-num">${i + 1}</div>
            <div class="question-text">${escHtml(q)}</div>
            <button class="question-remove" onclick="removeQuestion(${i})">
                <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
        </div>`).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('newQuestionInput')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addQuestion(); }
    });
});

function openRoomDetail(roomId) {
    const r = allRooms.find(r => String(r.id) === String(roomId));
    if (!r) return;
    const st = statusInfo(r.status);
    document.getElementById('detailRoomName').textContent = r.title || '—';

    let statusActions = '';
    if (r.status === 'DRAFT') {
        statusActions = `<button class="btn btn-primary btn-sm" onclick="activateRoom('${r.id}');closeModal('roomDetailModal')">Aktivləşdir</button>`;
    } else if (r.status === 'ACTIVE') {
        statusActions = `<button class="btn btn-danger btn-sm" onclick="closeRoom('${r.id}');closeModal('roomDetailModal')">Bağla</button>`;
    }

    document.getElementById('roomDetailBody').innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
            <span class="room-status ${st.css}">${st.label}</span>
            ${statusActions}
        </div>
        <div class="form-group">
            <label class="form-label">Sinif kodu</label>
            <div class="room-code-box">
                <div>
                    <div class="room-code-label">Şagirdlər bu kodu yazaraq qoşula bilər</div>
                    <div class="room-code-value">${escHtml(r.roomCode || '—')}</div>
                </div>
                <button class="room-code-copy" onclick="copyCode('${r.roomCode}')">
                    <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">Proqramlaşdırma dili</label>
                <div class="form-control" style="background:var(--gray-50);">${escHtml(r.language || '—')}</div>
            </div>
            <div class="form-group">
                <label class="form-label">Müddət</label>
                <div class="form-control" style="background:var(--gray-50);">${r.durationMinutes || '—'} dəq</div>
            </div>
        </div>
        <div class="form-group">
            <label class="form-label">Qaydalar</label>
            <div class="form-control" style="background:var(--gray-50);min-height:60px;white-space:pre-wrap;">${escHtml(r.rules || '—')}</div>
        </div>
        <div class="form-group">
            <label class="form-label">Qiymətləndirmə meyarları</label>
            <div class="form-control" style="background:var(--gray-50);min-height:60px;">${escHtml(r.criteria || '—')}</div>
        </div>`;

    document.getElementById('deleteRoomBtn').onclick = () => deleteRoom(roomId);
    openModal('roomDetailModal');
}

async function deleteRoom(roomId) {
    if (!confirm('Bu sinfi silmək istədiyinizə əminsiniz?')) return;
    try {
        const res = await fetch(`${API}/teacher/rooms/${roomId}`, { method: 'DELETE', headers: authHeaders() });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) { showToast(await extractError(res), 'error'); return; }
        showToast('Sinif silindi.', 'info');
        closeModal('roomDetailModal');
        loadRooms();
    } catch { showToast('Silmə uğursuz oldu.', 'error'); }
}

/* ═══════════════════════════════════════
   RESULTS
═══════════════════════════════════════ */
async function loadAllSubmissions() {
    try {
        if (!allRooms.length) { renderResults([]); updateStats(); return; }
        const allSubs = [];
        for (const room of allRooms) {
            try {
                const res = await fetch(`${API}/teacher/rooms/${room.id}/submissions`, { headers: authHeaders() });
                if (res.status === 401) { handle401(); return; }
                if (res.ok) {
                    const subs = await res.json();
                    subs.forEach(s => { s._roomTitle = room.title; s._roomId = room.id; });
                    allSubs.push(...subs);
                }
            } catch {}
        }
        allResults = allSubs;
        renderResults(allResults);
        updateStats();
    } catch (e) {
        console.warn('Nəticələr yüklənmədi:', e);
    }
}

async function viewRoomResults(roomId) {
    showSection('results', document.getElementById('nav-results'));
    document.getElementById('roomFilter').value = roomId;
    filterByRoom(roomId);
}

function renderResults(results) {
    const tbody = document.getElementById('resultsTableBody');
    if (!results.length) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--gray-400);">Hələ nəticə yoxdur.</td></tr>`;
        return;
    }
    tbody.innerHTML = results.map(r => {
        const score      = r.aiScore !== null && r.aiScore !== undefined ? r.aiScore : '—';
        const scoreN     = parseFloat(score);
        const scoreClass = isNaN(scoreN) ? '' : scoreN >= 70 ? 'score-high' : scoreN >= 40 ? 'score-mid' : 'score-low';
        const plagPct    = r.plagiarismScore !== null && r.plagiarismScore !== undefined ? Math.round(r.plagiarismScore) + '%' : '—';
        const date       = r.submittedAt
            ? new Date(r.submittedAt).toLocaleString('az-AZ', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' })
            : '—';
        return `
        <tr>
            <td><strong>${escHtml(r.studentName || '—')}</strong></td>
            <td>${escHtml(r._roomTitle || '—')}</td>
            <td style="color:var(--gray-500);font-size:13px;">${date}</td>
            <td><span class="score-badge ${scoreClass}">${score}${isNaN(scoreN)?'':'/100'}</span></td>
            <td style="max-width:180px;font-size:13px;color:var(--gray-700);">
                ${escHtml((r.aiFeedback || 'Gözlənilir...').slice(0, 60))}${(r.aiFeedback||'').length > 60 ? '…' : ''}
            </td>
            <td>
                ${r.redFlag
            ? `<span class="flag-badge"><svg viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>${plagPct}</span>`
            : `<span style="color:var(--gray-400);font-size:13px;">${plagPct}</span>`}
            </td>
            <td>
                <button class="btn-icon" title="Detallar"
                    data-result='${escAttr(JSON.stringify(r))}'
                    onclick="openResultDetail(JSON.parse(this.dataset.result))">
                    <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                </button>
            </td>
        </tr>`;
    }).join('');
}

function openResultDetail(r) {
    if (typeof r === 'string') r = JSON.parse(r);
    const score      = r.aiScore !== null && r.aiScore !== undefined ? r.aiScore : null;
    const scoreN     = parseFloat(score);
    const scoreClass = isNaN(scoreN) ? '' : scoreN >= 70 ? 'score-high' : scoreN >= 40 ? 'score-mid' : 'score-low';
    const plagPct    = r.plagiarismScore !== null && r.plagiarismScore !== undefined ? Math.round(r.plagiarismScore) + '%' : '—';

    const studentCode = r.codeContent || '—';
    let codeDisplay = '';
    try {
        const parsed = JSON.parse(studentCode);
        if (Array.isArray(parsed)) {
            codeDisplay = parsed.map(item =>
                `<div style="margin-bottom:16px;">
                    <div style="color:#9cdcfe;margin-bottom:6px;font-weight:600;">── Sual ${item.question} ──</div>
                    <div>${escHtml(item.code || '(boş)')}</div>
                </div>`
            ).join('');
        } else { codeDisplay = escHtml(studentCode); }
    } catch { codeDisplay = escHtml(studentCode); }

    document.getElementById('resultDetailTitle').textContent = `${r.studentName || '—'} — ${r._roomTitle || '—'}`;
    document.getElementById('resultDetailBody').innerHTML = `
        <div style="display:flex;align-items:center;gap:16px;padding:8px 0 4px;">
            <span class="score-badge ${scoreClass}" style="font-size:20px;padding:8px 16px;">
                ${score !== null ? score + '/100' : 'Gözlənilir'}
            </span>
            <div>
                <div style="font-weight:600;font-size:15px;">${escHtml(r.studentName || '—')}</div>
                <div style="font-size:13px;color:var(--gray-500);">${escHtml(r._roomTitle || '—')}</div>
            </div>
        </div>
        ${r.redFlag ? `
        <div class="form-group">
            <label class="form-label" style="color:var(--red);">⚑ Plagiat Xəbərdarlığı — ${plagPct}</label>
            <div class="form-control" style="background:#FFF5F5;color:var(--red);border-color:#FFCDD2;font-size:13px;">
                ${escHtml(r.redFlagReason || 'Şübhəli iş aşkar edildi.')}
            </div>
        </div>` : `
        <div style="font-size:13px;color:var(--gray-500);margin-bottom:12px;">
            Plagiat skoru: <strong>${plagPct}</strong> — Normal
        </div>`}
        <div class="form-group">
            <label class="form-label">AI Qiymətləndirməsi</label>
            <div class="form-control" style="background:var(--gray-50);min-height:80px;font-size:14px;line-height:1.6;">
                ${escHtml(r.aiFeedback || 'Qiymətləndirmə hələ tamamlanmayıb...')}
            </div>
        </div>
        <div class="form-group">
            <label class="form-label">Şagirdin kodu</label>
            <pre style="background:#1e1e1e;color:#d4d4d4;border-radius:8px;padding:16px;font-size:13px;overflow-x:auto;white-space:pre-wrap;max-height:300px;overflow-y:auto;line-height:1.5;">${codeDisplay}</pre>
        </div>`;

    openModal('resultDetailModal');
}

function filterResults(query) {
    const q = query.toLowerCase();
    const filtered = allResults.filter(r =>
        (r.studentName || '').toLowerCase().includes(q) ||
        (r._roomTitle  || '').toLowerCase().includes(q)
    );
    renderResults(filtered);
}

function filterByRoom(roomId) {
    if (!roomId) { renderResults(allResults); return; }
    renderResults(allResults.filter(r => String(r._roomId) === String(roomId)));
}

function populateRoomFilter() {
    const sel = document.getElementById('roomFilter');
    const cur = sel.value;
    sel.innerHTML = '<option value="">Bütün siniflər</option>';
    allRooms.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r.id;
        opt.textContent = r.title || r.roomCode;
        sel.appendChild(opt);
    });
    if (cur) sel.value = cur;
}

function updateStats() {
    document.getElementById('statRooms').textContent       = allRooms.length;
    document.getElementById('statActive').textContent      = allRooms.filter(r => r.status === 'ACTIVE').length;
    document.getElementById('statSubmissions').textContent = allResults.length;
    document.getElementById('statFlags').textContent       = allResults.filter(r => r.redFlag).length;
}

function filterGradesByRoom(roomId) {
    if (!roomId) { renderGrades(allResults); return; }
    renderGrades(allResults.filter(r => String(r._roomId) === String(roomId)));
}

function filterGradesByStudent(query) {
    const q = query.toLowerCase();
    const roomId = document.getElementById('gradesRoomFilter').value;
    let filtered = allResults.filter(r => (r.studentName || '').toLowerCase().includes(q));
    if (roomId) filtered = filtered.filter(r => String(r._roomId) === String(roomId));
    renderGrades(filtered);
}

/* ═══════════════════════════════════════
   GRADES — Qiymətlər bölməsi
═══════════════════════════════════════ */
function renderGrades(results) {
    const tbody = document.getElementById('gradesTableBody');
    if (!tbody) return;

    if (!results.length) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:40px;color:var(--gray-400);">Hələ nəticə yoxdur.</td></tr>`;
        return;
    }

    tbody.innerHTML = results.map(r => {
        const aiScore    = r.aiScore !== null && r.aiScore !== undefined ? r.aiScore : '—';
        const aiScoreN   = parseFloat(aiScore);
        const aiClass    = isNaN(aiScoreN) ? '' : aiScoreN >= 70 ? 'score-high' : aiScoreN >= 40 ? 'score-mid' : 'score-low';
        const tScore     = r.teacherScore !== null && r.teacherScore !== undefined ? r.teacherScore : '';

        return `
        <tr>
            <td>
                <div style="font-weight:600;font-size:14px;">${escHtml(r.studentName || '—')}</div>
                <div style="font-size:12px;color:var(--gray-500);">${escHtml(r._roomTitle || '—')}</div>
            </td>
            <td>
                <span class="score-badge ${aiClass}">
                    ${aiScore}${isNaN(aiScoreN) ? '' : '/100'}
                </span>
            </td>
            <td>
                <div style="display:flex;align-items:center;gap:8px;">
                    <input
                        type="number" min="0" max="100"
                        class="form-control" style="width:90px;padding:6px 10px;"
                        placeholder="0–100"
                        value="${escHtml(String(tScore))}"
                        id="tscore_${escHtml(r.sessionId)}"
                    />
                    <button class="btn btn-primary btn-sm"
                        onclick="saveTeacherScore('${escHtml(r.sessionId)}', '${escHtml(r._roomId)}')">
                        Saxla
                    </button>
                </div>
            </td>
            <td>
                <button class="btn-icon" title="Koda bax"
                    data-result='${escAttr(JSON.stringify(r))}'
                    onclick="openGradeDetail(JSON.parse(this.dataset.result))">
                    <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none">
                        <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                    </svg>
                </button>
            </td>
        </tr>`;
    }).join('');
}

async function saveTeacherScore(sessionId, roomId) {
    const input = document.getElementById(`tscore_${sessionId}`);
    const score = parseInt(input.value);

    if (isNaN(score) || score < 0 || score > 100) {
        showToast('Qiymət 0 ilə 100 arasında olmalıdır.', 'error');
        return;
    }

    try {
        const res = await fetch(`${API}/teacher/rooms/${roomId}/submissions/${sessionId}/score`, {
            method: 'PATCH',
            headers: authHeaders(),
            body: JSON.stringify({ score })
        });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) { showToast(await extractError(res), 'error'); return; }

        const entry = allResults.find(r => r.sessionId === sessionId);
        if (entry) entry.teacherScore = score;

        showToast('Qiymət saxlanıldı!', 'success');
    } catch {
        showToast('Şəbəkə xətası baş verdi.', 'error');
    }
}

function openGradeDetail(r) {
    if (typeof r === 'string') r = JSON.parse(r);

    const studentCode = r.codeContent || '—';
    let codeDisplay = '';
    try {
        const parsed = JSON.parse(studentCode);
        if (Array.isArray(parsed)) {
            codeDisplay = parsed.map(item =>
                `<div style="margin-bottom:16px;">
                    <div style="color:#9cdcfe;margin-bottom:6px;font-weight:600;">── Sual ${item.question} ──</div>
                    <div>${escHtml(item.code || '(boş)')}</div>
                </div>`
            ).join('');
        } else { codeDisplay = escHtml(studentCode); }
    } catch { codeDisplay = escHtml(studentCode); }

    const aiScore  = r.aiScore !== null && r.aiScore !== undefined ? r.aiScore : null;
    const aiScoreN = parseFloat(aiScore);
    const aiClass  = isNaN(aiScoreN) ? '' : aiScoreN >= 70 ? 'score-high' : aiScoreN >= 40 ? 'score-mid' : 'score-low';
    const tScore   = r.teacherScore !== null && r.teacherScore !== undefined ? r.teacherScore : '—';

    document.getElementById('gradeDetailTitle').textContent = `${r.studentName || '—'} — ${r._roomTitle || '—'}`;
    document.getElementById('gradeDetailBody').innerHTML = `
        <div style="display:flex;gap:16px;align-items:center;padding:8px 0 16px;flex-wrap:wrap;">
            <div style="text-align:center;">
                <div style="font-size:11px;color:var(--gray-500);margin-bottom:4px;">AI Qiyməti</div>
                <span class="score-badge ${aiClass}" style="font-size:18px;padding:8px 14px;">
                    ${aiScore !== null ? aiScore + '/100' : 'Gözlənilir'}
                </span>
            </div>
            <div style="text-align:center;">
                <div style="font-size:11px;color:var(--gray-500);margin-bottom:4px;">Müəllim Qiyməti</div>
                <span class="score-badge" style="font-size:18px;padding:8px 14px;background:var(--gray-100);color:var(--gray-700);">
                    ${tScore !== '—' ? tScore + '/100' : '—'}
                </span>
            </div>
        </div>

        <div class="form-group">
            <label class="form-label">AI Qiymətləndirməsi</label>
            <div class="form-control" style="background:var(--gray-50);min-height:60px;font-size:14px;line-height:1.6;">
                ${escHtml(r.aiFeedback || 'Qiymətləndirmə hələ tamamlanmayıb...')}
            </div>
        </div>

        <div class="form-group">
            <label class="form-label">Şagirdin kodu</label>
            <pre style="background:#1e1e1e;color:#d4d4d4;border-radius:8px;padding:16px;font-size:13px;overflow-x:auto;white-space:pre-wrap;max-height:350px;overflow-y:auto;line-height:1.5;">${codeDisplay}</pre>
        </div>`;

    openModal('gradeDetailModal');
}

/* ═══════════════════════════════════════
   PROFILE
═══════════════════════════════════════ */
async function uploadAvatar(input) {
    const file = input.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
        const res = await fetch('/api/teacher/profile/avatar', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('examai_token')}` },
            body: formData
        });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) throw new Error();
        const data = await res.json();
        const img = `<img src="${data.avatarUrl}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
        document.getElementById('profileAvatarLg').innerHTML = img;
        document.getElementById('sidebarAvatar').innerHTML   = img;
        showToast('Şəkil yükləndi!', 'success');
    } catch { showToast('Şəkil yüklənmədi.', 'error'); }
}

async function saveProfile() {
    const firstName = document.getElementById('editFirstName').value.trim();
    const lastName  = document.getElementById('editLastName').value.trim();
    const fullName  = (firstName + ' ' + lastName).trim();
    if (!fullName) { showToast('Ad boş ola bilməz.', 'error'); return; }
    try {
        const res = await fetch('/api/teacher/profile', {
            method: 'PATCH',
            headers: authHeaders(),
            body: JSON.stringify({ fullName })
        });
        if (res.status === 401) { handle401(); return; }
        if (!res.ok) throw new Error();
        showToast('Profil yeniləndi!', 'success');
        document.getElementById('sidebarName').textContent     = fullName;
        document.getElementById('profileFullName').textContent = fullName;
    } catch { showToast('Xəta baş verdi.', 'error'); }
}

/* ═══════════════════════════════════════
   HELPERS
═══════════════════════════════════════ */
function openModal(id) {
    document.getElementById(id).classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeModal(id) {
    document.getElementById(id).classList.remove('open');
    document.body.style.overflow = '';
}

document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', e => {
            if (e.target === overlay) {
                overlay.classList.remove('open');
                document.body.style.overflow = '';
            }
        });
    });
});

function copyCode(code) {
    navigator.clipboard.writeText(code).then(() => {
        showToast(`Kod kopyalandı: ${code}`, 'success');
    }).catch(() => {
        showToast('Kopyalama uğursuz oldu.', 'error');
    });
}

function setLoading(btn, state) { btn.classList.toggle('loading', state); }

function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/* ── YENİ: attribute-ə təhlükəsiz JSON yerləşdirmək üçün ── */
function escAttr(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/'/g, '&#39;')
        .replace(/\n/g, '&#10;')
        .replace(/\r/g, '&#13;');
}

function showToast(message, type = 'info') {
    const icons = {
        success: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
        error:   '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
        info:    '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>'
    };
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<svg viewBox="0 0 24 24">${icons[type]}</svg><span>${escHtml(message)}</span>`;
    document.getElementById('toastContainer').appendChild(toast);
    setTimeout(() => {
        toast.classList.add('out');
        toast.addEventListener('animationend', () => toast.remove());
    }, 3500);
}

function logout() {
    localStorage.removeItem('examai_token');
    localStorage.removeItem('examai_role');
    window.location.href = 'index.html';
}