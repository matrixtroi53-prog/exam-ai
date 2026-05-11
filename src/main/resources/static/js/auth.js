/* =============================================
   auth.js — ExamAI Login / Register Logic
   Connects to Spring Boot /api/auth endpoints
   ============================================= */

const API_BASE = '/api';

// ── Role switch ──────────────────────────────
function switchRole(role) {
    const teacherSection = document.getElementById('teacherSection');
    const studentSection = document.getElementById('studentSection');
    const buttons = document.querySelectorAll('.role-btn');

    buttons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.role === role);
    });

    if (role === 'teacher') {
        teacherSection.style.display = 'block';
        studentSection.style.display = 'none';
        teacherSection.style.animation = 'none';
        requestAnimationFrame(() => {
            teacherSection.style.animation = 'fadeSlide 0.35s ease both';
        });
    } else {
        teacherSection.style.display = 'none';
        studentSection.style.display = 'block';
        studentSection.style.animation = 'none';
        requestAnimationFrame(() => {
            studentSection.style.animation = 'fadeSlide 0.35s ease both';
        });
    }

    hideAlert('alertBox');
}

// ── Teacher Login ────────────────────────────
async function handleTeacherLogin(event) {
    event.preventDefault();
    hideAlert('alertBox');

    const email    = document.getElementById('teacherEmail').value.trim();
    const password = document.getElementById('teacherPassword').value;
    let valid = true;

    if (!validateEmail(email)) {
        showFieldError('teacherEmail', 'teacherEmailErr');
        valid = false;
    } else {
        clearFieldError('teacherEmail', 'teacherEmailErr');
    }

    if (password.length < 6) {
        showFieldError('teacherPassword', 'teacherPassErr');
        valid = false;
    } else {
        clearFieldError('teacherPassword', 'teacherPassErr');
    }

    if (!valid) return;

    const btn = document.getElementById('teacherLoginBtn');
    setLoading(btn, true);

    try {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (!res.ok) {
            showAlert('alertBox', 'alertText', data.message || 'Email və ya şifrə yanlışdır.');
            return;
        }

        // Müəllim üçün token və rol saxla
        localStorage.setItem('examai_token', data.token);
        localStorage.setItem('examai_role',  'teacher');
        window.location.href = 'dashboard.html';

    } catch (err) {
        showAlert('alertBox', 'alertText', 'Server ilə əlaqə qurmaq mümkün olmadı.');
    } finally {
        setLoading(btn, false);
    }
}

// ── Student Login ────────────────────────────
async function handleStudentLogin(event) {
    event.preventDefault();
    hideAlert('alertBox');

    const studentName = document.getElementById('studentName').value.trim();
    const rawCode  = document.getElementById('studentCode').value.trim().replace(/-/g, '').toUpperCase();
    const roomCode = rawCode.length >= 6 ? rawCode.slice(0, 3) + '-' + rawCode.slice(3, 6) : rawCode;

    let valid = true;

    if (studentName.length < 2) {
        showFieldError('studentName', 'studentNameErr');
        valid = false;
    } else {
        clearFieldError('studentName', 'studentNameErr');
    }

    if (rawCode.length < 6) {
        showFieldError('studentCode', 'studentCodeErr');
        valid = false;
    } else {
        clearFieldError('studentCode', 'studentCodeErr');
    }

    if (!valid) return;

    const btn = document.getElementById('studentLoginBtn');
    setLoading(btn, true);

    try {
        const res = await fetch(`${API_BASE}/student/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ studentName, roomCode })
        });

        const data = await res.json();

        if (!res.ok) {
            showAlert('alertBox', 'alertText', data.message || 'Sinif kodu tapılmadı.');
            return;
        }

        // ✅ DÜZƏLİŞ: examai_role və examai_token-ə TOXUNMA!
        // Müəllim eyni browserdə daxil olmuş ola bilər,
        // examai_role = 'student' yazmaq müəllimi dashboard-dan atacaq.
        // Şagird üçün yalnız öz session key-lərini saxla:
        localStorage.setItem('examai_session',   data.sessionId);
        localStorage.setItem('student_role',     'student');       // ayrı key
        localStorage.setItem('examai_student',   studentName);
        localStorage.setItem('examai_roomTitle', data.roomTitle  || '');
        localStorage.setItem('examai_lang',      data.language   || 'JAVA');
        localStorage.setItem('examai_duration',  data.durationMinutes || 60);
        localStorage.setItem('examai_rules',     data.rules      || '');
        localStorage.setItem('examai_criteria',  data.criteria   || '');
        localStorage.setItem('examai_questions', JSON.stringify(data.questions || []));

        window.location.href = 'student.html';

    } catch (err) {
        showAlert('alertBox', 'alertText', 'Server ilə əlaqə qurmaq mümkün olmadı.');
    } finally {
        setLoading(btn, false);
    }
}

// ── Register ─────────────────────────────────
async function handleRegister(event) {
    event.preventDefault();
    hideAlert('regAlertBox');

    const firstName   = document.getElementById('regFirstName').value.trim();
    const lastName    = document.getElementById('regLastName').value.trim();
    const email       = document.getElementById('regEmail').value.trim();
    const password    = document.getElementById('regPassword').value;
    const teacherCode = document.getElementById('regTeacherCode').value.trim();

    if (!firstName || !lastName || !validateEmail(email) || password.length < 6 || !teacherCode) {
        showAlert('regAlertBox', 'regAlertText', 'Bütün sahələri düzgün doldurun (şifrə ≥ 6 simvol).');
        return;
    }

    const btn = document.getElementById('registerBtn');
    setLoading(btn, true);

    try {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ firstName, lastName, email, password, teacherCode })
        });

        const data = await res.json();

        if (!res.ok) {
            showAlert('regAlertBox', 'regAlertText', data.message || 'Qeydiyyat mümkün olmadı.');
            return;
        }

        localStorage.setItem('examai_token', data.token);
        localStorage.setItem('examai_role',  'teacher');
        window.location.href = 'index.html';

    } catch (err) {
        showAlert('regAlertBox', 'regAlertText', 'Server ilə əlaqə qurmaq mümkün olmadı.');
    } finally {
        setLoading(btn, false);
    }
}

// ── Modal ────────────────────────────────────
function openRegisterModal(e) {
    e.preventDefault();
    document.getElementById('registerModal').classList.add('open');
    document.body.style.overflow = 'hidden';
}

function closeRegisterModal() {
    document.getElementById('registerModal').classList.remove('open');
    document.body.style.overflow = '';
    hideAlert('regAlertBox');
    document.getElementById('registerForm').reset();
}

document.getElementById('registerModal').addEventListener('click', function (e) {
    if (e.target === this) closeRegisterModal();
});

// ── Helpers ──────────────────────────────────
function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function showFieldError(inputId, errId) {
    document.getElementById(inputId).classList.add('error');
    document.getElementById(errId).classList.add('show');
}

function clearFieldError(inputId, errId) {
    document.getElementById(inputId).classList.remove('error');
    document.getElementById(errId).classList.remove('show');
}

function showAlert(boxId, textId, message) {
    const box = document.getElementById(boxId);
    document.getElementById(textId).textContent = message;
    box.classList.add('show');
}

function hideAlert(boxId) {
    document.getElementById(boxId).classList.remove('show');
}

function setLoading(btn, state) {
    btn.classList.toggle('loading', state);
}

function togglePassword(inputId, btn) {
    const input = document.getElementById(inputId);
    const isText = input.type === 'text';
    input.type = isText ? 'password' : 'text';
    btn.querySelector('svg').innerHTML = isText
        ? '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'
        : '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>';
}

// ── Format room code: ABC123 → ABC-123 ──────
function formatRoomCode(input) {
    let val = input.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (val.length > 3) {
        val = val.slice(0, 3) + '-' + val.slice(3, 6);
    }
    input.value = val;
}

// ── Clear field errors on input ──────────────
document.querySelectorAll('.form-control').forEach(input => {
    input.addEventListener('input', () => {
        input.classList.remove('error');
        const errEl = document.getElementById(input.id + 'Err');
        if (errEl) errEl.classList.remove('show');
    });
});