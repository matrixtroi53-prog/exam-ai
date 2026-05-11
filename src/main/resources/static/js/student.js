/* =============================================
   student.js — ExamAI Şagird İmtahan Məntiqi
   Spring Boot API ilə əlaqə
   ============================================= */

const API = '/api';
let sessionId     = null;
let timerInterval = null;
let secondsLeft   = 0;
let submitted     = false;
let questionCount = 0;
let currentQuestion = 0;

/* ═══════════════════════════════════════
   JOIN ROOM
═══════════════════════════════════════ */
async function joinRoom() {
    const fullName = document.getElementById('joinName').value.trim();
    const roomCode = document.getElementById('joinCode').value.trim().toUpperCase().replace(/-/g, '');

    hideAlert('joinAlert');

    if (fullName.length < 2) {
        showAlert('joinAlert', 'joinAlertText', 'Ad Soyad daxil edin (minimum 2 simvol).');
        return;
    }
    if (roomCode.length < 3) {
        showAlert('joinAlert', 'joinAlertText', 'Düzgün sinif kodunu daxil edin.');
        return;
    }

    const btn = document.getElementById('joinBtn');
    setLoading(btn, true);

    try {
        const res = await fetch(`${API}/student/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentName: fullName, roomCode: formatCodeForApi(roomCode) })
        });

        const data = await res.json();

        if (!res.ok) {
            showAlert('joinAlert', 'joinAlertText', data.message || 'Sinif tapılmadı. Kodu yoxlayın.');
            return;
        }

        sessionId = data.sessionId;

        localStorage.setItem('examai_session',   sessionId);
        localStorage.setItem('examai_student',   fullName);
        localStorage.setItem('student_role',     'student');
        localStorage.setItem('examai_roomTitle', data.roomTitle  || '');
        localStorage.setItem('examai_lang',      data.language   || 'JAVA');
        localStorage.setItem('examai_duration',  data.durationMinutes || 60);
        localStorage.setItem('examai_rules',     data.rules      || '');
        localStorage.setItem('examai_criteria',  data.criteria   || '');
        localStorage.setItem('examai_questions', JSON.stringify(data.questions || []));

        startExam({
            fullName,
            roomTitle:       data.roomTitle       || '—',
            language:        data.language        || 'JAVA',
            durationMinutes: data.durationMinutes || 60,
            rules:           data.rules           || '',
            criteria:        data.criteria        || '',
            questions:       data.questions       || []
        });

    } catch (err) {
        showAlert('joinAlert', 'joinAlertText', 'Server ilə əlaqə qurmaq mümkün olmadı.');
    } finally {
        setLoading(btn, false);
    }
}

function formatCodeForApi(raw) {
    const clean = raw.replace(/-/g, '');
    if (clean.length === 6) return clean.slice(0, 3) + '-' + clean.slice(3);
    return raw;
}

function formatCode(input) {
    let val = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (val.length > 3) val = val.slice(0, 3) + '-' + val.slice(3, 6);
    input.value = val;
}

/* ═══════════════════════════════════════
   START EXAM
═══════════════════════════════════════ */
function startExam({ fullName, roomTitle, language, durationMinutes, rules, criteria, questions = [] }) {

    document.getElementById('headerRoomTitle').textContent = roomTitle;
    document.getElementById('headerLang').textContent = language;
    document.getElementById('examInfoBar').style.display = 'flex';

    const initials = fullName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    document.getElementById('studentAvatar').textContent = initials;
    document.getElementById('studentNameDisplay').textContent = fullName;
    document.getElementById('studentChip').style.display = 'flex';
    document.getElementById('btnExit').style.display = 'flex';

    document.getElementById('sideRoomTitle').textContent = roomTitle;
    document.getElementById('sideLang').textContent = language;
    document.getElementById('sideDuration').textContent = durationMinutes + ' dəqiqə';
    document.getElementById('sideRules').textContent = rules || 'Qayda təyin edilməyib.';
    document.getElementById('sideCriteria').textContent = criteria || 'Meyar təyin edilməyib.';

    const qContainer = document.getElementById('sideQuestions');
    if (qContainer) {
        if (questions.length > 0) {
            qContainer.innerHTML = questions.map((q, i) =>
                `<div class="sq-item" id="sq_${i}" onclick="goToQuestion(${i})">
                    <span class="sq-num">${i + 1}</span>
                    <span class="sq-text">${escHtml(q)}</span>
                </div>`
            ).join('');
        } else {
            qContainer.textContent = 'Sual təyin edilməyib.';
        }
    }

    questionCount = questions.length;
    currentQuestion = 0;
    buildQuestionEditors(questions, language);

    secondsLeft = durationMinutes * 60;
    startTimer();
    showPage('pg-exam');
}

/* ═══════════════════════════════════════
   SUAL REDAKTORLARİ
═══════════════════════════════════════ */
function buildQuestionEditors(questions, language) {
    const container = document.getElementById('questionsContainer');
    if (!container) return;

    if (questions.length === 0) {
        container.innerHTML = `
            <div class="q-block active" id="qblock_0">
                <div class="q-editor-wrap">
                    <textarea class="code-editor" id="codeEditor_0"
                              placeholder="// Kodunuzu buraya yazın..."
                              oninput="updateTotalCharCount()"></textarea>
                </div>
            </div>`;

        // 0-cı sual üçün də copy-paste blokla
        const ed0 = document.getElementById('codeEditor_0');
        if (ed0) disableCopyPaste(ed0);

        document.getElementById('navArea').style.display = 'none';
        return;
    }

    const placeholder = (language === 'PYTHON' || language === 'Python')
        ? '# Kodunuzu buraya yazın...'
        : '// Kodunuzu buraya yazın...';

    container.innerHTML = questions.map((q, i) => `
        <div class="q-block${i === 0 ? ' active' : ''}" id="qblock_${i}">
            <div class="q-header">
                <div class="q-badge">${i + 1}</div>
                <div class="q-title">${escHtml(q)}</div>
            </div>
            <div class="q-editor-wrap">
                <div class="q-toolbar">
                    <span class="q-char-count" id="qchar_${i}">0 simvol</span>
                    <button class="btn-clear-q" onclick="clearSingleQ(${i})" title="Bu sualı təmizlə">
                        <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                    </button>
                </div>
                <textarea class="code-editor q-editor"
                          id="codeEditor_${i}"
                          placeholder="${placeholder}"
                          oninput="updateQCharCount(${i}); updateTotalCharCount()"></textarea>
            </div>
        </div>
    `).join('');

    questions.forEach((_, i) => {
        const ed = document.getElementById(`codeEditor_${i}`);
        if (ed) {
            // Tab dəstəyi
            ed.addEventListener('keydown', e => {
                if (e.key === 'Tab') {
                    e.preventDefault();
                    const s = ed.selectionStart, en = ed.selectionEnd;
                    ed.value = ed.value.substring(0, s) + '    ' + ed.value.substring(en);
                    ed.selectionStart = ed.selectionEnd = s + 4;
                    updateQCharCount(i);
                    updateTotalCharCount();
                }

                // Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+A (seçib kopyalamağın qarşısını al) blokla
                if (e.ctrlKey && ['c', 'v', 'x', 'a'].includes(e.key.toLowerCase())) {
                    e.preventDefault();
                }
            });

            // Copy-paste blokla
            disableCopyPaste(ed);
        }
    });

    updateNavArea();
    updateSidebarHighlight();
}

/* ═══════════════════════════════════════
   COPY-PASTE BLOKLAYI — köməkçi funksiya
═══════════════════════════════════════ */
function disableCopyPaste(element) {
    // Copy, Cut, Paste hadisələrini blokla
    ['copy', 'cut', 'paste'].forEach(evt => {
        element.addEventListener(evt, e => e.preventDefault());
    });

    // Sağ klik menyusunu blokla
    element.addEventListener('contextmenu', e => e.preventDefault());
}

/* ═══════════════════════════════════════
   NAVİQASİYA
═══════════════════════════════════════ */
function goToQuestion(index) {
    if (index < 0 || index >= questionCount) return;
    const oldBlock = document.getElementById(`qblock_${currentQuestion}`);
    if (oldBlock) oldBlock.classList.remove('active');
    currentQuestion = index;
    const newBlock = document.getElementById(`qblock_${currentQuestion}`);
    if (newBlock) newBlock.classList.add('active');
    updateNavArea();
    updateSidebarHighlight();
    updateTotalCharCount();
}

function prevQuestion() { if (currentQuestion > 0) goToQuestion(currentQuestion - 1); }
function nextQuestion() { if (currentQuestion < questionCount - 1) goToQuestion(currentQuestion + 1); }

function updateNavArea() {
    const navArea = document.getElementById('navArea');
    if (!navArea || questionCount <= 0) return;
    navArea.style.display = 'flex';
    const counter = document.getElementById('qNavCounter');
    if (counter) counter.textContent = `${currentQuestion + 1} / ${questionCount}`;
    const btnPrev = document.getElementById('btnPrevQ');
    const btnNext = document.getElementById('btnNextQ');
    if (btnPrev) btnPrev.disabled = (currentQuestion === 0);
    if (btnNext) btnNext.disabled = (currentQuestion === questionCount - 1);
}

function updateSidebarHighlight() {
    document.querySelectorAll('.sq-item').forEach((el, i) => {
        el.classList.toggle('active', i === currentQuestion);
    });
}

/* ═══════════════════════════════════════
   CHAR COUNT
═══════════════════════════════════════ */
function updateQCharCount(i) {
    const ed = document.getElementById(`codeEditor_${i}`);
    const span = document.getElementById(`qchar_${i}`);
    if (ed && span) span.textContent = ed.value.length.toLocaleString('az') + ' simvol';
}

function updateTotalCharCount() {
    let total = 0;
    document.querySelectorAll('.code-editor').forEach(ed => { total += ed.value.length; });
    const el = document.getElementById('charCount');
    if (el) el.textContent = total.toLocaleString('az') + ' simvol';
}

function clearSingleQ(i) {
    if (!confirm(`${i + 1}-ci sualın cavabını silmək istədiyinizə əminsiniz?`)) return;
    const ed = document.getElementById(`codeEditor_${i}`);
    if (ed) { ed.value = ''; updateQCharCount(i); updateTotalCharCount(); }
}

/* ═══════════════════════════════════════
   COLLECT ANSWERS
═══════════════════════════════════════ */
function collectAnswers() {
    if (questionCount === 0) {
        const ed = document.getElementById('codeEditor_0');
        return ed ? ed.value.trim() : '';
    }
    const answers = [];
    for (let i = 0; i < questionCount; i++) {
        const ed = document.getElementById(`codeEditor_${i}`);
        answers.push({ question: i + 1, code: ed ? ed.value.trim() : '' });
    }
    return JSON.stringify(answers, null, 2);
}

function hasAnyContent() {
    return Array.from(document.querySelectorAll('.code-editor')).some(ed => ed.value.trim().length > 0);
}

/* ═══════════════════════════════════════
   TIMER
═══════════════════════════════════════ */
function startTimer() {
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        secondsLeft--;
        updateTimerDisplay();
        if (secondsLeft <= 0) { clearInterval(timerInterval); autoSubmit(); }
    }, 1000);
}

function updateTimerDisplay() {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    document.getElementById('timerDisplay').textContent =
        `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const badge = document.getElementById('headerTimer');
    badge.classList.remove('warning', 'danger');
    if (secondsLeft <= 60)       badge.classList.add('danger');
    else if (secondsLeft <= 300) badge.classList.add('warning');
}

/* ═══════════════════════════════════════
   SUBMIT
═══════════════════════════════════════ */
function confirmSubmit() {
    if (!hasAnyContent()) {
        showAlert('submitAlert', 'submitAlertText', 'Ən azı bir suala cavab yazın!');
        return;
    }
    document.getElementById('confirmModal').classList.add('open');
}

function closeConfirm() {
    document.getElementById('confirmModal').classList.remove('open');
}

async function submitWork() {
    if (submitted) return;
    if (!hasAnyContent()) {
        closeConfirm();
        showAlert('submitAlert', 'submitAlertText', 'Ən azı bir suala cavab yazın!');
        return;
    }

    const btn = document.getElementById('confirmBtn');
    setLoading(btn, true);

    try {
        const code = collectAnswers();
        const res = await fetch(`${API}/student/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, code })
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.message || 'Xəta baş verdi.');
        }

        submitted = true;
        clearInterval(timerInterval);
        closeConfirm();

        localStorage.removeItem('examai_session');
        localStorage.removeItem('student_role');
        localStorage.removeItem('examai_student');
        localStorage.removeItem('examai_roomTitle');
        localStorage.removeItem('examai_lang');
        localStorage.removeItem('examai_duration');
        localStorage.removeItem('examai_rules');
        localStorage.removeItem('examai_criteria');
        localStorage.removeItem('examai_questions');

        window.location.href = 'index.html';

    } catch (e) {
        closeConfirm();
        showAlert('submitAlert', 'submitAlertText', e.message || 'Xəta baş verdi. Yenidən cəhd edin.');
    } finally {
        setLoading(btn, false);
    }
}

async function autoSubmit() {
    if (submitted) return;
    submitted = true;
    const code = collectAnswers() || '// Vaxt bitdi, boş göndərildi';
    try {
        await fetch(`${API}/student/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, code })
        });
    } catch {}

    localStorage.removeItem('examai_session');
    localStorage.removeItem('student_role');
    localStorage.removeItem('examai_student');
    localStorage.removeItem('examai_roomTitle');
    localStorage.removeItem('examai_lang');
    localStorage.removeItem('examai_duration');
    localStorage.removeItem('examai_rules');
    localStorage.removeItem('examai_criteria');
    localStorage.removeItem('examai_questions');

    showPage('pg-timeup');
}

/* ═══════════════════════════════════════
   HELPERS
═══════════════════════════════════════ */
function clearCode() {
    if (!confirm('Bütün cavabları silmək istədiyinizə əminsiniz?')) return;
    document.querySelectorAll('.code-editor').forEach((ed, i) => {
        ed.value = '';
        const span = document.getElementById(`qchar_${i}`);
        if (span) span.textContent = '0 simvol';
    });
    updateTotalCharCount();
}

function confirmExit() {
    if (confirm('İmtahandan çıxmaq istədiyinizə əminsiniz? Cavablarınız saxlanılmayacaq.')) {
        clearInterval(timerInterval);
        goHome();
    }
}

function goHome() {
    localStorage.removeItem('examai_session');
    localStorage.removeItem('student_role');
    localStorage.removeItem('examai_student');
    localStorage.removeItem('examai_roomTitle');
    localStorage.removeItem('examai_lang');
    localStorage.removeItem('examai_duration');
    localStorage.removeItem('examai_rules');
    localStorage.removeItem('examai_criteria');
    localStorage.removeItem('examai_questions');
    window.location.href = 'index.html';
}

function showPage(id) {
    document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
    const el = document.getElementById(id);
    if (el) el.style.display = id === 'pg-exam' ? 'grid' : 'flex';
}

function showAlert(boxId, textId, message) {
    const box = document.getElementById(boxId);
    if (textId) document.getElementById(textId).textContent = message;
    box.classList.add('show');
    setTimeout(() => box.classList.remove('show'), 4000);
}

function hideAlert(boxId) {
    document.getElementById(boxId).classList.remove('show');
}

function setLoading(btn, state) {
    btn.classList.toggle('loading', state);
}

function escHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/* ═══════════════════════════════════════
   DOMContentLoaded
═══════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', async () => {

    document.getElementById('confirmModal').addEventListener('click', e => {
        if (e.target === document.getElementById('confirmModal')) closeConfirm();
    });

    const savedSession = localStorage.getItem('examai_session');
    const savedName    = localStorage.getItem('examai_student');

    if (savedSession && savedName) {
        sessionId = savedSession;
        try {
            const res = await fetch(`${API}/student/session/${savedSession}`);
            if (res.ok) {
                const data = await res.json();
                const savedQuestions = JSON.parse(localStorage.getItem('examai_questions') || '[]');
                startExam({
                    fullName: savedName,
                    roomTitle: data.roomTitle || '—',
                    language: data.language || '—',
                    durationMinutes: data.remainingSeconds
                        ? Math.ceil(data.remainingSeconds / 60)
                        : (data.durationMinutes || 60),
                    rules: data.rules || '',
                    criteria: data.criteria || '',
                    questions: (data.questions && data.questions.length) ? data.questions : savedQuestions
                });
                return;
            }
        } catch {}

        document.getElementById('sideRoomTitle').textContent = 'Bərpa edildi';
        document.getElementById('sideLang').textContent = '—';
        document.getElementById('sideDuration').textContent = '—';
        document.getElementById('sideRules').textContent = 'Məlumatlar yüklənə bilmədi.';
        document.getElementById('sideCriteria').textContent = '—';
        showPage('pg-exam');
    }
});