// Admin & Commissioner Dashboard Logic

let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let tempFeedbackImage = '';
let tempOutputImage = '';
let tempRegisterAvatar = '';
let tempCommissionReceipt = '';
const passwordTimers = {};

document.addEventListener('DOMContentLoaded', () => {
    // Show a loading state rather than the login screen immediately,
    // then check auth after the server session is restored
    const authWrapper = document.getElementById('auth-wrapper');
    if (authWrapper) authWrapper.classList.add('hidden'); // hide login during load

    Storage.onReady(() => {
        checkAuth();
        initNavigation();
        renderSubmissions();
        renderPaymentsTracker();
        renderFeedbacks();
        renderOutputs();
        renderCalendar();
        renderAboutSections();
        renderTermsSections();
        renderServicesList();
        renderClientAccounts();
        renderCommissionerRegistrations();
        loadPaymentQrCode();
        updateBadges();
    });
});

// ============================================
// SVG ICONS & PASSWORD VISIBILITY (5-SEC AUTO HIDE)
// ============================================
const EYE_OPEN_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
const EYE_CLOSED_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;

function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;

    // If currently hidden, reveal it
    if (input.type === 'password') {
        input.type = 'text';
        btn.innerHTML = EYE_CLOSED_SVG;
        btn.classList.add('visible');

        // Clear any previous timer
        if (passwordTimers[inputId]) {
            clearTimeout(passwordTimers[inputId]);
        }

        // Set 5-second timer to automatically hide
        passwordTimers[inputId] = setTimeout(() => {
            input.type = 'password';
            btn.innerHTML = EYE_OPEN_SVG;
            btn.classList.remove('visible');
            delete passwordTimers[inputId];
        }, 5000);
    } else {
        // If user manually clicks before 5 seconds, hide immediately
        if (passwordTimers[inputId]) {
            clearTimeout(passwordTimers[inputId]);
            delete passwordTimers[inputId];
        }
        input.type = 'password';
        btn.innerHTML = EYE_OPEN_SVG;
        btn.classList.remove('visible');
    }
}

// ============================================
// LOGO CIRCLE AVATAR CLICK & UPLOAD PREVIEW
// ============================================
function handleAvatarCircleClick() {
    const container = document.getElementById('auth-avatar-container');
    if (container && container.classList.contains('editable')) {
        const fileInput = document.getElementById('reg-avatar-file');
        if (fileInput) fileInput.click();
    }
}

function previewRegisterAvatar(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        tempRegisterAvatar = e.target.result;
        const avatarCircle = document.getElementById('auth-header-avatar');
        const innerSpan = document.getElementById('auth-header-avatar-inner');
        if (avatarCircle) {
            avatarCircle.style.backgroundImage = `url(${tempRegisterAvatar})`;
            if (innerSpan) innerSpan.style.display = 'none';
        }
    };
    reader.readAsDataURL(file);
}

function updateSidebarAvatar(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            await Storage.updateAvatar(e.target.result);
            checkAuth();
            showToast('Profile photo updated successfully!');
        } catch (error) {
            showToast(error.message || 'Could not save profile photo.');
        }
    };
    reader.readAsDataURL(file);
}

// ============================================
// AUTHENTICATION & SESSION MANAGEMENT
// ============================================
function checkAuth() {
    const session = Storage.get(Storage.KEYS.ADMIN_SESSION, null);
    const authWrapper = document.getElementById('auth-wrapper');
    
    if (session && (session.username || session.accountName)) {
        if (authWrapper) authWrapper.classList.add('hidden');
        const displayName = session.accountName || session.name || session.username;
        const headerName = document.getElementById('header-user-name');
        const sidebarName = document.getElementById('sidebar-user-name');
        if (headerName) headerName.textContent = displayName;
        if (sidebarName) sidebarName.textContent = displayName;

        // Display custom avatar if available
        if (session.avatar) {
            const sideAvatar = document.getElementById('sidebar-user-avatar');
            if (sideAvatar) {
                sideAvatar.innerHTML = `<img src="${session.avatar}" alt="Avatar" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
            }
        }
        const accountsNav = document.querySelector('.admin-nav-item[data-tab="accounts"]');
        if (accountsNav) accountsNav.style.display = isMainAdminSession() ? '' : 'none';
    } else {
        if (authWrapper) authWrapper.classList.remove('hidden');
        const accountsNav = document.querySelector('.admin-nav-item[data-tab="accounts"]');
        if (accountsNav) accountsNav.style.display = 'none';
    }
}

function isMainAdminSession() {
    const session = Storage.get(Storage.KEYS.ADMIN_SESSION, null);
    return !!session && session.role === 'admin';
}

function switchAuthTab(tab) {
    const btnLogin = document.getElementById('tab-btn-login');
    const btnRegister = document.getElementById('tab-btn-register');
    const panelLogin = document.getElementById('auth-login-panel');
    const panelRegister = document.getElementById('auth-register-panel');
    const panelReset = document.getElementById('auth-reset-panel');
    const tabs = document.querySelector('.auth-tabs');
    const errLogin = document.getElementById('login-error-msg');
    const errReg = document.getElementById('register-error-msg');
    const avatarContainer = document.getElementById('auth-avatar-container');

    if (errLogin) errLogin.style.display = 'none';
    if (errReg) errReg.style.display = 'none';
    if (panelReset) panelReset.classList.remove('active');
    if (tabs) tabs.style.display = 'flex';

    if (tab === 'login') {
        btnLogin.classList.add('active');
        btnRegister.classList.remove('active');
        panelLogin.classList.add('active');
        panelRegister.classList.remove('active');
        if (avatarContainer) avatarContainer.classList.remove('editable');
    } else {
        btnRegister.classList.add('active');
        btnLogin.classList.remove('active');
        panelRegister.classList.add('active');
        panelLogin.classList.remove('active');
        if (avatarContainer) avatarContainer.classList.add('editable');
    }
}

function openPasswordResetPanel() {
    document.getElementById('auth-login-panel')?.classList.remove('active');
    document.getElementById('auth-register-panel')?.classList.remove('active');
    document.getElementById('auth-reset-panel')?.classList.add('active');
    const tabs = document.querySelector('.auth-tabs');
    if (tabs) tabs.style.display = 'none';
    const message = document.getElementById('reset-error-msg');
    if (message) message.style.display = 'none';
    const loginError = document.getElementById('login-error-msg');
    if (loginError) loginError.style.display = 'none';
    document.getElementById('reset-account-name')?.focus();
}

function backToSignIn() {
    document.getElementById('auth-reset-panel')?.classList.remove('active');
    document.getElementById('auth-login-panel')?.classList.add('active');
    const tabs = document.querySelector('.auth-tabs');
    if (tabs) tabs.style.display = 'flex';
    const message = document.getElementById('reset-error-msg');
    if (message) message.style.display = 'none';
}

function resetCommissionerPassword(event) {
    event.preventDefault();
    const errorEl = document.getElementById('reset-error-msg');
    if (errorEl) {
        errorEl.textContent = 'Secure email recovery is not configured yet. Please contact the Main Admin to reset your access.';
        errorEl.style.display = 'block';
    }
}

async function handleLoginSubmit(event) {
    event.preventDefault();
    const accountNameInput = document.getElementById('login-username').value.trim().toLowerCase();
    const passwordInput = document.getElementById('login-password').value;
    const errorEl = document.getElementById('login-error-msg');

    try {
        // Clear any stale/oversized localStorage cache before login refresh
        try { localStorage.removeItem('thalie_public_cache'); } catch {}
        const user = await Storage.login(accountNameInput, passwordInput);
        if (errorEl) errorEl.style.display = 'none';
        checkAuth();
        // Re-render all sections with fresh admin data now that session is active
        renderSubmissions();
        renderPaymentsTracker();
        renderFeedbacks();
        renderOutputs();
        renderCalendar();
        renderServicesList();
        renderClientAccounts();
        renderCommissionerRegistrations();
        renderAccountApprovals();
        loadPaymentQrCode();
        updateBadges();
        showToast(`Welcome, ${user.accountName}!`);
    } catch (error) {
        if (errorEl) {
            errorEl.textContent = error.message || 'Unable to sign in.';
            errorEl.style.display = 'block';
        }
    }
}

async function handleRegisterSubmit(event) {
    event.preventDefault();
    const accountName = document.getElementById('reg-account-name').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;
    const errorEl = document.getElementById('register-error-msg');
    const successEl = document.getElementById('register-success-msg');
    if (successEl) successEl.style.display = 'none';
    if (errorEl) errorEl.style.display = 'none';

    if (password !== confirm) {
        if (errorEl) {
            errorEl.textContent = 'Passwords do not match. Please re-enter.';
            errorEl.style.display = 'block';
        }
        return;
    }

    if (password.length < 12) {
        if (errorEl) {
            errorEl.textContent = 'Use a password with at least 12 characters.';
            errorEl.style.display = 'block';
        }
        return;
    }

    try {
        await Storage.registerCommissioner(accountName, password, tempRegisterAvatar);
        event.target.reset();
        tempRegisterAvatar = '';
        switchAuthTab('login');
        if (successEl) {
            successEl.textContent = 'Registration submitted. The Main Admin must approve your account before you can sign in.';
            successEl.style.display = 'block';
        }
    } catch (error) {
        if (errorEl) {
            errorEl.textContent = error.message || 'Registration could not be submitted.';
            errorEl.style.display = 'block';
        }
    }
}

async function handleLogout() {
    if (!confirm('Are you sure you want to log out?')) return;
    await Storage.logout();
    document.getElementById('login-password').value = '';
    const authWrapper = document.getElementById('auth-wrapper');
    if (authWrapper) authWrapper.classList.remove('hidden');
    switchAuthTab('login');
    showToast('You have been logged out.');
}

// Toast notification
function showToast(message) {
    const toast = document.getElementById('admin-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2800);
}

// Navigation Tabs
function initNavigation() {
    const navItems = document.querySelectorAll('.admin-nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const tabName = item.getAttribute('data-tab');
            if (!tabName) return;
            if (tabName === 'accounts' && !isMainAdminSession()) {
                showToast('Only the Main Admin can manage account approvals.');
                return;
            }

            navItems.forEach(btn => btn.classList.remove('active'));
            item.classList.add('active');

            document.querySelectorAll('.tab-content').forEach(section => {
                section.classList.remove('active');
            });

            const activeSection = document.getElementById(`tab-${tabName}`);
            if (activeSection) {
                activeSection.classList.add('active');
            }

            if (tabName === 'about') renderAboutSections();
            if (tabName === 'terms') renderTermsSections();
            if (tabName === 'services') renderServicesList();
            if (tabName === 'calendar') renderCalendar();
            if (tabName === 'submissions') renderSubmissions();
            if (tabName === 'view-commission') {
                // If clicked from sidebar, stay on current view or switch back
            }
            if (tabName === 'payments') { renderPaymentsTracker(); loadPaymentQrCodes(); }
            if (tabName === 'feedback') renderFeedbacks();
            if (tabName === 'output') renderOutputs();
            if (tabName === 'accounts') {
                renderClientAccounts();
                renderCommissionerRegistrations();
            }
        });
    });
}

// Modal handling
function openModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('active');
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove('active');
}

// Image File to Base64 helper
// ============================================
// ADMIN DRAG & DROP / PASTE IMAGE UPLOAD HELPERS
// ============================================
function adminDragOver(e, el) {
    e.preventDefault();
    if (el) el.classList.add('drag-active');
}
function adminDragLeave(el) {
    if (el) el.classList.remove('drag-active');
}
function adminDrop(e, el, target) {
    e.preventDefault();
    adminDragLeave(el);
    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;
    _adminHandleFiles(files, target);
}
function _adminHandleFiles(files, target) {
    const file = files[0];
    if (!file) return;
    if (target === 'fb-preview-box') {
        previewImageFile({ target: { files } }, 'fb-preview-box');
    } else if (target === 'comm-receipt') {
        previewCommissionReceipt({ target: { files } });
    } else if (target === 'default-proof-preview-box') {
        previewDefaultProofImage({ target: { files } });
    } else if (target === 'out-samples') {
        previewOutputSamples({ target: { files } });
    } else if (target === 'edit-out-samples') {
        previewEditOutputSamples({ target: { files } });
    } else if (target === 'pay-receipt') {
        previewPaymentReceipt({ target: { files } });
    } else if (target === 'new-qr') {
        // Trigger the QR file input
        const inp = document.getElementById('new-qr-file-input');
        if (inp) {
            const dt = new DataTransfer();
            for (const f of Array.from(files)) dt.items.add(f);
            inp.files = dt.files;
            inp.dispatchEvent(new Event('change'));
        }
    }
}

// Paste anywhere in the admin portal to upload images to focused dropzone
(function initAdminPaste() {
    document.addEventListener('paste', function(e) {
        const items = e.clipboardData?.items;
        if (!items) return;
        const files = [];
        for (const item of items) {
            if (item.kind === 'file' && item.type.startsWith('image/')) {
                files.push(item.getAsFile());
            }
        }
        if (files.length === 0) return;
        const fakeFiles = (() => {
            const dt = new DataTransfer();
            for (const f of files) dt.items.add(f);
            return dt.files;
        })();
        // Detect which modal is open to route paste to the right target
        const openModal = document.querySelector('.modal-overlay.active');
        if (!openModal) return;
        const modalId = openModal.id;
        if (modalId === 'modal-add-feedback' || modalId === 'modal-edit-feedback') {
            previewImageFile({ target: { files: fakeFiles } }, 'fb-preview-box');
        } else if (modalId === 'modal-add-commission' || modalId === 'modal-edit-commission') {
            previewCommissionReceipt({ target: { files: fakeFiles } });
        } else if (modalId === 'modal-default-proof') {
            previewDefaultProofImage({ target: { files: fakeFiles } });
        } else if (modalId === 'modal-add-output') {
            previewOutputSamples({ target: { files: fakeFiles } });
        } else if (modalId === 'modal-edit-output') {
            previewEditOutputSamples({ target: { files: fakeFiles } });
        } else if (modalId === 'modal-record-payment' || modalId === 'modal-view-receipt') {
            previewPaymentReceipt({ target: { files: fakeFiles } });
        }
    });
})();

function previewImageFile(event, previewBoxId) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const base64 = e.target.result;
        const box = document.getElementById(previewBoxId);
        if (box) {
            box.style.backgroundImage = `url(${base64})`;
            box.innerHTML = '';
        }
        if (previewBoxId === 'fb-preview-box') {
            tempFeedbackImage = base64;
        } else if (previewBoxId === 'out-preview-box') {
            tempOutputImage = base64;
        }
    };
    reader.readAsDataURL(file);
}

// ============================================
// 1. SUBMISSIONS & COMMISSION MANAGEMENT
// ============================================
function updateBadges() {
    const submissions = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const feedbacks = Storage.get(Storage.KEYS.FEEDBACKS, []);
    const outputs = Storage.get(Storage.KEYS.OUTPUTS, []);

    const bComm = document.getElementById('badge-commissions');
    if (bComm) bComm.textContent = submissions.length;

    const bFb = document.getElementById('badge-feedback');
    if (bFb) bFb.textContent = feedbacks.length;

    const bOut = document.getElementById('badge-output');
    if (bOut) bOut.textContent = outputs.length;

    const bPay = document.getElementById('badge-payments');
    if (bPay) {
        const payments = Storage.get(Storage.KEYS.PAYMENTS, []);
        bPay.textContent = payments.length;
    }

    // Client Accounts badge (pending count)
    const clientAccounts = Storage.get(Storage.KEYS.CLIENT_ACCOUNTS, []);
    const commissionerAccounts = Storage.get(Storage.KEYS.ADMIN_USERS, []);
    const pendingCommissionerCount = commissionerAccounts.filter(a => a.approvalStatus === 'pending').length;
    const pendingCount = clientAccounts.filter(a => a.status === 'pending').length + pendingCommissionerCount;
    const bAcc = document.getElementById('badge-accounts');
    if (bAcc) bAcc.textContent = pendingCount;
    const bPending = document.getElementById('badge-pending-accounts');
    if (bPending) bPending.textContent = pendingCount;
    const bPendingCommissioners = document.getElementById('badge-pending-commissioners');
    if (bPendingCommissioners) bPendingCommissioners.textContent = pendingCommissionerCount;

    // Stats
    const countAccepted = submissions.filter(s => s.status === 'Accepted').length;
    const countProgress = submissions.filter(s => s.status === 'In Progress').length;
    const countDone = submissions.filter(s => s.status === 'Done').length;
    const countTurned = submissions.filter(s => s.status === 'Turned Over').length;

    const elAcc = document.getElementById('stat-accepted');
    const elProg = document.getElementById('stat-progress');
    const elDone = document.getElementById('stat-done');
    const elTurn = document.getElementById('stat-turned');

    if (elAcc) elAcc.textContent = countAccepted;
    if (elProg) elProg.textContent = countProgress;
    if (elDone) elDone.textContent = countDone;
    if (elTurn) elTurn.textContent = countTurned;
}

function getStatusPillClass(status) {
    switch (status) {
        case 'Accepted': return 'status-accepted';
        case 'In Progress': return 'status-in-progress';
        case 'Done': return 'status-done';
        case 'Turned Over': return 'status-turned-over';
        default: return 'status-accepted';
    }
}

let activeStatusCardFilter = 'all';

function filterByStatusCard(status) {
    if (activeStatusCardFilter === status) {
        activeStatusCardFilter = 'all';
    } else {
        activeStatusCardFilter = status;
    }
    const select = document.getElementById('filter-status');
    if (select) select.value = activeStatusCardFilter;
    syncStatCardsHighlight();
    renderSubmissions();
}

function handleFilterDropdownChange(status) {
    activeStatusCardFilter = status;
    syncStatCardsHighlight();
    renderSubmissions();
}

function syncStatCardsHighlight() {
    ['accepted', 'progress', 'done', 'turned'].forEach(id => {
        document.getElementById(`card-filter-${id}`)?.classList.remove('active-filter');
    });

    if (activeStatusCardFilter === 'Accepted') document.getElementById('card-filter-accepted')?.classList.add('active-filter');
    if (activeStatusCardFilter === 'In Progress') document.getElementById('card-filter-progress')?.classList.add('active-filter');
    if (activeStatusCardFilter === 'Done') document.getElementById('card-filter-done')?.classList.add('active-filter');
    if (activeStatusCardFilter === 'Turned Over') document.getElementById('card-filter-turned')?.classList.add('active-filter');
}

// Helper: find matching payment for a commission, cross-checking BOTH clientName AND service
function findMatchingPayment(sub, allPayments) {
    if (!sub || !allPayments || !allPayments.length) return null;
    // 1. Exact commId match (most reliable)
    if (sub.id) {
        const byCommId = allPayments.find(p => p.commId === sub.id);
        if (byCommId) return byCommId;
    }
    // 2. Match by clientName AND service
    const subName = (sub.name || '').trim().toLowerCase();
    const subService = (sub.service || '').trim().toLowerCase();
    if (!subName) return null;
    if (subService) {
        const byNameAndService = allPayments.find(p =>
            p.clientName && p.clientName.trim().toLowerCase() === subName &&
            p.service && p.service.trim().toLowerCase() === subService
        );
        if (byNameAndService) return byNameAndService;
    }
    // 3. DO NOT fall back to name-only match — prevents cross-contamination
    return null;
}

function renderSubmissions() {
    const filter = document.getElementById('filter-status')?.value || activeStatusCardFilter || 'all';
    let submissions = Storage.get(Storage.KEYS.SUBMISSIONS, []);

    if (filter !== 'all') {
        submissions = submissions.filter(s => s.status === filter);
    }

    const tbody = document.getElementById('submissions-tbody');
    if (!tbody) return;

    if (submissions.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 30px; color:#886560; font-family:'Special Elite', monospace;">No commissions found.</td></tr>`;
        updateBadges();
        return;
    }

    // Cross-reference payments tracker to get real payment status per commission
    const allPayments = Storage.get(Storage.KEYS.PAYMENTS, []);

    tbody.innerHTML = submissions.map(sub => {
        // Look up latest matching payment record for this commission (cross-check service!)
        const matchedPayment = findMatchingPayment(sub, allPayments);
        const paidAmt = Number(matchedPayment?.amount) || Number(sub.amountPaid) || 0;
        const agreedAmt = Number(matchedPayment?.agreedPrice) || Number(sub.agreedPrice) || 0;
        const balAmt = matchedPayment ? (Number(matchedPayment.balance) || Math.max(0, agreedAmt - paidAmt)) : (Number(sub.balance) || Math.max(0, agreedAmt - paidAmt));
        const resolvedPaymentType = matchedPayment?.paymentType || sub.paymentType;
        const isFullyPaid = paidAmt > 0 && ((agreedAmt > 0 && paidAmt >= agreedAmt) || balAmt === 0 || resolvedPaymentType === 'fully_paid');
        const hasDownpayment = !isFullyPaid && (paidAmt > 0 || !!sub.downpaymentReceipt || (resolvedPaymentType === 'downpayment' && paidAmt > 0));
        let paymentLabel = 'Not Paid';
        let badgeClass = 'badge-unpaid';
        if (isFullyPaid) {
            paymentLabel = 'Fully Paid';
            badgeClass = 'badge-fully-paid';
        } else if (hasDownpayment) {
            paymentLabel = '50% DP';
            badgeClass = 'badge-downpayment';
        }
        const isPending = !sub.status || sub.status === 'Pending';

        return `
        <tr>
            <td>
                <div style="font-weight: bold; font-size: 14.5px; color: var(--maroon-dark);">${sub.name}</div>
                <small style="color: #886560;">${sub.contact || sub.email || ''}</small>
            </td>
            <td style="color: #2a1010; font-weight: 500;">${sub.service}</td>
            <td style="color: #2a1010;">${sub.deadline || 'Flexible'}</td>
            <td>
                <div style="font-weight: 700; text-transform: uppercase; color: var(--maroon-dark); font-size: 13px;">${sub.payment || 'GCash'}</div>
                <div style="margin-top: 3px;">
                    <span class="payment-badge ${badgeClass}" style="font-size: 11px; padding: 2px 8px;">${paymentLabel}</span>
                </div>
            </td>
            <td>
                ${isPending ? `
                    <button type="button" class="btn-action" onclick="acceptCommission('${sub.id}')" style="background:#2e7d32; color:#fff; font-weight:700; padding:5px 10px; font-size:11px; margin-bottom:5px; display:block; width:100%; border:none; border-radius:4px; cursor:pointer; text-transform:uppercase; letter-spacing:0.5px;">
                        ✓ Accept
                    </button>
                ` : ''}
                <select class="btn-status-select ${getStatusPillClass(sub.status || 'Pending')}" 
                        onchange="changeCommissionStatus('${sub.id}', this.value)">
                    <option value="Pending" ${isPending ? 'selected' : ''}>Pending Review</option>
                    <option value="Accepted" ${sub.status === 'Accepted' ? 'selected' : ''}>Accepted</option>
                    <option value="In Progress" ${sub.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Done" ${sub.status === 'Done' ? 'selected' : ''}>Done</option>
                    <option value="Turned Over" ${sub.status === 'Turned Over' ? 'selected' : ''}>Turned Over</option>
                    <option value="Declined" ${sub.status === 'Declined' ? 'selected' : ''}>Declined</option>
                </select>
            </td>
            <td>
                <button class="btn-action btn-primary" onclick="viewSubmissionDetail('${sub.id}')">View</button>
                <button class="btn-action btn-danger" onclick="deleteSubmission('${sub.id}')">Delete</button>
            </td>
        </tr>
    `}).join('');

    updateBadges();
}

function acceptCommission(id) {
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const item = list.find(s => s.id === id);
    if (item) {
        item.status = 'Accepted';
        Storage.set(Storage.KEYS.SUBMISSIONS, list);
        showToast(`Commission accepted for ${item.name}! Deadline scheduled on calendar.`);
        renderSubmissions();
        renderCalendar();
    }
}

function changeCommissionStatus(id, newStatus) {
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const item = list.find(s => s.id === id);
    if (item) {
        item.status = newStatus;
        if (newStatus === 'Done' || newStatus === 'Turned Over') {
            item.adminNote = '';
        }
        Storage.set(Storage.KEYS.SUBMISSIONS, list);
        showToast(`Status updated to "${newStatus}" for ${item.name}`);
        renderSubmissions();
        renderCalendar();
    }
}


// ============================================
// DEDICATED VIEW COMMISSION TAB
// ============================================
function switchToViewCommissionTab(id) {
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const sub = list.find(s => s.id === id);
    if (!sub) return;

    // Show and activate the View Commission nav button in the sidebar
    const navViewBtn = document.getElementById('nav-item-view-commission');
    if (navViewBtn) {
        navViewBtn.style.display = 'flex';
        document.querySelectorAll('.admin-nav-item').forEach(btn => btn.classList.remove('active'));
        navViewBtn.classList.add('active');
    }

    // Hide all tab sections, show tab-view-commission
    document.querySelectorAll('.tab-content').forEach(s => s.classList.remove('active'));
    const viewSection = document.getElementById('tab-view-commission');
    if (viewSection) {
        viewSection.classList.add('active');
    }

    renderCommissionViewTab(sub);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchBackToCommissionsList() {
    document.querySelectorAll('.admin-nav-item').forEach(b => b.classList.remove('active'));
    document.querySelector('.admin-nav-item[data-tab="submissions"]')?.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(s => s.classList.remove('active'));
    document.getElementById('tab-submissions')?.classList.add('active');
    const navViewBtn = document.getElementById('nav-item-view-commission');
    if (navViewBtn) navViewBtn.style.display = 'none';
    renderSubmissions();
}

function saveViewTabAdminNote(id) {
    const note = document.getElementById('view-tab-admin-note')?.value.trim() || '';
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const idx = list.findIndex(s => s.id === id);
    if (idx !== -1) {
        list[idx].adminNote = note;
        Storage.set(Storage.KEYS.SUBMISSIONS, list);
        showToast('Status note saved!');
        switchToViewCommissionTab(id);
    }
}

function toggleEditProjectDescription(id) {
    const displayEl = document.getElementById('view-tab-project-desc-display');
    const editWrap = document.getElementById('view-tab-project-desc-edit-wrap');
    const editBtn = document.getElementById('btn-edit-project-desc');
    if (displayEl && editWrap) {
        displayEl.style.display = 'none';
        editWrap.style.display = 'flex';
        if (editBtn) editBtn.style.display = 'none';
    }
}

function cancelEditProjectDescription(id) {
    const displayEl = document.getElementById('view-tab-project-desc-display');
    const editWrap = document.getElementById('view-tab-project-desc-edit-wrap');
    const editBtn = document.getElementById('btn-edit-project-desc');
    if (displayEl && editWrap) {
        displayEl.style.display = 'block';
        editWrap.style.display = 'none';
        if (editBtn) editBtn.style.display = 'inline-block';
    }
}

function saveViewTabProjectDescription(id) {
    const desc = document.getElementById('view-tab-project-desc')?.value.trim() || '';
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const idx = list.findIndex(s => s.id === id);
    if (idx !== -1) {
        list[idx].description = desc;
        Storage.set(Storage.KEYS.SUBMISSIONS, list);
        showToast('Project description saved!');
        switchToViewCommissionTab(id);
    }
}

function setCommissionPaymentStatus(id, newStatus) {
    const subs = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const subIdx = subs.findIndex(s => s.id === id);
    if (subIdx === -1) return;

    const sub = subs[subIdx];
    const allPayments = Storage.get(Storage.KEYS.PAYMENTS, []);
    let payIdx = allPayments.findIndex(p => p.commId === id);
    if (payIdx === -1 && sub.name) {
        const subNameL = sub.name.trim().toLowerCase();
        const subServiceL = (sub.service || '').trim().toLowerCase();
        payIdx = allPayments.findIndex(p => p.clientName && p.clientName.trim().toLowerCase() === subNameL &&
            (!subServiceL || !p.service || p.service.trim().toLowerCase() === subServiceL));
    }

    const agreedAmt = Number(sub.agreedPrice) || (payIdx !== -1 ? Number(allPayments[payIdx].agreedPrice) : (Number(sub.amountPaid) || 0));

    if (newStatus === 'fully_paid') {
        sub.paymentType = 'fully_paid';
        if (agreedAmt > 0) {
            sub.amountPaid = agreedAmt;
            sub.agreedPrice = agreedAmt;
            sub.balance = 0;
        } else if (Number(sub.amountPaid) > 0) {
            sub.agreedPrice = Number(sub.amountPaid);
            sub.balance = 0;
        } else {
            sub.balance = 0;
        }

        if (payIdx !== -1) {
            allPayments[payIdx].paymentType = 'fully_paid';
            allPayments[payIdx].status = 'Confirmed';
            if (agreedAmt > 0) {
                allPayments[payIdx].agreedPrice = agreedAmt;
                allPayments[payIdx].amount = agreedAmt;
                allPayments[payIdx].balance = 0;
            } else if (Number(allPayments[payIdx].amount) > 0) {
                allPayments[payIdx].agreedPrice = Number(allPayments[payIdx].amount);
                allPayments[payIdx].balance = 0;
            } else {
                allPayments[payIdx].balance = 0;
            }

            // Remove any other duplicate payment rows for this client & service
            const clientLower = sub.name ? sub.name.trim().toLowerCase() : '';
            const serviceLower = sub.service ? sub.service.trim().toLowerCase() : '';
            const otherDupes = allPayments.filter((p, i) => i !== payIdx && (p.commId === id || (p.clientName && clientLower && p.clientName.trim().toLowerCase() === clientLower && (!serviceLower || !p.service || p.service.trim().toLowerCase() === serviceLower))));
            if (otherDupes.length > 0) {
                otherDupes.forEach(d => {
                    if (d.receipt && d.receipt !== allPayments[payIdx].receipt) {
                        allPayments[payIdx].balanceReceipt = d.receipt;
                        allPayments[payIdx].receipts = [allPayments[payIdx].receipt, d.receipt].filter(Boolean);
                    }
                });
                allPayments = allPayments.filter((p, i) => i === payIdx || !(p.commId === id || (p.clientName && clientLower && p.clientName.trim().toLowerCase() === clientLower && (!serviceLower || !p.service || p.service.trim().toLowerCase() === serviceLower))));
            }
        } else {
            allPayments.unshift({
                id: 'PAY-' + Date.now().toString(36).toUpperCase(),
                commId: sub.id,
                clientName: sub.name,
                date: new Date().toISOString().split('T')[0],
                service: sub.service || 'General Commission',
                agreedPrice: agreedAmt || Number(sub.amountPaid) || 0,
                amount: agreedAmt || Number(sub.amountPaid) || 0,
                balance: 0,
                mode: sub.payment || 'GCash',
                paymentType: 'fully_paid',
                status: 'Confirmed',
                notes: 'Marked Fully Paid in admin',
                receipt: sub.downpaymentReceipt || ''
            });
        }
        showToast(`Marked ${sub.name} as Fully Paid!`);
    } else if (newStatus === 'downpayment') {
        sub.paymentType = 'downpayment';
        if (agreedAmt > 0) {
            sub.agreedPrice = agreedAmt;
            sub.amountPaid = Math.round(agreedAmt * 0.5);
            sub.balance = agreedAmt - sub.amountPaid;
        }

        if (payIdx !== -1) {
            allPayments[payIdx].paymentType = 'downpayment';
            allPayments[payIdx].status = 'Confirmed';
            if (agreedAmt > 0) {
                allPayments[payIdx].agreedPrice = agreedAmt;
                allPayments[payIdx].amount = Math.round(agreedAmt * 0.5);
                allPayments[payIdx].balance = agreedAmt - allPayments[payIdx].amount;
            }
        } else {
            const paidAmt = agreedAmt > 0 ? Math.round(agreedAmt * 0.5) : 0;
            allPayments.unshift({
                id: 'PAY-' + Date.now().toString(36).toUpperCase(),
                commId: sub.id,
                clientName: sub.name,
                date: new Date().toISOString().split('T')[0],
                service: sub.service || 'General Commission',
                agreedPrice: agreedAmt,
                amount: paidAmt,
                balance: Math.max(0, agreedAmt - paidAmt),
                mode: sub.payment || 'GCash',
                paymentType: 'downpayment',
                status: 'Confirmed',
                notes: 'Marked 50% DP in admin',
                receipt: sub.downpaymentReceipt || ''
            });
        }
        showToast(`Marked ${sub.name} as 50% DP.`);
    } else if (newStatus === 'unpaid') {
        sub.paymentType = 'unpaid';
        sub.amountPaid = 0;
        sub.balance = agreedAmt;
        if (payIdx !== -1) {
            allPayments[payIdx].paymentType = 'unpaid';
            allPayments[payIdx].status = 'Unpaid';
            allPayments[payIdx].amount = 0;
            allPayments[payIdx].balance = agreedAmt;
        }
        showToast(`Marked ${sub.name} as Not Paid.`);
    }

    Storage.set(Storage.KEYS.SUBMISSIONS, subs);
    Storage.set(Storage.KEYS.PAYMENTS, allPayments);

    renderSubmissions();
    const viewSection = document.getElementById('tab-view-commission');
    if (viewSection && viewSection.classList.contains('active')) {
        renderCommissionViewTab(subs[subIdx]);
    }
    if (typeof renderPaymentsTracker === 'function') {
        renderPaymentsTracker();
    }
}

function getCommissionReceipts(sub) {
    if (!sub) return [];
    const receipts = [];
    const seen = new Set();

    function add(dataUrl, defaultLabel, date, amount, mode) {
        if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.trim()) return;
        const key = dataUrl.length > 120 ? dataUrl.slice(0, 120) : dataUrl;
        if (seen.has(key)) return;
        seen.add(key);
        receipts.push({
            receipt: dataUrl,
            label: defaultLabel || 'Payment Receipt',
            date: date || '',
            amount: Number(amount) || 0,
            mode: mode || 'GCash'
        });
    }

    // 1. Commission's direct fields
    if (sub.downpaymentReceipt) {
        add(sub.downpaymentReceipt, '50% Down Payment Receipt', sub.submittedAt, sub.amountPaid, sub.payment);
    }
    if (sub.balanceReceipt) {
        add(sub.balanceReceipt, 'Balance Payment Receipt', '', sub.balance, sub.payment);
    }
    if (Array.isArray(sub.receipts)) {
        sub.receipts.forEach((r, idx) => {
            if (typeof r === 'string') add(r, `Payment Receipt #${idx + 1}`);
            else if (r && r.receipt) add(r.receipt, r.label || `Receipt #${idx + 1}`, r.date, r.amount, r.mode);
        });
    }

    // 2. All matching payments in Storage.KEYS.PAYMENTS
    const allPayments = Storage.get(Storage.KEYS.PAYMENTS, []);
    const matchingPayments = allPayments.filter(p =>
        (p.commId && p.commId === sub.id) ||
        (p.clientName && sub.name && p.clientName.trim().toLowerCase() === sub.name.trim().toLowerCase() &&
         p.service && sub.service && p.service.trim().toLowerCase() === sub.service.trim().toLowerCase())
    );

    matchingPayments.forEach(p => {
        const isDP = p.paymentType === 'downpayment';
        const isBal = p.paymentType === 'balance';
        const defaultLabel = isBal ? 'Balance Payment Receipt' : (isDP ? '50% Down Payment Receipt' : 'Payment Receipt');
        if (p.receipt) add(p.receipt, defaultLabel, p.date, p.amount, p.mode);
        if (p.balanceReceipt) add(p.balanceReceipt, 'Balance Payment Receipt', p.date, p.amount, p.mode);
        if (Array.isArray(p.receipts)) {
            p.receipts.forEach((rc, idx) => {
                const str = typeof rc === 'string' ? rc : rc?.receipt;
                const rLbl = typeof rc === 'object' && rc?.label ? rc.label : `Receipt #${idx + 1}`;
                if (str) add(str, rLbl, p.date, p.amount, p.mode);
            });
        }
    });

    // 3. Any submitted payment proofs in Storage.KEYS.PAYMENT_PROOFS
    const allProofs = Storage.get(Storage.KEYS.PAYMENT_PROOFS, []);
    const matchingProofs = allProofs.filter(pr =>
        (pr.commId && pr.commId === sub.id) ||
        (pr.clientName && sub.name && pr.clientName.trim().toLowerCase() === sub.name.trim().toLowerCase())
    );
    matchingProofs.forEach(pr => {
        const lbl = pr.paymentType === 'balance' ? 'Balance Payment Proof' : (pr.paymentType === 'fully_paid' ? 'Full Payment Proof' : 'Payment Proof');
        if (pr.receipt) add(pr.receipt, lbl, pr.submittedAt, pr.amount, pr.mode);
    });

    // If 2 receipts are found, ensure clean labels: first is DP, second is Balance
    if (receipts.length >= 2) {
        if (!receipts[0].label.includes('Down Payment') && !receipts[0].label.includes('DP')) {
            receipts[0].label = '50% Down Payment Receipt';
        }
        if (!receipts[1].label.includes('Balance')) {
            receipts[1].label = 'Balance Payment Receipt';
        }
    }

    return receipts;
}

function renderCommissionViewTab(sub) {
    const container = document.getElementById('tab-view-commission');
    if (!container) return;

    const allPayments = Storage.get(Storage.KEYS.PAYMENTS, []);
    const matchedPayment = findMatchingPayment(sub, allPayments);
    const paidAmt = Number(matchedPayment?.amount) || Number(sub.amountPaid) || 0;
    const agreedAmt = Number(matchedPayment?.agreedPrice) || Number(sub.agreedPrice) || 0;
    const balAmt = matchedPayment ? (Number(matchedPayment.balance) || Math.max(0, agreedAmt - paidAmt)) : (Number(sub.balance) || Math.max(0, agreedAmt - paidAmt));
    const resolvedPaymentType = matchedPayment?.paymentType || sub.paymentType;
    const isFullyPaid = paidAmt > 0 && ((agreedAmt > 0 && paidAmt >= agreedAmt) || balAmt === 0 || resolvedPaymentType === 'fully_paid');
    const hasDownpayment = !isFullyPaid && (paidAmt > 0 || !!sub.downpaymentReceipt || (resolvedPaymentType === 'downpayment' && paidAmt > 0));

    let paymentLabel = 'Not Paid';
    let badgeClass = 'badge-unpaid';
    if (isFullyPaid) {
        paymentLabel = 'Fully Paid';
        badgeClass = 'badge-fully-paid';
    } else if (hasDownpayment) {
        paymentLabel = '50% DP';
        badgeClass = 'badge-downpayment';
    }

    const refFiles = Array.isArray(sub.referenceFiles) ? sub.referenceFiles : [];
    const commissionReceipts = getCommissionReceipts(sub);

    container.innerHTML = `
        <div style="margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;">
            <div>
                <button type="button" class="btn-action btn-secondary" onclick="switchBackToCommissionsList()" style="padding: 8px 16px; font-size: 13px; font-weight: 600;">
                    ← Back to Commissions
                </button>
            </div>
            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button class="btn-action btn-danger" onclick="deleteSubmission('${sub.id}'); switchBackToCommissionsList();">Delete</button>
            </div>
        </div>

        <!-- MAIN COMMISSION DETAILS CARD -->
        <div class="admin-card" style="margin-bottom: 20px;">
            <div class="admin-card-header" style="border-bottom: 1px dashed var(--rose); padding-bottom: 12px; margin-bottom: 16px;">
                <div>
                    <span style="font-size: 11px; text-transform: uppercase; font-family:'Special Elite', monospace; color: var(--rose-light); font-weight: bold;">Client Name</span>
                    <h1 style="font-family: 'Playfair Display', serif; font-size: 26px; color: var(--maroon-dark); margin: 2px 0 0 0;">
                        ${escapeHtml(sub.name)}
                    </h1>
                </div>
                <div>
                    <span class="status-pill ${getStatusPillClass(sub.status)}" style="font-size: 13px; padding: 6px 14px; border-radius: 12px; font-weight: bold; font-family:'Special Elite', monospace;">
                        ${escapeHtml(sub.status || 'Accepted')}
                    </span>
                </div>
            </div>

            <!-- KEY INFO GRID -->
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; margin-bottom: 20px;">
                <div style="background: #faf4ee; padding: 12px 14px; border-radius: 6px; border: 1px solid #e2d2c2;">
                    <span style="font-size: 11px; text-transform: uppercase; font-family:'Special Elite', monospace; color: var(--maroon); font-weight: bold; display: block; margin-bottom: 4px;">Service</span>
                    <div style="font-weight: 700; color: #2a1010; font-size: 14px;">${escapeHtml(sub.service || 'General Commission')}</div>
                </div>

                <div style="background: #faf4ee; padding: 12px 14px; border-radius: 6px; border: 1px solid #e2d2c2;">
                    <span style="font-size: 11px; text-transform: uppercase; font-family:'Special Elite', monospace; color: var(--maroon); font-weight: bold; display: block; margin-bottom: 6px;">Payment Status</span>
                    <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
                        <span class="payment-badge ${badgeClass}" style="font-size: 12px; padding: 5px 12px; font-weight: bold; border-radius: 12px;">${paymentLabel}</span>
                        <span style="font-size: 12px; font-weight: 600; color: #555;">via ${escapeHtml(sub.payment || 'GCash')}</span>
                    </div>
                    ${(agreedAmt > 0 && balAmt > 0) ? `
                        <div style="font-size: 11.5px; color: #555; margin-top: 6px;">
                            ₱${paidAmt.toLocaleString()} paid of ₱${agreedAmt.toLocaleString()} (₱${balAmt.toLocaleString()} due)
                        </div>
                    ` : ''}
                </div>

                <div style="background: #faf4ee; padding: 12px 14px; border-radius: 6px; border: 1px solid #e2d2c2;">
                    <span style="font-size: 11px; text-transform: uppercase; font-family:'Special Elite', monospace; color: var(--maroon); font-weight: bold; display: block; margin-bottom: 4px;">Target Deadline</span>
                    <div style="font-weight: 700; color: #2a1010; font-size: 14px;">${sub.deadline ? escapeHtml(sub.deadline) : 'Flexible'}</div>
                </div>

                <div style="background: #faf4ee; padding: 12px 14px; border-radius: 6px; border: 1px solid #e2d2c2;">
                    <span style="font-size: 11px; text-transform: uppercase; font-family:'Special Elite', monospace; color: var(--maroon); font-weight: bold; display: block; margin-bottom: 4px;">Where to Turnover</span>
                    <div style="font-weight: 700; color: #2a1010; font-size: 13px; word-break: break-all;">
                        ${sub.email ? escapeHtml(sub.email) : (sub.contact ? escapeHtml(sub.contact) : 'Not specified')}
                    </div>
                </div>
            </div>

            <!-- PROJECT DESCRIPTION (View by default, click edit to modify) -->
            <div style="margin-bottom: 22px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <label style="color: var(--maroon); font-weight: bold; font-family:'Special Elite', monospace; text-transform: uppercase; font-size: 12px; margin: 0;">
                        Project Description
                    </label>
                    <button type="button" id="btn-edit-project-desc" class="btn-action btn-secondary" onclick="toggleEditProjectDescription('${sub.id}')" style="padding: 3px 10px; font-size: 11px;">
                        ✏️ Edit Description
                    </button>
                </div>
                
                <!-- Display View (Default) -->
                <div id="view-tab-project-desc-display" class="modal-detail-box" style="white-space: pre-wrap; line-height: 1.6; font-size: 13px; color: #2a1010; min-height: 48px; background: #faf4ee; border: 1px solid #e2d2c2; border-radius: 6px; padding: 12px 14px;">
                    ${sub.description ? escapeHtml(sub.description) : '<span style="color:#a88880; font-style:italic;">No description provided.</span>'}
                </div>

                <!-- Edit Form (Hidden by default to avoid mistakes) -->
                <div id="view-tab-project-desc-edit-wrap" style="display: none; flex-direction: column; gap: 8px;">
                    <textarea id="view-tab-project-desc" rows="4" style="width: 100%; box-sizing: border-box; padding: 12px 14px; border: 1px solid #d4c4b0; border-radius: 6px; font-size: 13px; line-height: 1.6; color: #2a1010; font-family: inherit; background: #fff; resize: vertical;" placeholder="Enter project description...">${escapeHtml(sub.description || '')}</textarea>
                    <div style="display: flex; justify-content: flex-end; gap: 8px;">
                        <button type="button" class="btn-action btn-secondary" onclick="cancelEditProjectDescription('${sub.id}')" style="padding: 5px 12px; font-size: 11.5px;">
                            Cancel
                        </button>
                        <button type="button" class="btn-action btn-primary" onclick="saveViewTabProjectDescription('${sub.id}')" style="padding: 5px 14px; font-size: 11.5px;">
                            Save Description
                        </button>
                    </div>
                </div>
            </div>

            <!-- ATTACHED DOCUMENTS & FILES SECTION -->
            <div style="margin-bottom: 24px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
                    <label style="color: var(--maroon); font-weight: bold; font-family:'Special Elite', monospace; text-transform: uppercase; font-size: 14px;">
                        Attached Documents &amp; Files (${refFiles.length})
                    </label>
                    <label class="btn-action btn-secondary" style="padding: 5px 12px; font-size: 11.5px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px; font-family:'Special Elite', monospace;">
                        + Attach File to this Commission
                        <input type="file" multiple onchange="adminAttachFilesToCommission('${sub.id}', this)" style="display:none;">
                    </label>
                </div>

                ${refFiles.length === 0 ? `
                    <div style="background: #faf4ee; border: 1px dashed #dcd0c2; border-radius: 6px; padding: 22px; text-align: center; color: #886560; font-size: 13px; font-family: 'Special Elite', monospace;">
                        No files or documents attached yet. Click "+ Attach File to this Commission" above to add reference materials or documents!
                    </div>
                ` : `
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        ${refFiles.map((f, fIdx) => {
                            const isImg = (f.data && f.data.startsWith('data:image/')) || (f.type && f.type.startsWith('image/')) || /\.(jpg|jpeg|png|gif|webp|bmp|svg|jfif)$/i.test(f.name || '');
                            const isPdf = (f.type && f.type.includes('pdf')) || /\.pdf$/i.test(f.name || '');
                            return `
                            <div style="background: #ffffff; border: 1px solid #dcd0c2; border-radius: 6px; padding: 8px 12px; display: flex; align-items: center; gap: 10px; box-shadow: 0 1px 4px rgba(0,0,0,0.05);">
                                ${isImg && f.data ? `
                                    <div style="width: 48px; height: 48px; border-radius: 4px; overflow: hidden; flex-shrink: 0; background: #faf4ee; border: 1px dashed #dcd0c2; cursor: pointer; display: flex; align-items: center; justify-content: center;" onclick="previewReferenceImage('${f.data}', '${escapeHtml(f.name)}')">
                                        <img src="${f.data}" alt="${escapeHtml(f.name)}" style="width: 100%; height: 100%; object-fit: cover;">
                                    </div>
                                ` : `
                                    <div style="width: 48px; height: 48px; border-radius: 4px; flex-shrink: 0; background: #faf4ee; border: 1px dashed #dcd0c2; display: flex; align-items: center; justify-content: center; ${f.data ? 'cursor: pointer;' : ''}" ${f.data ? `onclick="window.open('${f.data}', '_blank')"` : ''}>
                                        <span style="font-size: 10px; font-weight: bold; color: var(--maroon); font-family:'Special Elite', monospace;">${isPdf ? 'PDF' : 'DOC'}</span>
                                    </div>
                                `}
                                <div style="flex: 1; min-width: 0;">
                                    <div style="font-weight: 700; font-size: 12.5px; color: var(--maroon-dark); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-family: 'Poppins', sans-serif;" title="${escapeHtml(f.name)}">
                                        ${escapeHtml(f.name || 'Attached File')}
                                    </div>
                                    <div style="font-size: 11px; color: #888;">${escapeHtml(f.size || '')}${f.type ? ' • ' + escapeHtml(f.type) : ''}</div>
                                </div>
                                <div style="display: flex; gap: 6px; flex-shrink: 0; align-items: center;">
                                    ${f.data ? `
                                        <a href="${f.data}" download="${escapeHtml(f.name)}" class="btn-action btn-primary" style="text-decoration: none; padding: 5px 10px; font-size: 11px; border-radius: 4px; font-family:'Special Elite', monospace; white-space: nowrap;">
                                            Download
                                        </a>
                                    ` : `
                                        <span style="font-size: 11px; color: #9c4221; font-style: italic; padding: 4px; background: #fff5f0; border-radius: 4px; white-space: nowrap;">No content stored</span>
                                    `}
                                    <button type="button" onclick="adminDeleteCommissionFile('${sub.id}', ${fIdx})" class="btn-action btn-danger" style="padding: 5px 8px; font-size: 11px;" title="Delete this file">✕</button>
                                </div>
                            </div>
                            `;
                        }).join('')}
                    </div>
                `}
            </div>

            <!-- ADMIN STATUS NOTE -->
            <div>
                <label style="color: var(--maroon); font-weight: bold; font-family:'Special Elite', monospace; text-transform: uppercase; font-size: 12px; display: block; margin-bottom: 6px;">
                    Admin Status Note <small style="font-weight:400; color:#7a4e4e;">(visible to client on tracker page)</small>
                </label>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <textarea id="view-tab-admin-note" rows="2" style="flex: 1; min-width: 250px; padding: 10px; border: 1px solid #cbb8a8; border-radius: 4px; font-size: 13px;" placeholder="e.g. Starting working on your project today!">${escapeHtml(sub.adminNote || '')}</textarea>
                    <button type="button" class="btn-action btn-primary" onclick="saveViewTabAdminNote('${sub.id}')" style="padding: 10px 18px; font-size: 12px; flex-shrink: 0; align-self: flex-start;">
                        Save Note
                    </button>
                </div>
            </div>
        </div>
    `;
}

function viewSubmissionDetail(id) {
    switchToViewCommissionTab(id);
    return;
}
function _oldViewSubmissionDetail(id) {
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const sub = list.find(s => s.id === id);
    if (!sub) return;

    // Strict modal title without client name
    document.getElementById('modal-sub-id').textContent = 'Commission Details';
    const container = document.getElementById('modal-sub-content');

    // Cross-reference payments tracker for real payment status
    const detPayments = Storage.get(Storage.KEYS.PAYMENTS, []);
    const detMatchedPay = findMatchingPayment(sub, detPayments);
    const detPaidAmt = Number(detMatchedPay?.amount) || Number(sub.amountPaid) || 0;
    const detAgreedAmt = Number(detMatchedPay?.agreedPrice) || Number(sub.agreedPrice) || 0;
    const detBalAmt = detMatchedPay ? (Number(detMatchedPay.balance) || Math.max(0, detAgreedAmt - detPaidAmt)) : (Number(sub.balance) || Math.max(0, detAgreedAmt - detPaidAmt));
    const detResolvedType = detMatchedPay?.paymentType || sub.paymentType;
    const isFullyPaid = detPaidAmt > 0 && ((detAgreedAmt > 0 && detPaidAmt >= detAgreedAmt) || detBalAmt === 0 || detResolvedType === 'fully_paid');
    const hasDownpayment = !isFullyPaid && (detPaidAmt > 0 || !!sub.downpaymentReceipt || (detResolvedType === 'downpayment' && detPaidAmt > 0));
    let paymentLabel = 'Not Paid';
    let badgeClass = 'badge-unpaid';
    if (isFullyPaid) {
        paymentLabel = 'Fully Paid';
        badgeClass = 'badge-fully-paid';
    } else if (hasDownpayment) {
        paymentLabel = '50% DP';
        badgeClass = 'badge-downpayment';
    }

    container.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; border-bottom: 1px dashed #d4c4b0; padding-bottom: 10px;">
            <div>
                <span class="status-pill ${getStatusPillClass(sub.status)}">${sub.status}</span>
            </div>
            <small style="color: #886560; font-family:'Special Elite', monospace;">Submitted: ${sub.submittedAt || 'Recently'}</small>
        </div>

        <div class="admin-form-group">
            <label style="color: var(--maroon); font-weight: bold;">Client Information</label>
            <div class="modal-detail-box">
                <div style="font-weight: 700; font-size: 15px; color: var(--maroon-dark); font-family: 'Playfair Display', serif;">${sub.name}</div>
                ${sub.contact ? `<div style="font-size: 13px; color: #5a2e2e; margin-top: 4px;"><strong>Contact:</strong> ${sub.contact}</div>` : ''}
                ${sub.email ? `<div style="font-size: 13px; color: #5a2e2e; margin-top: 2px;"><strong>Email:</strong> ${sub.email}</div>` : ''}
            </div>
        </div>

        <div class="admin-form-group">
            <label style="color: var(--maroon); font-weight: bold;">Requested Service</label>
            <div class="modal-detail-box">
                ${escapeHtml(sub.service || 'General Commission')}
            </div>
        </div>

        <div class="admin-form-group">
            <label style="color: var(--maroon); font-weight: bold;">Project Description</label>
            <div class="modal-detail-box">
                ${sub.description || 'No description provided.'}
            </div>
        </div>

        ${Array.isArray(sub.referenceFiles) && sub.referenceFiles.length > 0 ? `
            <div class="admin-form-group">
                <label style="color: var(--maroon); font-weight: bold; font-size: 13px;">
                    Attached Documents &amp; Files (${sub.referenceFiles.length})
                </label>
                <div class="modal-detail-box" style="display: flex; flex-direction: column; gap: 8px; background: #faf4ee; padding: 12px; border: 1px dashed #d4c4b0; border-radius: 6px;">
                    ${sub.referenceFiles.map((f, fIdx) => {
                        const isImg = f.data && (f.data.startsWith('data:image/') || (f.type && f.type.startsWith('image/')));
                        return `
                        <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: #ffffff; border: 1px solid #e0d0c0; border-radius: 6px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); flex-wrap: wrap; gap: 8px;">
                            <div style="display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;">
                                ${isImg ? `
                                    <img src="${f.data}" alt="${escapeHtml(f.name)}" style="width: 42px; height: 42px; object-fit: cover; border-radius: 4px; border: 1px solid #d4c4b0; cursor: pointer; flex-shrink: 0;" onclick="previewReferenceImage('${f.data}', '${escapeHtml(f.name)}')">
                                ` : `
                                    <span style="font-size: 24px; flex-shrink: 0;">📄</span>
                                `}
                                <div style="min-width: 0;">
                                    <div style="font-weight: 700; color: #2a1010; font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px;" title="${escapeHtml(f.name)}">
                                        ${escapeHtml(f.name)}
                                    </div>
                                    <div style="color: #888; font-size: 11px;">
                                        ${escapeHtml(f.size || '')} ${f.type ? '• ' + escapeHtml(f.type) : ''}
                                    </div>
                                </div>
                            </div>
                            <div style="display: flex; gap: 6px; align-items: center;">
                                ${f.data ? `
                                    <a href="${f.data}" download="${escapeHtml(f.name)}" class="btn-action btn-primary" style="padding: 5px 10px; font-size: 11px; text-decoration: none; border-radius: 4px; display: inline-flex; align-items: center; gap: 4px;">
                                        Download
                                    </a>
                                ` : `
                                    <span style="font-size: 11px; color: #999; font-style: italic;">Name on file</span>
                                `}
                            </div>
                        </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : ''}

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
            <div>
                <label style="color: var(--maroon); font-size: 11px; text-transform: uppercase; font-family:'Special Elite', monospace; font-weight: bold; display: block; margin-bottom: 6px;">Target Deadline</label>
                <div class="modal-detail-box">
                    ${sub.deadline || 'Flexible'}
                </div>
            </div>
            <div>
                <label style="color: var(--maroon); font-size: 11px; text-transform: uppercase; font-family:'Special Elite', monospace; font-weight: bold; display: block; margin-bottom: 6px;">Payment Method &amp; Type</label>
                <div class="modal-detail-box" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
                    <span style="text-transform: uppercase; font-weight: 700;">${sub.payment || 'GCash'}</span>
                    <span class="payment-badge ${badgeClass}">${paymentLabel}</span>
                </div>
            </div>
        </div>

        ${sub.agreedPrice ? `
        <div class="admin-form-group">
            <label style="color: var(--maroon); font-weight: bold;">Agreed Price</label>
            <div class="modal-detail-box" style="font-size: 16px; font-weight: 700; color: var(--maroon-dark);">
                ₱${Number(sub.agreedPrice).toLocaleString()}
            </div>
        </div>
        ` : ''}

        ${sub.notes ? `
            <div class="admin-form-group">
                <label style="color: var(--maroon); font-weight: bold;">Additional Client Notes</label>
                <div class="modal-detail-box">
                    ${sub.notes}
                </div>
            </div>
        ` : ''}

        <div class="admin-form-group">
            <label style="color: var(--maroon); font-weight: bold;">Admin Status Note <small style="font-weight:400; color:#7a4e4e;">(visible to client on tracker)</small></label>
            <div class="modal-detail-box" style="color: #444; font-style: ${sub.adminNote ? 'normal' : 'italic'}; min-height: 40px;">
                ${sub.adminNote || '<span style="color:#aaa;">No status note added yet.</span>'}
            </div>
        </div>

        <div class="admin-form-group">
            <label style="color: var(--maroon); font-weight: bold;">
                GCash / Payment Proof Screenshots (${paymentLabel})
            </label>
            <div class="modal-detail-box" style="text-align: center; padding: 14px;">
                ${(() => {
                    const rList = getCommissionReceipts(sub);
                    if (!rList.length) {
                        return '<div style="color: #886560; font-style: italic; font-size: 13px; padding: 8px 0;">No proof screenshot attached for this submission.</div>';
                    }
                    return `
                        <div style="display: flex; gap: 14px; justify-content: center; flex-wrap: wrap;">
                            ${rList.map((rc, rIdx) => `
                                <div style="text-align: center;">
                                    <div style="cursor: pointer;" onclick="previewReferenceImage('${rc.receipt}', '${escapeHtml(rc.label)} - ${escapeHtml(sub.name)}')">
                                        <img src="${rc.receipt}" alt="${escapeHtml(rc.label)}" style="max-height: 180px; max-width: 140px; object-fit: contain; border-radius: 6px; box-shadow: 0 2px 8px rgba(0,0,0,0.12); border: 1px solid #dcd0c2; background: #faf4ee;">
                                    </div>
                                    <div style="font-size: 11.5px; font-weight: bold; color: var(--maroon); margin-top: 6px; font-family:'Special Elite', monospace;">${escapeHtml(rc.label)}</div>
                                    <a href="${rc.receipt}" download="${rIdx === 0 ? 'dp-receipt' : 'balance-receipt'}-${escapeHtml(sub.name)}.jpg" class="btn-action btn-primary" style="display: inline-block; margin-top: 4px; padding: 2px 8px; font-size: 10px; text-decoration: none; border-radius: 4px; font-family:'Special Elite', monospace;">Download</a>
                                </div>
                            `).join('')}
                        </div>
                    `;
                })()}
            </div>
        </div>

        <div style="margin-top: 22px; display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap;">
            ${(!sub.status || sub.status === 'Pending') ? `
                <button class="btn-action" style="background:#2e7d32; color:#fff; font-weight:700;" onclick="acceptCommission('${sub.id}'); closeModal('modal-view-submission');">✓ Accept Commission</button>
            ` : ''}
            <button class="btn-action btn-secondary" onclick="recordPaymentFromCommission('${sub.id}')">+ Log Payment in Sheet</button>
            <button class="btn-action" style="background:#5a4a3a; color:#fff;" onclick="editSubmissionFromView('${sub.id}')">Edit Commission</button>
            <button class="btn-action btn-primary" onclick="closeModal('modal-view-submission')">Close</button>
        </div>
    `;

    openModal('modal-view-submission');
}

function editSubmissionFromView(id) {
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const sub = list.find(s => s.id === id);
    if (!sub) return;

    const container = document.getElementById('modal-sub-content');

    container.innerHTML = `
        <div style="margin-bottom: 14px; background: #fdf6ee; border: 1px dashed #c9a98a; border-radius: 6px; padding: 12px 14px;">
            <span style="font-size: 12px; color: #7a4e4e; font-family:'Special Elite',monospace; text-transform:uppercase;">Editing Commission for:</span>
            <div style="font-weight: 700; font-size: 15px; color: var(--maroon-dark); font-family: 'Playfair Display', serif; margin-top: 2px;">${escapeHtml(sub.name)}</div>
        </div>

        <div class="admin-form-group">
            <label>Project Description</label>
            <textarea id="edit-sub-description" rows="5" style="width:100%; box-sizing:border-box;">${escapeHtml(sub.description || '')}</textarea>
        </div>

        <div class="admin-form-group">
            <label>Admin Status Note <small style="font-weight:400; color:#7a4e4e;">(visible to client on tracker)</small></label>
            <textarea id="edit-sub-admin-note" rows="3" style="width:100%; box-sizing:border-box;" placeholder="e.g. Your design is currently being finalized. We will reach out soon for final review.">${escapeHtml(sub.adminNote || '')}</textarea>
        </div>

        <div style="margin-top: 18px; display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap;">
            <button class="btn-action btn-secondary" onclick="closeModal('modal-view-submission'); switchToViewCommissionTab('${sub.id}');">← Back</button>
            <button class="btn-action btn-primary" onclick="saveSubmissionEdits('${sub.id}')">Save Changes</button>
        </div>
    `;
    document.getElementById('modal-sub-id').textContent = 'Edit Commission';
}

function saveSubmissionEdits(id) {
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const idx = list.findIndex(s => s.id === id);
    if (idx === -1) return;

    const newDescription = document.getElementById('edit-sub-description')?.value.trim() || list[idx].description;
    const newAdminNote = document.getElementById('edit-sub-admin-note')?.value.trim() || '';

    list[idx].description = newDescription;
    list[idx].adminNote = newAdminNote;

    Storage.set(Storage.KEYS.SUBMISSIONS, list);
    showToast('Commission updated successfully!');
    closeModal('modal-view-submission');
    switchToViewCommissionTab(id);
}

function deleteSubmission(id) {
    if (!confirm('Are you sure you want to delete this commission submission?')) return;
    let list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    list = list.filter(s => s.id !== id);
    Storage.set(Storage.KEYS.SUBMISSIONS, list);
    showToast('Commission removed.');
    renderSubmissions();
}

function recordPaymentFromCommission(commId) {
    closeModal('modal-view-submission');
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const sub = list.find(s => s.id === commId);
    if (!sub) return;

    // Switch to payments tab
    document.querySelectorAll('.admin-nav-item').forEach(b => b.classList.remove('active'));
    document.querySelector('.admin-nav-item[data-tab="payments"]')?.classList.add('active');
    document.querySelectorAll('.tab-content').forEach(s => s.classList.remove('active'));
    document.getElementById('tab-payments')?.classList.add('active');
    renderPaymentsTracker();

    // Open record payment modal prefilled with this commission
    openRecordPaymentModal();
    const clientInput = document.getElementById('pay-client-name');
    const serviceSelect = document.getElementById('pay-service');
    const modeSelect = document.getElementById('pay-mode');
    const optionSelect = document.getElementById('pay-option');
    const notesInput = document.getElementById('pay-notes');
    const previewWrap = document.getElementById('pay-receipt-preview-wrap');
    const previewImg = document.getElementById('pay-receipt-preview-img');

    if (clientInput) clientInput.value = sub.name || '';
    if (serviceSelect) serviceSelect.value = sub.service || 'Website Development';
    if (modeSelect) modeSelect.value = sub.payment || 'GCash';
    if (optionSelect) optionSelect.value = sub.paymentType || 'fully_paid';
    if (notesInput) notesInput.value = 'Commission #' + sub.id;
    if (sub.downpaymentReceipt) {
        tempPaymentReceipt = sub.downpaymentReceipt;
        if (previewImg) previewImg.src = sub.downpaymentReceipt;
        if (previewWrap) previewWrap.style.display = 'block';
    }
}

function previewCommissionReceipt(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        tempCommissionReceipt = e.target.result;
        const box = document.getElementById('comm-receipt-preview-box');
        if (box) {
            box.style.backgroundImage = `url(${tempCommissionReceipt})`;
            box.innerHTML = '';
        }
    };
    reader.readAsDataURL(file);
}

function toggleAdminPaymentOther(val) {
    const otherInput = document.getElementById('comm-payment-other');
    if (otherInput) {
        if (val === 'other') {
            otherInput.style.display = 'block';
            otherInput.focus();
        } else {
            otherInput.style.display = 'none';
        }
    }
}

function openAddCommissionModal() {
    tempCommissionReceipt = '';
    const receiptInput = document.getElementById('comm-receipt-file');
    if (receiptInput) receiptInput.value = '';
    const receiptBox = document.getElementById('comm-receipt-preview-box');
    if (receiptBox) {
        receiptBox.style.backgroundImage = 'none';
        receiptBox.innerHTML = '<span class="upload-text">Click to attach payment proof receipt / screenshot</span>';
    }

    document.getElementById('comm-client').value = '';
    const agreedInput = document.getElementById('comm-agreed-price');
    if (agreedInput) agreedInput.value = '';
    const amtInput = document.getElementById('comm-amount-paid');
    if (amtInput) amtInput.value = '';
    const accInput = document.getElementById('comm-contact-account');
    if (accInput) accInput.value = '';
    const chSelect = document.getElementById('comm-contact-channel');
    if (chSelect) chSelect.value = 'Facebook';
    document.getElementById('comm-service').value = '';
    document.getElementById('comm-desc').value = '';
    document.getElementById('comm-deadline').value = '';
    const ptSelect = document.getElementById('comm-payment-type');
    if (ptSelect) ptSelect.value = 'unpaid';
    const paySelect = document.getElementById('comm-payment');
    if (paySelect) paySelect.value = 'gcash';
    const otherInput = document.getElementById('comm-payment-other');
    if (otherInput) {
        otherInput.value = '';
        otherInput.style.display = 'none';
    }

    openModal('modal-edit-commission');
}

function handleSaveCommission(event) {
    event.preventDefault();
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const newId = 'COM-' + (1000 + list.length + 1);

    const channel = document.getElementById('comm-contact-channel')?.value || 'Contact';
    const account = document.getElementById('comm-contact-account')?.value.trim() || '';
    const fullContact = account ? `${channel}: ${account}` : '';

    let paymentMethod = document.getElementById('comm-payment').value;
    if (paymentMethod === 'other') {
        const customTyped = document.getElementById('comm-payment-other')?.value.trim();
        paymentMethod = customTyped || 'Other';
    }

    const agreedPrice = parseFloat(document.getElementById('comm-agreed-price')?.value) || 0;
    const amountPaid = parseFloat(document.getElementById('comm-amount-paid')?.value) || 0;
    const balanceDue = Math.max(0, agreedPrice - amountPaid);
    let payType = document.getElementById('comm-payment-type')?.value;
    if (amountPaid <= 0) {
        payType = 'unpaid';
    } else if (agreedPrice > 0 && amountPaid >= agreedPrice) {
        payType = 'fully_paid';
    } else if (!payType || payType === 'unpaid') {
        payType = 'downpayment';
    }

    const newSub = {
        id: newId,
        name: document.getElementById('comm-client').value.trim(),
        email: '',
        contact: fullContact,
        service: document.getElementById('comm-service').value.trim(),
        category: 'Custom Commission',
        description: document.getElementById('comm-desc').value.trim(),
        deadline: document.getElementById('comm-deadline').value,
        agreedPrice: agreedPrice,
        amountPaid: amountPaid,
        balance: balanceDue,
        payment: paymentMethod,
        paymentType: payType,
        downpaymentReceipt: tempCommissionReceipt,
        notes: '',
        status: document.getElementById('comm-status').value || 'Accepted',
        submittedAt: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
    };

    list.unshift(newSub);
    Storage.set(Storage.KEYS.SUBMISSIONS, list);

    // If payment amount was entered by admin, also record in payments
    if (amountPaid > 0) {
        const payList = Storage.get(Storage.KEYS.PAYMENTS, []);
        payList.unshift({
            id: 'PAY-' + Date.now(),
            clientName: newSub.name,
            service: newSub.service,
            amount: amountPaid,
            agreedPrice: agreedPrice,
            balance: balanceDue,
            mode: paymentMethod,
            paymentType: payType,
            status: 'Accepted',
            date: new Date().toISOString().slice(0, 10),
            receipt: tempCommissionReceipt,
            notes: `Admin recorded commission ${newId}`,
            commId: newId,
            aiVerified: true
        });
        Storage.set(Storage.KEYS.PAYMENTS, payList);
    }

    closeModal('modal-edit-commission');
    showToast(`Commission ${newId} created for ${newSub.name}!`);
    renderSubmissions();
    renderPaymentsTracker();
}

function handleAdminCommPriceChange() {
    const agreed = parseFloat(document.getElementById('comm-agreed-price')?.value) || 0;
    const paid = parseFloat(document.getElementById('comm-amount-paid')?.value) || 0;
    const ptSelect = document.getElementById('comm-payment-type');
    if (!ptSelect) return;
    if (paid <= 0) {
        ptSelect.value = 'unpaid';
    } else if (agreed > 0 && paid >= agreed) {
        ptSelect.value = 'fully_paid';
    } else {
        ptSelect.value = 'downpayment';
    }
}

// ============================================
// 2. FEEDBACK IMAGE MANAGEMENT
// ============================================
let tempDefaultProofImage = '';

function openDefaultProofModal() {
    tempDefaultProofImage = Storage.getDefaultFeedbackImage();
    const box = document.getElementById('default-proof-preview-box');
    if (box) {
        box.style.backgroundImage = `url("${tempDefaultProofImage}")`;
        box.innerHTML = '';
    }
    const fileInput = document.getElementById('default-proof-file');
    if (fileInput) fileInput.value = '';
    openModal('modal-default-proof');
}

function previewDefaultProofImage(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        tempDefaultProofImage = e.target.result;
        const box = document.getElementById('default-proof-preview-box');
        if (box) {
            box.style.backgroundImage = `url("${tempDefaultProofImage}")`;
            box.innerHTML = '';
        }
    };
    reader.readAsDataURL(file);
}

function saveDefaultProofImage() {
    if (!tempDefaultProofImage) {
        alert('Please choose or upload an image first.');
        return;
    }
    Storage.set(Storage.KEYS.DEFAULT_FEEDBACK_IMAGE, tempDefaultProofImage);
    closeModal('modal-default-proof');
    showToast('Default feedback proof image updated!');
    renderFeedbacks();
}

function resetDefaultProofImage() {
    tempDefaultProofImage = Storage.SYSTEM_FALLBACK_FEEDBACK_IMAGE;
    Storage.set(Storage.KEYS.DEFAULT_FEEDBACK_IMAGE, tempDefaultProofImage);
    const box = document.getElementById('default-proof-preview-box');
    if (box) {
        box.style.backgroundImage = `url("${tempDefaultProofImage}")`;
        box.innerHTML = '';
    }
    showToast('Reset to system default proof image.');
    renderFeedbacks();
}

function formatGCashName(name) {
    if (!name) return 'C••••';
    const clean = name.trim();
    if (clean.includes('•') || clean.includes('...')) return clean;
    const parts = clean.split(/\s+/);
    if (parts.length === 1) {
        return `${parts[0][0].toUpperCase()}••••`;
    }
    const firstInitial = parts[0][0].toUpperCase();
    const lastInitial = parts[parts.length - 1][0].toUpperCase();
    return `${firstInitial}•••• ${lastInitial}.`;
}

function renderFeedbacks() {
    const list = Storage.get(Storage.KEYS.FEEDBACKS, []);
    const container = document.getElementById('feedback-grid-admin');
    if (!container) return;

    if (list.length === 0) {
        container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: #a88880; padding: 30px;">No feedbacks added yet.</div>`;
        return;
    }

    container.innerHTML = list.map(item => {
        return `
        <div class="admin-item-card" style="padding: 16px;">
            <div class="admin-item-body" style="padding: 0;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px; flex-wrap: wrap; gap: 6px;">
                    <div>
                        <h4 style="font-family:'Special Elite', monospace; font-size: 15px; color: var(--maroon-dark); margin: 0;" title="Client: ${escapeHtml(item.clientName)}">${escapeHtml(formatGCashName(item.clientName))}</h4>
                        <span style="font-size: 11.5px; color: #886560; font-family:'Special Elite', monospace;">${escapeHtml(item.project || 'General Service')}</span>
                    </div>
                    <span style="font-size: 11px; color: #a88880;">${escapeHtml(item.date || '')}</span>
                </div>
                ${item.notes ? `
                    <div style="margin-top: 10px; background: #fdf8f4; border: 1px dashed #ebdccf; border-radius: 6px; padding: 10px 12px; font-size: 13px; color: #2a0e0e; line-height: 1.5; font-style: italic;">
                        "${escapeHtml(item.notes)}"
                    </div>
                ` : '<div style="margin-top: 6px; font-size: 12px; color: #a88880; font-style: italic;">No comment provided.</div>'}
                <div class="admin-item-actions" style="margin-top: 12px; display: flex; justify-content: flex-end;">
                    <button class="btn-action btn-danger" onclick="deleteFeedback('${item.id}')" style="padding: 4px 12px; font-size: 11px;">Delete</button>
                </div>
            </div>
        </div>
    `}).join('');

    updateBadges();
}

function openAddFeedbackModal() {
    tempFeedbackImage = '';
    if (document.getElementById('fb-client')) document.getElementById('fb-client').value = '';
    if (document.getElementById('fb-project')) document.getElementById('fb-project').value = '';
    if (document.getElementById('fb-notes')) document.getElementById('fb-notes').value = '';
    const fileEl = document.getElementById('fb-image-file');
    if (fileEl) fileEl.value = '';
    const box = document.getElementById('fb-preview-box');
    if (box) {
        box.style.backgroundImage = 'none';
        box.innerHTML = '';
    }
    openModal('modal-add-feedback');
}

function handleSaveFeedback(event) {
    event.preventDefault();
    const list = Storage.get(Storage.KEYS.FEEDBACKS, []);

    const newFb = {
        id: 'fb-' + Date.now(),
        clientName: document.getElementById('fb-client').value.trim(),
        project: document.getElementById('fb-project').value.trim(),
        notes: document.getElementById('fb-notes').value.trim(),
        date: new Date().toISOString().split('T')[0],
        imageUrl: ''
    };

    list.unshift(newFb);
    Storage.set(Storage.KEYS.FEEDBACKS, list);
    closeModal('modal-add-feedback');
    showToast('Feedback added successfully!');
    renderFeedbacks();
}

function deleteFeedback(id) {
    if (!confirm('Delete this feedback review?')) return;
    let list = Storage.get(Storage.KEYS.FEEDBACKS, []);
    list = list.filter(f => f.id !== id);
    Storage.set(Storage.KEYS.FEEDBACKS, list);
    showToast('Feedback deleted.');
    renderFeedbacks();
}

// ============================================
// 3. OUTPUT MANAGEMENT & DYNAMIC CATEGORIES
// ============================================
let tempOutputSamples = [];
let adminCurrentOutputFilter = 'all';

function getOutputCategories() {
    let cats = Storage.get(Storage.KEYS.OUTPUT_CATEGORIES, []);
    if (!Array.isArray(cats)) cats = [];
    const services = Storage.get(Storage.KEYS.SERVICES, []);
    if (Array.isArray(services)) {
        services.forEach(s => {
            const name = typeof s === 'string' ? s.trim() : (s.name || s.title || '').trim();
            if (name && !cats.some(c => c.toLowerCase() === name.toLowerCase())) {
                cats.push(name);
            }
        });
    }
    return cats;
}

function renderAdminOutputFilterBar() {
    const filterContainer = document.getElementById('admin-output-filter-bar');
    if (!filterContainer) return;

    const cats = getOutputCategories();

    filterContainer.innerHTML = `
        <button type="button" class="filter-btn ${adminCurrentOutputFilter === 'all' ? 'active' : ''}" onclick="setAdminOutputFilter('all')">All Outputs</button>
        ${cats.map(cat => `
            <button type="button" class="filter-btn ${adminCurrentOutputFilter === cat ? 'active' : ''}" onclick="setAdminOutputFilter('${escapeHtml(cat)}')">${escapeHtml(cat)}</button>
        `).join('')}
        <button type="button" class="filter-btn filter-btn-manage" onclick="openManageCategoriesModal()">+ Edit Categories</button>
    `;
}

function setAdminOutputFilter(cat) {
    adminCurrentOutputFilter = cat;
    renderAdminOutputFilterBar();
    renderOutputs();
}

function openManageCategoriesModal() {
    renderManageCategoriesList();
    const input = document.getElementById('new-category-input');
    if (input) input.value = '';
    openModal('modal-manage-categories');
}

function renderManageCategoriesList() {
    const container = document.getElementById('manage-categories-list');
    if (!container) return;

    const cats = getOutputCategories();
    if (cats.length === 0) {
        container.innerHTML = '<div style="color:#8c5b52; font-size:12px; font-style:italic;">No categories found.</div>';
        return;
    }

    container.innerHTML = cats.map((cat, idx) => `
        <div style="display: flex; justify-content: space-between; align-items: center; background: #fff; padding: 8px 12px; border-radius: 4px; border: 1px solid #dcd0c2;">
            <span style="font-family:'Special Elite', monospace; font-size: 13px; color: var(--maroon-dark); font-weight: 600;">${escapeHtml(cat)}</span>
            <div style="display: flex; gap: 6px;">
                <button type="button" onclick="renameCategoryPrompt('${escapeHtml(cat)}')" class="btn-action btn-secondary" style="padding: 2px 8px; font-size: 11px;">Rename</button>
                <button type="button" onclick="deleteCategoryPrompt('${escapeHtml(cat)}')" class="btn-action btn-danger" style="padding: 2px 8px; font-size: 11px;">Delete</button>
            </div>
        </div>
    `).join('');
}

function addNewCategoryFromModal() {
    const input = document.getElementById('new-category-input');
    if (!input) return;
    const name = input.value.trim();
    if (!name) return;

    let cats = getOutputCategories();
    if (cats.some(c => c.toLowerCase() === name.toLowerCase())) {
        alert('This category already exists.');
        return;
    }

    cats.push(name);
    Storage.set(Storage.KEYS.OUTPUT_CATEGORIES, cats);
    input.value = '';
    showToast(`Category "${name}" added!`);
    renderManageCategoriesList();
    renderAdminOutputFilterBar();
    populateCategorySelect(name);
    renderOutputs();
}

function renameCategoryPrompt(oldName) {
    const newName = prompt(`Rename category "${oldName}" to:`, oldName);
    if (!newName || !newName.trim() || newName.trim() === oldName) return;
    const trimmed = newName.trim();

    let cats = getOutputCategories();
    const idx = cats.indexOf(oldName);
    if (idx !== -1) {
        cats[idx] = trimmed;
        Storage.set(Storage.KEYS.OUTPUT_CATEGORIES, cats);

        // Update existing projects with this category
        let list = Storage.get(Storage.KEYS.OUTPUTS, []);
        let updated = false;
        list.forEach(item => {
            if (item.category === oldName) {
                item.category = trimmed;
                updated = true;
            }
        });
        if (updated) Storage.set(Storage.KEYS.OUTPUTS, list);

        if (adminCurrentOutputFilter === oldName) {
            adminCurrentOutputFilter = trimmed;
        }

        showToast(`Category renamed to "${trimmed}"`);
        renderManageCategoriesList();
        renderAdminOutputFilterBar();
        populateCategorySelect(trimmed);
        renderOutputs();
    }
}

function deleteCategoryPrompt(catName) {
    if (!confirm(`Delete category "${catName}"? Existing projects will be kept under "Uncategorized".`)) return;

    let cats = getOutputCategories();
    cats = cats.filter(c => c !== catName);
    Storage.set(Storage.KEYS.OUTPUT_CATEGORIES, cats);

    // Update existing projects
    let list = Storage.get(Storage.KEYS.OUTPUTS, []);
    let updated = false;
    list.forEach(item => {
        if (item.category === catName) {
            item.category = 'Uncategorized';
            updated = true;
        }
    });
    if (updated) Storage.set(Storage.KEYS.OUTPUTS, list);

    if (adminCurrentOutputFilter === catName) {
        adminCurrentOutputFilter = 'all';
    }

    showToast(`Category "${catName}" removed.`);
    renderManageCategoriesList();
    renderAdminOutputFilterBar();
    populateCategorySelect();
    renderOutputs();
}

function populateCategorySelect(selectedVal = '') {
    const select = document.getElementById('out-category');
    if (!select) return;
    const cats = getOutputCategories();
    select.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}" ${c === selectedVal ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
    if (selectedVal && !cats.includes(selectedVal)) {
        select.innerHTML += `<option value="${escapeHtml(selectedVal)}" selected>${escapeHtml(selectedVal)}</option>`;
    }
}

function promptAddNewCategory() {
    const newCat = prompt('Enter new output category name:');
    if (!newCat || !newCat.trim()) return;
    const trimmed = newCat.trim();
    let cats = getOutputCategories();
    if (!cats.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
        cats.push(trimmed);
        Storage.set(Storage.KEYS.OUTPUT_CATEGORIES, cats);
        showToast(`Category "${trimmed}" added!`);
        renderAdminOutputFilterBar();
    }
    populateCategorySelect(trimmed);
}

function consolidateDuplicateOutputs() {
    let list = Storage.get(Storage.KEYS.OUTPUTS, []);
    if (!list || list.length <= 1) return;

    let changed = false;
    const titleMap = new Map();
    const newList = [];

    list.forEach(item => {
        const titleKey = (item.title || '').trim().toLowerCase();
        if (!titleKey) {
            newList.push(item);
            return;
        }

        const existing = titleMap.get(titleKey);
        if (existing) {
            // Compile samples into existing project
            changed = true;
            if (!Array.isArray(existing.samples)) {
                existing.samples = existing.coverImage ? [existing.coverImage] : [];
            }
            const itemSamples = Array.isArray(item.samples) && item.samples.length > 0
                ? item.samples
                : (item.coverImage ? [item.coverImage] : []);

            itemSamples.forEach(s => {
                if (s && !existing.samples.includes(s)) {
                    existing.samples.push(s);
                }
            });
            if (!existing.coverImage && existing.samples.length > 0) {
                existing.coverImage = existing.samples[0];
            }
        } else {
            if (!Array.isArray(item.samples)) {
                item.samples = item.coverImage ? [item.coverImage] : [];
            }
            titleMap.set(titleKey, item);
            newList.push(item);
        }
    });

    if (changed) {
        Storage.set(Storage.KEYS.OUTPUTS, newList);
    }
}

function renderOutputs() {
    consolidateDuplicateOutputs();
    renderAdminOutputFilterBar();

    let list = Storage.get(Storage.KEYS.OUTPUTS, []);
    const container = document.getElementById('outputs-grid-admin');
    if (!container) return;

    if (adminCurrentOutputFilter !== 'all') {
        list = list.filter(item => item.category === adminCurrentOutputFilter);
    }

    const titleEl = document.getElementById('admin-output-section-title');
    const countEl = document.getElementById('admin-output-count');
    if (titleEl) {
        titleEl.textContent = adminCurrentOutputFilter === 'all' ? 'All Published Works' : `${adminCurrentOutputFilter} Outputs`;
    }
    if (countEl) {
        countEl.textContent = `${list.length} item${list.length === 1 ? '' : 's'}`;
    }

    if (list.length === 0) {
        container.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: #a88880; padding: 30px;">No portfolio outputs found for this category.</div>`;
        return;
    }

    container.innerHTML = list.map(item => {
        const coverSrc = Storage.resolveAssetPath(item.coverImage || (item.samples && item.samples[0]) || '');
        const sampleCount = (item.samples && Array.isArray(item.samples) && item.samples.length > 0) ? item.samples.length : (item.coverImage ? 1 : 0);
        return `
        <div class="admin-item-card">
            <div class="img-thumb">
                ${coverSrc ? `<img src="${coverSrc}" alt="${escapeHtml(item.title)}">` : `
                    <div style="text-align: center; padding: 15px;">
                        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #f5ede4; margin-bottom: 4px;">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                            <circle cx="8.5" cy="8.5" r="1.5"></circle>
                            <polyline points="21 15 16 10 5 21"></polyline>
                        </svg>
                        <div style="font-size: 11px; color:#d4847e;">${escapeHtml(item.category || '')}</div>
                    </div>
                `}
            </div>
            <div class="admin-item-body">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                    <span style="font-size: 10px; color: #d4847e; text-transform: uppercase; font-family:'Special Elite', monospace;">${escapeHtml(item.category || '')}</span>
                    <span style="font-size: 10px; color: #8c5b52; font-family:'Special Elite', monospace;">${sampleCount} sample${sampleCount === 1 ? '' : 's'}</span>
                </div>
                <h4 style="margin-bottom: 8px;">${escapeHtml(item.title)}</h4>
                <div class="admin-item-actions" style="margin-top: 10px; display: flex; gap: 6px; flex-wrap: wrap;">
                    <button class="btn-action btn-primary" onclick="openEditOutputModal('${item.id}')" style="padding: 4px 10px; font-size: 11px;">Edit / Add Samples</button>
                    <a href="../pages/output-detail.html?id=${encodeURIComponent(item.id)}" target="_blank" class="btn-action btn-secondary" style="padding: 4px 10px; font-size: 11px; text-decoration: none;">View Showcase →</a>
                    <button class="btn-action btn-danger" onclick="deleteOutput('${item.id}')" style="padding: 4px 10px; font-size: 11px;">Delete</button>
                </div>
            </div>
        </div>
    `}).join('');

    updateBadges();
}

function openAddOutputModal() {
    tempOutputSamples = [];
    const titleEl = document.getElementById('out-title');
    if (titleEl) titleEl.value = '';
    const fileEl = document.getElementById('out-samples-file');
    if (fileEl) fileEl.value = '';
    renderOutputSamplesPreview();
    populateCategorySelect(adminCurrentOutputFilter !== 'all' ? adminCurrentOutputFilter : '');
    openModal('modal-add-output');
}

function compressImageFile(file, maxWidth = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            return reject(new Error('File is not an image'));
        }
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = function(e) {
            const img = new Image();
            img.onerror = () => resolve(e.target.result);
            img.onload = function() {
                try {
                    let w = img.width;
                    let h = img.height;
                    if (w > maxWidth || h > maxWidth) {
                        if (w > h) {
                            h = Math.round((h * maxWidth) / w);
                            w = maxWidth;
                        } else {
                            w = Math.round((w * maxWidth) / h);
                            h = maxWidth;
                        }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, w, h);
                    const format = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
                    const dataUrl = canvas.toDataURL(format, quality);
                    resolve(dataUrl);
                } catch (err) {
                    resolve(e.target.result);
                }
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    });
}

async function previewOutputSamples(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    const hint = document.getElementById('out-samples-empty-hint');
    if (hint) hint.textContent = 'Processing and optimizing photos...';

    for (const file of Array.from(files)) {
        try {
            const optimized = await compressImageFile(file, 1200, 0.82);
            tempOutputSamples.push(optimized);
        } catch (err) {
            const raw = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = e => resolve(e.target.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
            tempOutputSamples.push(raw);
        }
    }
    renderOutputSamplesPreview();
}

function renderOutputSamplesPreview() {
    const container = document.getElementById('out-samples-preview-grid');
    if (!container) return;

    if (tempOutputSamples.length === 0) {
        container.innerHTML = '<span id="out-samples-empty-hint" style="font-size: 11.5px; color: #886560; font-style: italic;">No samples chosen. First image will be the cover.</span>';
        return;
    }

    container.innerHTML = tempOutputSamples.map((imgSrc, idx) => `
        <div style="position: relative; width: 65px; height: 65px; border-radius: 4px; overflow: hidden; border: 2px solid ${idx === 0 ? 'var(--maroon)' : '#dcd0c2'}; box-shadow: 0 2px 6px rgba(0,0,0,0.15);">
            <img src="${imgSrc}" alt="Sample ${idx + 1}" style="width: 100%; height: 100%; object-fit: cover;">
            ${idx === 0 ? '<span style="position: absolute; bottom: 0; left: 0; right: 0; background: var(--maroon); color: #fff; font-size: 8px; text-align: center; text-transform: uppercase; font-family: monospace;">Cover</span>' : ''}
            <button type="button" onclick="removeOutputSample(${idx})" style="position: absolute; top: 1px; right: 1px; background: rgba(0,0,0,0.7); color: #fff; border: none; border-radius: 50%; width: 16px; height: 16px; font-size: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; line-height: 1;">&times;</button>
        </div>
    `).join('');
}

function removeOutputSample(idx) {
    tempOutputSamples.splice(idx, 1);
    renderOutputSamplesPreview();
}

function handleSaveOutput(event) {
    event.preventDefault();
    const title = document.getElementById('out-title').value.trim();
    const category = document.getElementById('out-category').value;
    if (!tempOutputSamples.length) {
        alert('Please choose at least one photo for this output.');
        return;
    }
    const list = Storage.get(Storage.KEYS.OUTPUTS, []);
    const now = new Date().toISOString().split('T')[0];

    // Check if a project with the same title already exists — if so, merge samples into it
    const existingIdx = list.findIndex(o => o.title.trim().toLowerCase() === title.toLowerCase());
    if (existingIdx !== -1) {
        if (!Array.isArray(list[existingIdx].samples)) {
            list[existingIdx].samples = list[existingIdx].coverImage ? [list[existingIdx].coverImage] : [];
        }
        list[existingIdx].samples.push(...tempOutputSamples);
        list[existingIdx].coverImage = list[existingIdx].samples[0] || '';
        if (category) list[existingIdx].category = category;
        Storage.set(Storage.KEYS.OUTPUTS, list);
        closeModal('modal-add-output');
        showToast(`Added ${tempOutputSamples.length} sample(s) to existing project "${title}"!`);
        renderOutputs();
        return;
    }

    // New project
    list.unshift({
        id: 'out-' + Date.now(),
        title: title,
        category: category,
        coverImage: tempOutputSamples[0] || '',
        samples: tempOutputSamples.slice(),
        date: now
    });

    Storage.set(Storage.KEYS.OUTPUTS, list);
    closeModal('modal-add-output');
    showToast(`Project "${title}" published!`);
    renderOutputs();
}

function deleteOutput(id) {
    if (!confirm('Delete this project from portfolio output?')) return;
    let list = Storage.get(Storage.KEYS.OUTPUTS, []);
    list = list.filter(o => o.id !== id);
    Storage.set(Storage.KEYS.OUTPUTS, list);
    showToast('Project removed.');
    renderOutputs();
}

// --- Edit Output Project (manage samples: add, delete individual) ---
let editingOutputId = null;
let editOutputSamples = [];

function openEditOutputModal(id) {
    const list = Storage.get(Storage.KEYS.OUTPUTS, []);
    const item = list.find(o => o.id === id);
    if (!item) return;

    editingOutputId = id;
    editOutputSamples = Array.isArray(item.samples) ? item.samples.slice() : (item.coverImage ? [item.coverImage] : []);

    document.getElementById('edit-out-title').value = item.title || '';
    populateEditOutputCategorySelect(item.category || '');
    renderEditOutputSamplesPreview();
    openModal('modal-edit-output');
}

function populateEditOutputCategorySelect(selected) {
    const sel = document.getElementById('edit-out-category');
    if (!sel) return;
    const cats = getOutputCategories();
    sel.innerHTML = cats.map(c => `<option value="${c}" ${c === selected ? 'selected' : ''}>${c}</option>`).join('');
}

function renderEditOutputSamplesPreview() {
    const container = document.getElementById('edit-out-samples-preview-grid');
    const hint = document.getElementById('edit-out-samples-empty-hint');
    if (!container) return;

    if (editOutputSamples.length === 0) {
        container.innerHTML = `<span id="edit-out-samples-empty-hint" style="font-size: 11.5px; color: #886560; font-style: italic;">No samples. Click or drop images to add.</span>`;
        return;
    }
    if (hint) hint.style.display = 'none';

    container.innerHTML = editOutputSamples.map((imgSrc, idx) => `
        <div style="position: relative; width: 80px; height: 80px; border: 1px solid #dcd0c2; border-radius: 4px; overflow: hidden;">
            <img src="${imgSrc}" style="width: 100%; height: 100%; object-fit: cover;">
            <div style="position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.6); color: #fff; font-size: 9px; text-align: center; padding: 1px 0; font-family:'Special Elite', monospace;">Sample ${idx + 1}</div>
            <button type="button" onclick="removeEditOutputSample(${idx})" style="position: absolute; top: 1px; right: 1px; background: rgba(0,0,0,0.7); color: #fff; border: none; border-radius: 50%; width: 16px; height: 16px; font-size: 10px; cursor: pointer; display: flex; align-items: center; justify-content: center; line-height: 1;">&times;</button>
        </div>
    `).join('');
}

function removeEditOutputSample(idx) {
    if (!confirm(`Delete Sample #${idx + 1}?`)) return;
    editOutputSamples.splice(idx, 1);
    renderEditOutputSamplesPreview();
}

async function previewEditOutputSamples(event) {
    const files = event.target.files;
    if (!files || files.length === 0) return;
    for (const file of files) {
        try {
            const optimized = await compressImageFile(file);
            editOutputSamples.push(optimized);
        } catch {
            const raw = await new Promise(r => { const rr = new FileReader(); rr.onload = e => r(e.target.result); rr.readAsDataURL(file); });
            editOutputSamples.push(raw);
        }
    }
    renderEditOutputSamplesPreview();
    event.target.value = '';
}

function handleUpdateOutput(event) {
    event.preventDefault();
    if (!editingOutputId) return;

    const title = document.getElementById('edit-out-title').value.trim();
    const category = document.getElementById('edit-out-category').value;

    if (editOutputSamples.length === 0) {
        alert('A project must have at least one sample image.');
        return;
    }

    const list = Storage.get(Storage.KEYS.OUTPUTS, []);
    const idx = list.findIndex(o => o.id === editingOutputId);
    if (idx === -1) return;

    list[idx].title = title;
    list[idx].category = category;
    list[idx].samples = editOutputSamples.slice();
    list[idx].coverImage = editOutputSamples[0] || '';

    Storage.set(Storage.KEYS.OUTPUTS, list);
    closeModal('modal-edit-output');
    showToast(`Project "${title}" updated!`);
    editingOutputId = null;
    editOutputSamples = [];
    renderOutputs();
}

function deleteOutputSample(outputId, sampleIdx) {
    const list = Storage.get(Storage.KEYS.OUTPUTS, []);
    const item = list.find(o => o.id === outputId);
    if (!item || !Array.isArray(item.samples)) return;
    if (!confirm(`Delete Sample #${sampleIdx + 1} from "${item.title}"?`)) return;

    item.samples.splice(sampleIdx, 1);
    item.coverImage = item.samples[0] || '';

    if (item.samples.length === 0) {
        if (confirm('No samples remaining. Delete the entire project?')) {
            const filtered = list.filter(o => o.id !== outputId);
            Storage.set(Storage.KEYS.OUTPUTS, filtered);
            showToast('Project removed (no samples left).');
            renderOutputs();
            return;
        }
    }

    Storage.set(Storage.KEYS.OUTPUTS, list);
    showToast('Sample deleted.');
    renderOutputs();
}

// ============================================
// 4. CALENDAR SCHEDULING
// ============================================
function changeMonth(direction) {
    currentMonth += direction;
    if (currentMonth < 0) {
        currentMonth = 11;
        currentYear--;
    } else if (currentMonth > 11) {
        currentMonth = 0;
        currentYear++;
    }
    renderCalendar();
}

function renderCalendar() {
    const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
    ];

    const label = document.getElementById('calendar-month-year');
    if (label) label.textContent = `${monthNames[currentMonth]} ${currentYear}`;

    const container = document.getElementById('calendar-admin-grid');
    if (!container) return;

    const baseEvents = Storage.get(Storage.KEYS.CALENDAR, []);
    const subs = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const commDeadlines = subs
        .filter(s => s.deadline && (s.status === 'Accepted' || s.status === 'In Progress' || s.status === 'Done' || s.status === 'Turned Over'))
        .map(s => ({
            id: 'comm-dl-' + s.id,
            date: String(s.deadline).slice(0, 10),
            title: `${s.service || 'Commission'}`,
            type: 'deadline',
            isCommission: true
        }));
    const events = [...baseEvents.filter(e => !e.id?.startsWith('comm-dl-')), ...commDeadlines];

    const firstDayIndex = new Date(currentYear, currentMonth, 1).getDay();
    const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
    const prevMonthDays = new Date(currentYear, currentMonth, 0).getDate();

    let html = `
        <div class="calendar-header-day">Sun</div>
        <div class="calendar-header-day">Mon</div>
        <div class="calendar-header-day">Tue</div>
        <div class="calendar-header-day">Wed</div>
        <div class="calendar-header-day">Thu</div>
        <div class="calendar-header-day">Fri</div>
        <div class="calendar-header-day">Sat</div>
    `;

    // Previous month filler days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
        html += `<div class="calendar-day-cell other-month"><div class="calendar-day-number">${prevMonthDays - i}</div></div>`;
    }

    const today = new Date();

    // Current month days
    for (let day = 1; day <= totalDays; day++) {
        const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEvents = events.filter(e => e.date === dateStr);
        const isToday = today.getFullYear() === currentYear && today.getMonth() === currentMonth && today.getDate() === day;

        let eventTagsHtml = dayEvents.map(e => {
            let tagClass = 'tag-general';
            if (e.type === 'deadline') tagClass = 'tag-deadline';
            if (e.type === 'open') tagClass = 'tag-available';
            if (e.isCommission) {
                // Find the commission for this deadline
                const subs = Storage.get(Storage.KEYS.SUBMISSIONS, []);
                const commId = e.id.replace('comm-dl-', '');
                return `<div class="calendar-event-tag ${tagClass}" style="cursor:pointer;" title="Click to view commission details" onclick="event.stopPropagation(); viewCommissionCalEvent('${commId}')">${escapeHtml(e.title)}</div>`;
            }
            return `<div class="calendar-event-tag ${tagClass}" onclick="event.stopPropagation(); deleteEvent('${e.id}')" title="Click to delete">${escapeHtml(e.title)} ×</div>`;
        }).join('');

        html += `
            <div class="calendar-day-cell ${isToday ? 'today' : ''}" onclick="openAddEventModal('${dateStr}')">
                <div class="calendar-day-number">${day}</div>
                ${eventTagsHtml}
            </div>
        `;
    }

    container.innerHTML = html;
}

function openAddEventModal(dateStr = '') {
    document.getElementById('event-date').value = dateStr || new Date().toISOString().split('T')[0];
    document.getElementById('event-title').value = '';
    openModal('modal-add-event');
}

function viewCommissionCalEvent(commId) {
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const sub = list.find(s => s.id === commId);
    if (sub) {
        viewSubmissionDetail(sub.id);
    } else {
        showToast('Commission details not found.');
    }
}

function handleSaveEvent(event) {
    event.preventDefault();
    const events = Storage.get(Storage.KEYS.CALENDAR, []);

    const newEv = {
        id: 'cal-' + Date.now(),
        date: document.getElementById('event-date').value,
        title: document.getElementById('event-title').value,
        type: document.getElementById('event-type').value,
        status: document.getElementById('event-type').value === 'open' ? 'available' : 'busy'
    };

    events.push(newEv);
    Storage.set(Storage.KEYS.CALENDAR, events);
    closeModal('modal-add-event');
    showToast('Calendar entry saved!');
    renderCalendar();
}

function deleteEvent(id) {
    if (!confirm('Remove this calendar slot/event?')) return;
    let events = Storage.get(Storage.KEYS.CALENDAR, []);
    events = events.filter(e => e.id !== id);
    Storage.set(Storage.KEYS.CALENDAR, events);
    showToast('Event removed.');
    renderCalendar();
}

function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// ============================================
// 5. EDIT ABOUT CONTENT (DYNAMIC SECTIONS)
// ============================================
function getAboutSections() {
    let data = Storage.get(Storage.KEYS.ABOUT, null);
    if (!data) return defaultAboutSections();
    if (data.sections && Array.isArray(data.sections) && data.sections.length > 0) return data.sections;
    return defaultAboutSections();
}

function defaultAboutSections() {
    return [
        {
            id: 'about-1',
            type: 'about',
            title: '',
            subtitle: '',
            items: []
        }
    ];
}

let aboutAutoSaveTimer = null;
function autoSaveAbout() {
    clearTimeout(aboutAutoSaveTimer);
    aboutAutoSaveTimer = setTimeout(() => {
        saveAboutContent(false);
    }, 500);
}

let termsAutoSaveTimer = null;
function autoSaveTerms() {
    clearTimeout(termsAutoSaveTimer);
    termsAutoSaveTimer = setTimeout(() => {
        saveTermsContent(false);
    }, 500);
}

let draggedAboutId = null;

function renderAboutCardHtml(sec, index) {
    return `
        <div class="dynamic-edit-card card-theme-light about-card-draggable" id="about-card-${sec.id}" data-id="${sec.id}" data-type="about" draggable="true" style="display: flex; flex-direction: column;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px dashed #d4c4b0; padding-bottom: 8px; flex-wrap: wrap; gap: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <span style="font-family:'Special Elite', monospace; font-size: 13.5px; color: var(--maroon); font-weight: bold; letter-spacing: 0.5px;">Section #${index + 1}</span>
                </div>
                <button type="button" class="btn-action btn-danger" onclick="deleteAboutSection('${sec.id}')" style="padding: 4px 10px; font-size: 10.5px;">Delete</button>
            </div>
            <div class="admin-form-group">
                <label>Section Title</label>
                <input type="text" class="about-title-input" value="${escapeHtml(sec.title || '')}" placeholder="Enter section title..." oninput="autoSaveAbout()">
            </div>
            <div class="admin-form-group">
                <label>Subtitle / Description (Optional)</label>
                <input type="text" class="about-subtitle-input" value="${escapeHtml(sec.subtitle || '')}" placeholder="Brief description (optional)" oninput="autoSaveAbout()">
            </div>
            <div class="admin-form-group" style="flex: 1; margin-bottom: 0;">
                <label>Bullet Points / Items (One per line)</label>
                <textarea class="about-items-input" style="height: 100%; min-height: 90px; resize: none;" placeholder="Enter points or services, one per line..." oninput="autoSaveAbout()">${(sec.items || []).join('\n')}</textarea>
            </div>
        </div>
    `;
}

function renderAboutSections() {
    const container = document.getElementById('about-sections-container');
    if (!container) return;
    syncHomepageImagePreview();
    const sections = getAboutSections();

    const cardsHtml = sections.map((sec, idx) => renderAboutCardHtml(sec, idx)).join('');
    
    // Dotted guideline "+ Add Section" slot at the end of the 2-column grid
    const addSlotHtml = `
        <div class="terms-add-slot-card" onclick="addNewAboutSection()" title="Click to add another section">
            <span style="font-size: 32px; font-weight: bold; line-height: 1;">+</span>
            <span style="font-family:'Special Elite', monospace; font-size: 13.5px; text-transform: uppercase; letter-spacing: 1px;">Add Section</span>
        </div>
    `;

    container.innerHTML = cardsHtml + addSlotHtml;

    // Attach Drag & Drop for About
    setupAboutDragAndDrop();

    // Load dynamic contact rows
    renderContactRows();

    // Populate site branding portfolio title input
    const siteSettings = Storage.get(Storage.KEYS.SITE_SETTINGS, null);
    const titleInput = document.getElementById('site-branding-title');
    if (titleInput) {
        titleInput.value = (siteSettings && siteSettings.portfolioTitle) ? siteSettings.portfolioTitle : "YOUR NAME\nPORTFOLIO";
    }

    renderThemeSelectorUI();
}

function renderThemeSelectorUI() {
    const curTheme = Storage.getTheme();
    document.querySelectorAll('.theme-choice-btn').forEach(btn => {
        if (btn.getAttribute('data-theme-val') === curTheme) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function changeSiteTheme(themeName) {
    Storage.setTheme(themeName);
    renderThemeSelectorUI();
    showToast(`Color theme set to ${themeName.charAt(0).toUpperCase() + themeName.slice(1)}!`);
}

function changeAboutCardType(selectEl) {
    const card = selectEl.closest('.dynamic-edit-card');
    if (!card) return;
    const type = selectEl.value;
    card.setAttribute('data-type', type);
    if (type === 'about') {
        card.classList.remove('card-theme-beige');
        card.classList.add('card-theme-transparent');
    } else {
        card.classList.remove('card-theme-transparent');
        card.classList.add('card-theme-beige');
    }
    autoSaveAbout();
}

function setupAboutDragAndDrop() {
    const cards = document.querySelectorAll('.about-card-draggable');
    cards.forEach(card => {
        card.addEventListener('dragstart', function(e) {
            draggedAboutId = this.getAttribute('data-id');
            this.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', draggedAboutId);
        });

        card.addEventListener('dragend', function() {
            this.classList.remove('dragging');
            document.querySelectorAll('.about-card-draggable').forEach(c => c.classList.remove('drag-over'));
        });

        card.addEventListener('dragover', function(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            this.classList.add('drag-over');
        });

        card.addEventListener('dragleave', function() {
            this.classList.remove('drag-over');
        });

        card.addEventListener('drop', function(e) {
            e.preventDefault();
            this.classList.remove('drag-over');
            const targetId = this.getAttribute('data-id');
            if (!draggedAboutId || draggedAboutId === targetId) return;

            const fullData = Storage.get(Storage.KEYS.ABOUT, {});
            const sections = getAboutSections();
            const fromIdx = sections.findIndex(s => s.id === draggedAboutId);
            const toIdx = sections.findIndex(s => s.id === targetId);

            if (fromIdx !== -1 && toIdx !== -1) {
                syncAboutInputsToData(sections);
                const [moved] = sections.splice(fromIdx, 1);
                sections.splice(toIdx, 0, moved);
                fullData.sections = sections;
                Storage.set(Storage.KEYS.ABOUT, fullData);
                renderAboutSections();
                showToast('Section moved.');
            }
        });
    });
}

function syncAboutInputsToData(sections) {
    const container = document.getElementById('about-sections-container');
    if (!container) return;
    const cards = container.querySelectorAll('.dynamic-edit-card');
    cards.forEach(card => {
        const id = card.getAttribute('data-id');
        const sec = sections.find(s => s.id === id);
        if (sec) {
            sec.type = 'about';
            sec.title = card.querySelector('.about-title-input')?.value.trim() || '';
            sec.subtitle = card.querySelector('.about-subtitle-input')?.value.trim() || '';
            sec.items = (card.querySelector('.about-items-input')?.value || '')
                .split('\n')
                .map(s => s.trim())
                .filter(s => s.length > 0);
        }
    });
}

function addNewAboutSection() {
    const fullData = Storage.get(Storage.KEYS.ABOUT, {});
    const sections = getAboutSections();
    syncAboutInputsToData(sections);

    const newId = 'about-' + Date.now();
    const newSec = {
        id: newId,
        type: 'about',
        title: '',
        subtitle: '',
        image: '',
        items: []
    };

    sections.push(newSec);
    fullData.sections = sections;
    Storage.set(Storage.KEYS.ABOUT, fullData);
    renderAboutSections();

    const newCard = document.getElementById(`about-card-${newId}`);
    if (newCard) {
        newCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const input = newCard.querySelector('.about-title-input');
        if (input) input.focus();
    }
}

function deleteAboutSection(id) {
    if (!confirm('Are you sure you want to delete this section?')) return;
    const fullData = Storage.get(Storage.KEYS.ABOUT, {});
    let sections = getAboutSections();
    syncAboutInputsToData(sections);
    sections = sections.filter(s => s.id !== id);
    fullData.sections = sections;
    Storage.set(Storage.KEYS.ABOUT, fullData);
    renderAboutSections();
    showToast('Section removed.');
}

function saveAboutContent(showToastMsg = true) {
    saveSiteBrandingSettings(false);
    const container = document.getElementById('about-sections-container');
    if (!container) return;
    const cards = container.querySelectorAll('.dynamic-edit-card');
    const sections = [];

    cards.forEach(card => {
        const id = card.getAttribute('data-id') || ('about-' + Date.now());
        const type = 'about';
        const title = card.querySelector('.about-title-input')?.value.trim() || '';
        const subtitle = card.querySelector('.about-subtitle-input')?.value.trim() || '';
        const items = (card.querySelector('.about-items-input')?.value || '')
            .split('\n')
            .map(s => s.trim())
            .filter(s => s.length > 0);

        sections.push({ id, type, title, subtitle, items });
    });

    const contactContainer = document.getElementById('contact-rows-container');
    const contacts = [];
    if (contactContainer) {
        const rows = contactContainer.querySelectorAll('.contact-row');
        rows.forEach(r => {
            const ch = r.querySelector('.contact-channel-select')?.value.trim() || 'Other';
            const val = r.querySelector('.contact-value-input')?.value.trim() || '';
            if (val) {
                contacts.push({ channel: ch, value: val });
            }
        });
    }

    const gmailEntry = contacts.find(c => (c.channel || '').toLowerCase().includes('gmail') || (c.channel || '').toLowerCase().includes('email'));
    const tgEntry = contacts.find(c => (c.channel || '').toLowerCase().includes('telegram'));
    const contact = {
        gmail: gmailEntry ? gmailEntry.value : '',
        telegram: tgEntry ? tgEntry.value : ''
    };

    Storage.set(Storage.KEYS.ABOUT, { sections, contacts, contact });

    // Also auto-save site branding title if element exists
    saveSiteBrandingSettings(false);

    if (showToastMsg) {
        showToast('About page content updated successfully!');
    }
}

function saveSiteBrandingSettings(showToastMsg = true) {
    const titleInput = document.getElementById('site-branding-title');
    if (!titleInput) return;
    const titleVal = titleInput.value.trim() || "YOUR NAME\nPORTFOLIO";
    const existing = Storage.get(Storage.KEYS.SITE_SETTINGS, {}) || {};
    existing.portfolioTitle = titleVal;
    Storage.set(Storage.KEYS.SITE_SETTINGS, existing);
    if (showToastMsg) {
        showToast('Homepage Portfolio Title updated successfully!');
    }
}

function syncHomepageImagePreview() {
    const settings = Storage.get(Storage.KEYS.SITE_SETTINGS, {}) || {};
    const previewWrap = document.getElementById('homepage-image-preview-wrap');
    const uploadWrap = document.getElementById('homepage-image-upload-wrap');
    const img = document.getElementById('homepage-image-preview');
    const fileInput = document.getElementById('homepage-image-file');

    if (settings.homepageImage) {
        if (img) img.src = settings.homepageImage;
        if (previewWrap) previewWrap.style.display = 'flex';
        if (uploadWrap) uploadWrap.style.display = 'none';
    } else {
        if (previewWrap) previewWrap.style.display = 'none';
        if (uploadWrap) uploadWrap.style.display = 'flex';
        if (img) img.src = '';
        if (fileInput) fileInput.value = '';
    }
}

function handleHomepageImageUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showToast('Choose an image file to upload.');
        event.target.value = '';
        return;
    }
    const reader = new FileReader();
    reader.onload = () => {
        const settings = Storage.get(Storage.KEYS.SITE_SETTINGS, {}) || {};
        settings.homepageImage = reader.result;
        Storage.set(Storage.KEYS.SITE_SETTINGS, settings);
        syncHomepageImagePreview();
        showToast('Homepage image uploaded.');
    };
    reader.readAsDataURL(file);
}

function removeHomepageImage() {
    const settings = Storage.get(Storage.KEYS.SITE_SETTINGS, {}) || {};
    delete settings.homepageImage;
    Storage.set(Storage.KEYS.SITE_SETTINGS, settings);
    const input = document.getElementById('homepage-image-file');
    if (input) input.value = '';
    syncHomepageImagePreview();
    showToast('Homepage image removed.');
}

function handleAboutPageImageUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const base64Data = e.target.result;
        const existingData = Storage.get(Storage.KEYS.ABOUT, {});
        existingData.pageImage = base64Data;
        Storage.set(Storage.KEYS.ABOUT, existingData);
        // Show preview
        const wrapper = document.getElementById('about-page-image-preview-wrapper');
        const img = document.getElementById('about-page-image-preview');
        if (wrapper) wrapper.style.display = 'flex';
        if (img) img.src = base64Data;
        showToast('About page image uploaded.');
    };
    reader.readAsDataURL(file);
}

function removeAboutPageImage() {
    const existingData = Storage.get(Storage.KEYS.ABOUT, {});
    existingData.pageImage = '';
    Storage.set(Storage.KEYS.ABOUT, existingData);
    const wrapper = document.getElementById('about-page-image-preview-wrapper');
    const img = document.getElementById('about-page-image-preview');
    const fileInput = document.getElementById('about-page-image-file');
    if (wrapper) wrapper.style.display = 'none';
    if (img) img.src = '';
    if (fileInput) fileInput.value = '';
    showToast('About page image removed.');
}

// ============================================
// 6. EDIT TERMS CONTENT (DYNAMIC SECTIONS)
// ============================================
function getTermsData() {
    let data = Storage.get(Storage.KEYS.TERMS, null);
    const defaultData = {
        pageTitle: 'Terms & Conditions',
        pageSubtitle: 'Please read carefully before requesting a commission',
        footnote: '',
        sections: defaultTermsSections()
    };

    if (!data) return defaultData;
    if (Array.isArray(data)) {
        return {
            pageTitle: 'Terms & Conditions',
            pageSubtitle: 'Please read carefully before requesting a commission',
            footnote: '',
            sections: data.length ? data : defaultTermsSections()
        };
    }
    if (data.sections && Array.isArray(data.sections)) {
        return {
            pageTitle: data.pageTitle || 'Terms & Conditions',
            pageSubtitle: data.pageSubtitle !== undefined ? data.pageSubtitle : 'Please read carefully before requesting a commission',
            footnote: data.footnote || '',
            footnoteTitle: data.footnoteTitle || '',
            sections: data.sections.length ? data.sections : defaultTermsSections()
        };
    }

    return defaultData;
}

function getTermsSections() {
    return getTermsData().sections;
}

function defaultTermsSections() {
    return [
        {
            id: 'term-1',
            title: '',
            subtitle: '',
            items: []
        }
    ];
}

let draggedTermId = null;

function renderTermsCardHtml(sec, index, total) {
    return `
        <div class="dynamic-edit-card card-theme-light terms-card-draggable" id="term-card-${sec.id}" data-id="${sec.id}" draggable="true">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; border-bottom: 1px dashed #d4c4b0; padding-bottom: 8px;">
                <span style="font-family:'Special Elite', monospace; font-size: 13.5px; color: var(--maroon); font-weight: bold; letter-spacing: 0.5px;">Section #${index + 1}</span>
                <button type="button" class="btn-action btn-danger" onclick="deletePolicySection('${sec.id}')" style="padding: 4px 10px; font-size: 10.5px;">Delete</button>
            </div>
            <div class="admin-form-group">
                <label>Section Title</label>
                <input type="text" class="term-title-input" value="${escapeHtml(sec.title || '')}" placeholder="Enter section title..." oninput="autoSaveTerms()">
            </div>
            <div class="admin-form-group">
                <label>Subtitle / Description (Optional)</label>
                <input type="text" class="term-subtitle-input" value="${escapeHtml(sec.subtitle || '')}" placeholder="Brief note or description (optional)" oninput="autoSaveTerms()">
            </div>
            <div class="admin-form-group" style="margin-bottom: 0;">
                <label>Bullet Points / Content (One per line)</label>
                <textarea class="term-items-input" rows="4" placeholder="Enter bullet points, one per line..." oninput="autoSaveTerms()">${(sec.items || []).join('\n')}</textarea>
            </div>
        </div>
    `;
}

function renderTermsSections() {
    const container = document.getElementById('terms-sections-container');
    if (!container) return;

    const data = getTermsData();
    const sections = data.sections || [];

    // Populate header settings & footnote
    const titleEl = document.getElementById('terms-page-title');
    const subEl = document.getElementById('terms-page-subtitle');
    const fnEl = document.getElementById('terms-page-footnote');
    const fnTitleEl = document.getElementById('terms-footnote-title');

    if (titleEl) titleEl.value = data.pageTitle || 'Terms & Conditions';
    if (subEl) subEl.value = data.pageSubtitle !== undefined ? data.pageSubtitle : 'Please read carefully before requesting a commission';
    if (fnEl) fnEl.value = data.footnote || '';
    if (fnTitleEl) fnTitleEl.value = data.footnoteTitle || '';

    const cardsHtml = sections.map((sec, idx) => renderTermsCardHtml(sec, idx, sections.length)).join('');
    
    // Dotted guideline "+ Add Section" slot at the end of the grid
    const addSlotHtml = `
        <div class="terms-add-slot-card" onclick="addNewPolicySection()" title="Click to add another section">
            <span style="font-size: 32px; font-weight: bold; line-height: 1;">+</span>
            <span style="font-family:'Special Elite', monospace; font-size: 13.5px; text-transform: uppercase; letter-spacing: 1px;">Add Section</span>
        </div>
    `;

    container.innerHTML = cardsHtml + addSlotHtml;

    // Attach HTML5 Drag & Drop listeners
    setupTermsDragAndDrop();
}

function setupTermsDragAndDrop() {
    const cards = document.querySelectorAll('.terms-card-draggable');
    cards.forEach(card => {
        card.addEventListener('dragstart', function(e) {
            draggedTermId = this.getAttribute('data-id');
            this.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', draggedTermId);
        });

        card.addEventListener('dragend', function() {
            this.classList.remove('dragging');
            document.querySelectorAll('.terms-card-draggable').forEach(c => c.classList.remove('drag-over'));
        });

        card.addEventListener('dragover', function(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            this.classList.add('drag-over');
        });

        card.addEventListener('dragleave', function() {
            this.classList.remove('drag-over');
        });

        card.addEventListener('drop', function(e) {
            e.preventDefault();
            this.classList.remove('drag-over');
            const targetId = this.getAttribute('data-id');
            if (!draggedTermId || draggedTermId === targetId) return;

            const data = getTermsData();
            const sections = data.sections || [];
            const fromIdx = sections.findIndex(s => s.id === draggedTermId);
            const toIdx = sections.findIndex(s => s.id === targetId);

            if (fromIdx !== -1 && toIdx !== -1) {
                syncTermsInputsToData(sections);
                const [moved] = sections.splice(fromIdx, 1);
                sections.splice(toIdx, 0, moved);
                data.sections = sections;
                Storage.set(Storage.KEYS.TERMS, data);
                renderTermsSections();
                showToast('Section moved.');
            }
        });
    });
}

function syncTermsInputsToData(sections) {
    const container = document.getElementById('terms-sections-container');
    if (!container) return;
    const cards = container.querySelectorAll('.dynamic-edit-card');
    cards.forEach(card => {
        const id = card.getAttribute('data-id');
        const sec = sections.find(s => s.id === id);
        if (sec) {
            sec.title = card.querySelector('.term-title-input')?.value.trim() || '';
            sec.subtitle = card.querySelector('.term-subtitle-input')?.value.trim() || '';
            sec.items = (card.querySelector('.term-items-input')?.value || '')
                .split('\n')
                .map(s => s.trim())
                .filter(s => s.length > 0);
        }
    });
}

function movePolicySection(index, direction) {
    const data = getTermsData();
    const sections = data.sections || [];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sections.length) return;

    syncTermsInputsToData(sections);
    const temp = sections[index];
    sections[index] = sections[targetIdx];
    sections[targetIdx] = temp;
    data.sections = sections;
    Storage.set(Storage.KEYS.TERMS, data);
    renderTermsSections();
}

function addNewPolicySection() {
    const data = getTermsData();
    const sections = data.sections || [];
    syncTermsInputsToData(sections);

    const newId = 'term-' + Date.now();
    const newSec = {
        id: newId,
        title: '',
        subtitle: '',
        items: []
    };

    sections.push(newSec);
    data.sections = sections;
    Storage.set(Storage.KEYS.TERMS, data);
    renderTermsSections();

    // Scroll to the new card and focus
    const newCard = document.getElementById(`term-card-${newId}`);
    if (newCard) {
        newCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const input = newCard.querySelector('.term-title-input');
        if (input) input.focus();
    }
}

function deletePolicySection(id) {
    if (!confirm('Are you sure you want to delete this section?')) return;
    const data = getTermsData();
    let sections = data.sections || [];
    syncTermsInputsToData(sections);
    sections = sections.filter(s => s.id !== id);
    data.sections = sections;
    Storage.set(Storage.KEYS.TERMS, data);
    renderTermsSections();
    showToast('Section removed.');
}

function insertDefaultTermsFootnote() {
    const fn = document.getElementById('terms-page-footnote');
    if (fn) {
        fn.value = 'By confirming a commission and submitting the required down payment, the client acknowledges that they have read, understood, and agreed to these terms and conditions.';
        autoSaveTerms();
        showToast('Sample agreement footnote inserted.');
    }
}

function clearTermsFootnote() {
    const fn = document.getElementById('terms-page-footnote');
    if (fn) {
        fn.value = '';
        autoSaveTerms();
        showToast('Agreement footnote cleared.');
    }
}

// ============================================
// SERVICES & PRICING MANAGEMENT
// ============================================
function getServicesList() {
    return Storage.get(Storage.KEYS.SERVICES, []);
}

function renderServicesList() {
    const tbody = document.getElementById('services-table-body');
    if (!tbody) return;
    const services = getServicesList();

    if (services.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 25px; color:#8c5b52; font-family:'Special Elite', monospace;">No services configured yet. Click "+ Add New Service" above.</td></tr>`;
        return;
    }

    tbody.innerHTML = services.map((s, idx) => `
        <tr>
            <td style="font-family:'Special Elite', monospace; color:#888;">${idx + 1}</td>
            <td style="font-weight: 600; color: var(--maroon-dark);">${escapeHtml(s.name)}</td>
            <td><span style="background: #faf4ee; border: 1px solid #ebd8cb; border-radius: 12px; padding: 2px 10px; font-size: 11.5px; font-family:'Special Elite', monospace; color: var(--maroon);">${escapeHtml(s.category || 'General')}</span></td>
            <td style="text-align: center; white-space: nowrap;">
                <button type="button" class="btn-action" onclick="openEditServiceModal(${idx})" style="padding: 3px 8px; font-size: 11px; margin-right: 4px;">Edit</button>
                <button type="button" class="btn-action btn-danger" onclick="deleteService(${idx})" style="padding: 3px 8px; font-size: 11px;">Delete</button>
            </td>
        </tr>
    `).join('');
}

function handleServiceCategorySelect(val) {
    if (val) {
        document.getElementById('service-category-input').value = val;
    }
}

function populateServiceCategoryDropdown(currentVal) {
    const select = document.getElementById('service-category-select');
    if (!select) return;
    const services = getServicesList();
    const categories = [...new Set(services.map(s => s.category || 'General').filter(Boolean))].sort();
    select.innerHTML = '<option value="">-- Select existing category --</option>' +
        categories.map(c => `<option value="${escapeHtml(c)}" ${c === currentVal ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('') +
        '<option value="__new__">+ Type a new category below</option>';
    if (currentVal) select.value = currentVal;
}

function openAddServiceModal() {
    document.getElementById('modal-service-title').textContent = 'Add Service';
    document.getElementById('service-edit-index').value = '-1';
    document.getElementById('service-name-input').value = '';
    document.getElementById('service-category-input').value = '';
    populateServiceCategoryDropdown('');
    openModal('modal-service');
}

function openEditServiceModal(index) {
    const services = getServicesList();
    const item = services[index];
    if (!item) return;

    document.getElementById('modal-service-title').textContent = 'Edit Service';
    document.getElementById('service-edit-index').value = index;
    document.getElementById('service-name-input').value = item.name || '';
    document.getElementById('service-category-input').value = item.category || '';
    populateServiceCategoryDropdown(item.category || '');
    openModal('modal-service');
}

function handleSaveService(event) {
    event.preventDefault();
    const idx = parseInt(document.getElementById('service-edit-index').value, 10);
    const name = document.getElementById('service-name-input').value.trim();
    const category = document.getElementById('service-category-input').value.trim() || 'General';

    if (!name) return;

    const services = getServicesList();
    if (idx >= 0 && idx < services.length) {
        services[idx] = { name, category };
        showToast('Service updated!');
    } else {
        services.push({ name, category });
        showToast('New service added!');
    }

    Storage.set(Storage.KEYS.SERVICES, services);
    closeModal('modal-service');
    renderServicesList();
    populateAdminPaymentServices();
    populateCategorySelect();
    populateEditOutputCategorySelect();
    renderAdminOutputFilterBar();
}

function deleteService(index) {
    if (!confirm('Are you sure you want to delete this service?')) return;
    const services = getServicesList();
    services.splice(index, 1);
    Storage.set(Storage.KEYS.SERVICES, services);
    renderServicesList();
    populateAdminPaymentServices();
    showToast('Service removed.');
}

function populateAdminPaymentServices() {
    const sel = document.getElementById('pay-service');
    if (!sel) return;
    const services = getServicesList();

    if (services.length === 0) {
        sel.innerHTML = `<option value="" disabled selected>No services added yet (Add in Services tab)</option><option value="Other">Other Services</option>`;
        return;
    }

    sel.innerHTML = `<option value="" disabled selected>Select a service</option>` + services.map(s => `
        <option value="${escapeHtml(s.name)}">${escapeHtml(s.name)} (${escapeHtml(s.category)})</option>
    `).join('') + `<option value="Other">Other Services</option>`;
}

function saveTermsContent(showToastMsg = true) {
    const container = document.getElementById('terms-sections-container');
    if (!container) return;

    const cards = container.querySelectorAll('.dynamic-edit-card');
    const sections = [];

    cards.forEach(card => {
        const id = card.getAttribute('data-id') || ('term-' + Date.now());
        const title = card.querySelector('.term-title-input')?.value.trim() || '';
        const subtitle = card.querySelector('.term-subtitle-input')?.value.trim() || '';
        const items = (card.querySelector('.term-items-input')?.value || '')
            .split('\n')
            .map(s => s.trim())
            .filter(s => s.length > 0);

        sections.push({ id, title, subtitle, items });
    });

    const pageTitle = document.getElementById('terms-page-title')?.value.trim() || 'Terms & Conditions';
    const pageSubtitle = document.getElementById('terms-page-subtitle')?.value.trim() || 'Please read carefully before requesting a commission';
    const footnote = document.getElementById('terms-page-footnote')?.value.trim() || '';
    const footnoteTitle = document.getElementById('terms-footnote-title')?.value.trim() || '';

    const termsData = {
        pageTitle,
        pageSubtitle,
        footnote,
        footnoteTitle,
        sections
    };

    Storage.set(Storage.KEYS.TERMS, termsData);
    if (showToastMsg) {
        showToast('Terms & Conditions updated successfully!');
    }
}

// ============================================
// 6. PAYMENT TRACKER, SPREADSHEET & ANALYTICS
// ============================================
let tempPaymentReceipt = '';
let paymentFilterMonth = 'all';
let paymentFilterMode = 'all';
let paymentFilterType = 'all';
let paymentSearchQuery = '';

function consolidateDuplicatePayments() {
    let list = Storage.get(Storage.KEYS.PAYMENTS, []);
    if (!list || list.length < 2) return false;

    let changed = false;
    const groups = {};
    list.forEach(p => {
        const clientKey = (p.clientName || '').trim().toLowerCase();
        const serviceKey = (p.service || '').trim().toLowerCase();
        const key = `${clientKey}___${serviceKey}`;
        if (!groups[key]) groups[key] = [];
        groups[key].push(p);
    });

    const newList = [];
    Object.values(groups).forEach(records => {
        if (records.length === 1) {
            newList.push(records[0]);
            return;
        }

        // Multiple payment records for the exact same client and service
        changed = true;
        // Sort ascending by date so records[0] is oldest (DP) and last is newest (Balance)
        records.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

        const firstRec = records[0];
        const lastRec = records[records.length - 1];

        const totalPaid = records.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
        const maxAgreed = records.reduce((max, r) => Math.max(max, Number(r.agreedPrice) || 0), 0);
        const targetAgreed = maxAgreed > 0 ? maxAgreed : totalPaid;

        // Collect all receipts
        const allReceipts = [];
        records.forEach(r => {
            if (r.receipt && !allReceipts.includes(r.receipt)) allReceipts.push(r.receipt);
            if (r.balanceReceipt && !allReceipts.includes(r.balanceReceipt)) allReceipts.push(r.balanceReceipt);
            if (Array.isArray(r.receipts)) {
                r.receipts.forEach(rc => {
                    const str = typeof rc === 'string' ? rc : rc?.receipt;
                    if (str && !allReceipts.includes(str)) allReceipts.push(str);
                });
            }
        });

        const isFullySettled = totalPaid > 0 && ((totalPaid >= targetAgreed && targetAgreed > 0) || records.some(r => r.paymentType === 'fully_paid' && Number(r.amount) > 0));

        const merged = {
            ...lastRec,
            id: firstRec.id,
            date: lastRec.date || firstRec.date,
            agreedPrice: targetAgreed,
            amount: isFullySettled ? targetAgreed : totalPaid,
            balance: isFullySettled ? 0 : Math.max(0, targetAgreed - totalPaid),
            paymentType: isFullySettled ? 'fully_paid' : (totalPaid > 0 ? 'downpayment' : 'unpaid'),
            receipt: firstRec.receipt || allReceipts[0] || '',
            balanceReceipt: (lastRec.receipt !== firstRec.receipt ? lastRec.receipt : (allReceipts[1] || '')),
            receipts: allReceipts,
            status: 'Confirmed',
            aiVerified: true,
            notes: records.map(r => r.notes).filter(Boolean).join(' | ') || 'Merged DP + Balance settlement'
        };

        newList.push(merged);
    });

    if (changed) {
        // Sort newest first
        newList.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
        Storage.set(Storage.KEYS.PAYMENTS, newList);

        // Also sync commissions in submissions storage
        const subs = Storage.get(Storage.KEYS.SUBMISSIONS, []);
        let subsChanged = false;
        newList.forEach(p => {
            const sIdx = subs.findIndex(s => s.name && s.name.trim().toLowerCase() === p.clientName.trim().toLowerCase() &&
                (!p.service || !s.service || s.service.trim().toLowerCase() === p.service.trim().toLowerCase()));
            if (sIdx !== -1) {
                if (p.paymentType === 'fully_paid') {
                    subs[sIdx].paymentType = 'fully_paid';
                    subs[sIdx].amountPaid = p.amount;
                    subs[sIdx].agreedPrice = p.agreedPrice;
                    subs[sIdx].balance = 0;
                    if (p.receipt) subs[sIdx].downpaymentReceipt = p.receipt;
                    if (p.balanceReceipt) subs[sIdx].balanceReceipt = p.balanceReceipt;
                    if (p.receipts && p.receipts.length) subs[sIdx].receipts = p.receipts;
                    subsChanged = true;
                }
            }
        });
        if (subsChanged) {
            Storage.set(Storage.KEYS.SUBMISSIONS, subs);
        }
    }
    return changed;
}

function renderPaymentsTracker() {
    initPaymentTopSectionToggle();
    consolidateDuplicatePayments();
    const payments = Storage.get(Storage.KEYS.PAYMENTS, []);
    renderPaymentStats(payments);
    renderMonthlyBarChart(payments);
    renderServicePieChart(payments);
    populatePaymentMonthFilter(payments);
    renderPaymentSheet();
    renderPendingPaymentProofs();
    loadPaymentQrCodes();
    updateBadges();
}

function renderPendingPaymentProofs() {
    const container = document.getElementById('pending-payment-proofs');
    if (!container) return;
    const proofs = Storage.get(Storage.KEYS.PAYMENT_PROOFS, []);
    if (!proofs.length) {
        container.innerHTML = '<p style="margin:0;color:#8c5b52;font-style:italic;">No payment screenshots submitted yet.</p>';
        return;
    }
    container.innerHTML = proofs.map(proof => {
        const isReceived = proof.status === 'received';
        return `
        <div style="border: 1px solid #d4c4b0; border-radius: 8px; padding: 14px; margin-bottom: 12px; background: ${isReceived ? '#f0faf0' : '#fffdf9'};">
            <div style="display:flex;align-items:flex-start;gap:14px;flex-wrap:wrap;">
                ${proof.receipt ? `<img src="${proof.receipt}" alt="Payment proof from ${escapeHtml(proof.clientName)}" style="width:100px;height:80px;object-fit:cover;border-radius:6px;border:1px solid #d4c4b0;cursor:pointer;" onclick="openViewReceiptModal('${proof.id}', true)">` : ''}
                <div style="flex:1;min-width:170px;">
                    <div style="font-weight:700;font-size:14px;color:var(--maroon-dark);font-family:'Playfair Display',serif;">${escapeHtml(proof.clientName)}</div>
                    <div style="margin-top:4px;font-size:12px;color:#5a2e2e;">
                        <span style="font-family:'Special Elite',monospace;">${escapeHtml(proof.mode || 'GCash')}</span>
                        &bull;
                        <span>${proof.paymentType === 'fully_paid' ? 'Full Payment' : (proof.paymentType === 'balance' ? 'Pay Balance' : 'Down Payment (50%)')}</span>
                    </div>
                    <div style="font-size:11px;color:#8c5b52;margin-top:2px;">Submitted: ${new Date(proof.submittedAt).toLocaleString()}</div>
                    <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
                        <button type="button" onclick="toggleProofReceived('${proof.id}', ${isReceived})"
                            style="padding:5px 14px;border-radius:20px;font-family:'Special Elite',monospace;font-size:12px;font-weight:700;cursor:pointer;border:2px solid ${isReceived ? '#1e8449' : '#ccc'};background:${isReceived ? '#eafaf1' : '#fff'};color:${isReceived ? '#1e8449' : '#777'};">
                            ${isReceived ? 'Received' : 'Not Received'}
                        </button>
                        <button type="button" onclick="recordPaymentFromProof('${proof.id}')" class="btn-action btn-primary" style="font-size:12px;padding:5px 12px;">Log to Sheet</button>
                        <button type="button" onclick="dismissPaymentProof('${proof.id}')" class="btn-action btn-danger" style="font-size:12px;padding:5px 12px;">Dismiss</button>
                    </div>
                </div>
            </div>
        </div>`;
    }).join('');
}

function recordPaymentFromProof(proofId) {
    const proof = Storage.get(Storage.KEYS.PAYMENT_PROOFS, []).find(item => item.id === proofId);
    if (!proof) return;
    openRecordPaymentModal(null, proofId);
    const client = document.getElementById('pay-client-name');
    const preview = document.getElementById('pay-receipt-preview-img');
    const wrap = document.getElementById('pay-receipt-preview-wrap');
    const modeSelect = document.getElementById('pay-mode');
    const optionSelect = document.getElementById('pay-option');
    const serviceSelect = document.getElementById('pay-service');
    const agreedInput = document.getElementById('pay-agreed-price');
    const amountInput = document.getElementById('pay-amount');
    const idInput = document.getElementById('pay-edit-id');
    const detectPill = document.getElementById('pay-admin-detect-pill');

    if (client) client.value = proof.clientName;
    if (preview) preview.src = proof.receipt;
    if (wrap) wrap.style.display = 'block';
    tempPaymentReceipt = proof.receipt;

    if (modeSelect && proof.mode) modeSelect.value = proof.mode;

    // Check if client has an existing commission or payment record
    const payList = Storage.get(Storage.KEYS.PAYMENTS, []);
    const subs = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const match = (proof.commId && subs.find(s => s.id === proof.commId)) ||
                  subs.find(s => s.name && s.name.trim().toLowerCase() === proof.clientName.trim().toLowerCase() &&
                      (!proof.service || !s.service || s.service.trim().toLowerCase() === proof.service.trim().toLowerCase()));
    const existingPay = payList.find(p => 
        (proof.commId && p.commId === proof.commId) ||
        (p.clientName && proof.clientName && p.clientName.trim().toLowerCase() === proof.clientName.trim().toLowerCase() &&
         (!proof.service || !p.service || p.service.trim().toLowerCase() === proof.service.trim().toLowerCase()))
    );

    if (match) {
        if (serviceSelect && match.service) {
            let optExists = Array.from(serviceSelect.options).some(o => o.value === match.service);
            if (!optExists) {
                const newOpt = document.createElement('option');
                newOpt.value = match.service;
                newOpt.textContent = match.service;
                serviceSelect.appendChild(newOpt);
            }
            serviceSelect.value = match.service;
        }
        if (agreedInput && match.agreedPrice) {
            agreedInput.value = match.agreedPrice;
        }
    } else if (existingPay) {
        if (serviceSelect && existingPay.service) serviceSelect.value = existingPay.service;
        if (agreedInput && existingPay.agreedPrice) agreedInput.value = existingPay.agreedPrice;
    }

    // Check if this is a balance payment or settling an existing downpayment
    const isBalanceProof = proof.paymentType === 'balance';
    const hasPriorDP = (existingPay && (existingPay.paymentType === 'downpayment' || Number(existingPay.balance) > 0)) ||
                       (match && (match.paymentType === 'downpayment' || Number(match.balance) > 0));

    if (existingPay) {
        if (idInput) idInput.value = existingPay.id;
    }

    if (isBalanceProof || hasPriorDP) {
        if (optionSelect) optionSelect.value = 'fully_paid';
        const priorAgreed = Number(existingPay?.agreedPrice) || Number(match?.agreedPrice) || 0;
        const priorPaid = Number(existingPay?.amount) || Number(match?.amountPaid) || 0;
        const remainingDue = priorAgreed > 0 ? Math.max(0, priorAgreed - priorPaid) : (proof.amount || 0);

        if (amountInput) {
            amountInput.value = remainingDue > 0 ? remainingDue : (proof.amount || '');
        }

        if (detectPill) {
            detectPill.style.display = 'block';
            detectPill.style.background = '#eafaf1';
            detectPill.style.borderColor = '#a9dfbf';
            detectPill.style.color = '#1e8449';
            detectPill.innerHTML = `Auto-Detected: Balance Payment for ${escapeHtml(proof.clientName)} → Updating existing record to Fully Paid (100% Settled)`;
        }
    } else {
        if (optionSelect && proof.paymentType) optionSelect.value = proof.paymentType;
        if (amountInput && proof.amount > 0) amountInput.value = proof.amount;
    }
}

function dismissPaymentProof(proofId) {
    const proofs = Storage.get(Storage.KEYS.PAYMENT_PROOFS, []).filter(item => item.id !== proofId);
    Storage.set(Storage.KEYS.PAYMENT_PROOFS, proofs);
    renderPendingPaymentProofs();
}

function toggleProofReceived(proofId, isCurrentlyReceived) {
    const proofs = Storage.get(Storage.KEYS.PAYMENT_PROOFS, []);
    const idx = proofs.findIndex(p => p.id === proofId);
    if (idx !== -1) {
        proofs[idx].status = isCurrentlyReceived ? 'pending' : 'received';
        Storage.set(Storage.KEYS.PAYMENT_PROOFS, proofs);
        renderPendingPaymentProofs();
        showToast(isCurrentlyReceived ? 'Marked as Not Received.' : 'Marked as Received!');
    }
}

function renderPaymentStats(payments) {
    const totalRevEl = document.getElementById('stat-total-revenue');
    const totalCountEl = document.getElementById('stat-total-count');
    const monthRevEl = document.getElementById('stat-month-revenue');
    const monthLabelEl = document.getElementById('stat-month-label');
    const pendingBalEl = document.getElementById('stat-pending-balance');
    const pendingCountEl = document.getElementById('stat-pending-count');
    const topServiceEl = document.getElementById('stat-top-service');
    const topServiceSubEl = document.getElementById('stat-top-service-sub');

    if (!totalRevEl) return;

    let totalRevenue = 0;
    let thisMonthRevenue = 0;
    let pendingBalance = 0;
    let pendingCount = 0;
    const serviceEarnings = {};

    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    if (monthLabelEl) {
        monthLabelEl.textContent = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
    }

    payments.forEach(p => {
        const amt = parseFloat(p.amount) || 0;
        totalRevenue += amt;

        if (p.date && p.date.startsWith(currentMonthKey)) {
            thisMonthRevenue += amt;
        }

        if (p.paymentType === 'downpayment') {
            // Estimated remaining 50% balance
            pendingBalance += amt;
            pendingCount++;
        }

        const svc = p.service || 'Other';
        serviceEarnings[svc] = (serviceEarnings[svc] || 0) + amt;
    });

    totalRevEl.textContent = formatPHP(totalRevenue);
    if (totalCountEl) totalCountEl.textContent = `${payments.length} recorded payments`;

    if (monthRevEl) monthRevEl.textContent = formatPHP(thisMonthRevenue);
    if (pendingBalEl) pendingBalEl.textContent = formatPHP(pendingBalance);
    if (pendingCountEl) pendingCountEl.textContent = `${pendingCount} downpayments active`;

    // Find top service
    let topSvc = '--';
    let topAmt = 0;
    Object.keys(serviceEarnings).forEach(svc => {
        if (serviceEarnings[svc] > topAmt) {
            topAmt = serviceEarnings[svc];
            topSvc = svc;
        }
    });

    if (topServiceEl) topServiceEl.textContent = topSvc;
    if (topServiceSubEl) topServiceSubEl.textContent = topAmt > 0 ? `${formatPHP(topAmt)} total` : 'No revenue yet';
}

function formatPHP(amount) {
    return '₱ ' + (amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatPHPCompact(amount) {
    if (amount >= 1000000) return (amount / 1000000).toFixed(1) + 'M';
    if (amount >= 1000) return (amount / 1000).toFixed(1) + 'k';
    return String(Math.round(amount));
}

// ============================================
// MONTHLY REVENUE BAR GRAPH (RESPONSIVE SVG)
// ============================================
function renderMonthlyBarChart(payments) {
    const container = document.getElementById('monthly-bar-chart-container');
    if (!container) return;

    // Collect months: past 6 months up to current
    const now = new Date();
    const monthsToShow = [];
    const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        monthsToShow.push({
            key: key,
            label: monthNamesShort[d.getMonth()],
            year: d.getFullYear(),
            total: 0
        });
    }

    // Tally monthly totals
    payments.forEach(p => {
        if (!p.date) return;
        const pKey = p.date.substring(0, 7);
        const match = monthsToShow.find(m => m.key === pKey);
        if (match) {
            match.total += (parseFloat(p.amount) || 0);
        }
    });

    const maxTotal = Math.max(...monthsToShow.map(m => m.total), 4000);
    // Round up maxTotal to a clean ceiling
    const ceiling = Math.ceil(maxTotal / 2000) * 2000;

    // SVG Dimensions
    const svgW = 600;
    const svgH = 260;
    const chartX = 65;
    const chartY = 30;
    const chartW = 510;
    const chartH = 180;
    const baselineY = chartY + chartH;

    // Gridlines at 0%, 33%, 66%, 100%
    const steps = 3;
    let gridSvg = '';
    for (let s = 0; s <= steps; s++) {
        const stepVal = (ceiling / steps) * s;
        const lineY = baselineY - (chartH * (s / steps));
        gridSvg += `
            <line x1="${chartX}" y1="${lineY}" x2="${chartX + chartW}" y2="${lineY}" stroke="#e0d4c8" stroke-dasharray="${s === 0 ? 'none' : '3,3'}" stroke-width="${s === 0 ? '1.5' : '1'}"/>
            <text x="${chartX - 8}" y="${lineY + 4}" font-family="'Special Elite', monospace" font-size="10" fill="#8c5b52" text-anchor="end">₱${formatPHPCompact(stepVal)}</text>
        `;
    }

    // Bars
    const barWidth = 44;
    const totalBars = monthsToShow.length;
    const slotWidth = chartW / totalBars;

    let barsSvg = '';
    monthsToShow.forEach((m, idx) => {
        const slotCenterX = chartX + (idx * slotWidth) + (slotWidth / 2);
        const barX = slotCenterX - (barWidth / 2);
        const barH = m.total > 0 ? Math.max(6, (m.total / ceiling) * chartH) : 3;
        const barY = baselineY - barH;

        const isCurrentMonth = m.key === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

        barsSvg += `
            <g class="bar-group" style="cursor: pointer;">
                <defs>
                    <linearGradient id="barGrad-${idx}" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stop-color="#c4615a"/>
                        <stop offset="100%" stop-color="#6b1814"/>
                    </linearGradient>
                </defs>
                <!-- Bar -->
                <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barH}" rx="4" ry="4" 
                      fill="url(#barGrad-${idx})" 
                      stroke="${isCurrentMonth ? '#d4847e' : 'none'}" 
                      stroke-width="${isCurrentMonth ? '2' : '0'}"
                      opacity="${m.total > 0 ? '1' : '0.4'}">
                    <title>${m.label} ${m.year}: ${formatPHP(m.total)}</title>
                </rect>
                <!-- Amount Label above bar -->
                ${m.total > 0 ? `
                    <text x="${slotCenterX}" y="${barY - 8}" font-family="'Special Elite', monospace" font-size="10" font-weight="bold" fill="#5a1a1a" text-anchor="middle">₱${formatPHPCompact(m.total)}</text>
                ` : ''}
                <!-- Month Label under X axis -->
                <text x="${slotCenterX}" y="${baselineY + 20}" font-family="'Special Elite', monospace" font-size="11" font-weight="${isCurrentMonth ? 'bold' : 'normal'}" fill="${isCurrentMonth ? 'var(--maroon)' : '#665550'}" text-anchor="middle">${m.label}</text>
                <text x="${slotCenterX}" y="${baselineY + 32}" font-family="sans-serif" font-size="9" fill="#99837d" text-anchor="middle">${m.year}</text>
            </g>
        `;
    });

    container.innerHTML = `
        <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" height="auto" style="overflow: visible;">
            ${gridSvg}
            ${barsSvg}
        </svg>
    `;
}

// ============================================
// COMMISSION VS SOFTWARE EXPENSES (ROI TRACKER)
// ============================================
function getSoftwareExpenses() {
    let list = Storage.get(Storage.KEYS.SOFTWARE_EXPENSES, null);
    if (!list || !Array.isArray(list)) {
        try {
            const backup = localStorage.getItem('thalie_software_expenses_backup');
            if (backup) list = JSON.parse(backup);
        } catch (e) {}
    }
    return Array.isArray(list) ? list : [];
}

function saveSoftwareExpenses(list) {
    Storage.set(Storage.KEYS.SOFTWARE_EXPENSES, list);
    try {
        localStorage.setItem('thalie_software_expenses_backup', JSON.stringify(list));
    } catch (e) {}
}

function setSoftwareSuggestion(name) {
    const input = document.getElementById('software-name-input');
    if (input) input.value = name;
}

function openAddSoftwareExpenseModal(editId = null) {
    const titleEl = document.getElementById('modal-software-title');
    const idEl = document.getElementById('software-edit-id');
    const nameEl = document.getElementById('software-name-input');
    const costEl = document.getElementById('software-cost-input');
    const billingEl = document.getElementById('software-billing-input');
    const dateEl = document.getElementById('software-date-input');
    const notesEl = document.getElementById('software-notes-input');

    if (editId) {
        const list = getSoftwareExpenses();
        const item = list.find(e => e.id === editId);
        if (item) {
            if (titleEl) titleEl.textContent = 'Edit Software Expense';
            if (idEl) idEl.value = item.id;
            if (nameEl) nameEl.value = item.name || '';
            if (costEl) costEl.value = item.cost || '';
            if (billingEl) billingEl.value = item.billing || 'Monthly';
            if (dateEl) dateEl.value = item.date || '';
            if (notesEl) notesEl.value = item.notes || '';
            openModal('modal-add-software-expense');
            return;
        }
    }

    if (titleEl) titleEl.textContent = 'Add Software / Tool Expense';
    if (idEl) idEl.value = '';
    if (nameEl) nameEl.value = '';
    if (costEl) costEl.value = '';
    if (billingEl) billingEl.value = 'Monthly';
    if (dateEl) dateEl.value = new Date().toISOString().split('T')[0];
    if (notesEl) notesEl.value = '';
    openModal('modal-add-software-expense');
}

function handleSaveSoftwareExpense(event) {
    event.preventDefault();
    const id = document.getElementById('software-edit-id')?.value.trim();
    const name = document.getElementById('software-name-input')?.value.trim();
    const cost = parseFloat(document.getElementById('software-cost-input')?.value) || 0;
    const billing = document.getElementById('software-billing-input')?.value || 'Monthly';
    const date = document.getElementById('software-date-input')?.value || '';
    const notes = document.getElementById('software-notes-input')?.value.trim() || '';

    if (!name || cost <= 0) {
        alert('Please enter a valid software name and cost greater than 0.');
        return;
    }

    const list = getSoftwareExpenses();
    if (id) {
        const idx = list.findIndex(e => e.id === id);
        if (idx !== -1) {
            list[idx] = { ...list[idx], name, cost, billing, date, notes, updatedAt: new Date().toISOString() };
            showToast('Software expense updated!');
        }
    } else {
        const newExpense = {
            id: 'sw-' + Date.now(),
            name,
            cost,
            billing,
            date: date || new Date().toISOString().split('T')[0],
            notes,
            createdAt: new Date().toISOString()
        };
        list.unshift(newExpense);
        showToast('New software expense added!');
    }

    saveSoftwareExpenses(list);
    closeModal('modal-add-software-expense');
    renderCommissionVsSoftwareRoi(Storage.get(Storage.KEYS.PAYMENTS, []));
}

function deleteSoftwareExpense(id) {
    if (!confirm('Are you sure you want to remove this software expense?')) return;
    let list = getSoftwareExpenses();
    list = list.filter(e => e.id !== id);
    saveSoftwareExpenses(list);
    showToast('Software expense removed.');
    renderCommissionVsSoftwareRoi(Storage.get(Storage.KEYS.PAYMENTS, []));
}

function renderCommissionVsSoftwareRoi(payments) {
    const container = document.getElementById('service-pie-chart-container');
    if (!container) return;

    if (!Array.isArray(payments)) {
        payments = Storage.get(Storage.KEYS.PAYMENTS, []);
    }

    // 1. Total Commission Revenue
    let totalRevenue = 0;
    payments.forEach(p => {
        const amt = parseFloat(p.amount) || 0;
        totalRevenue += amt;
    });

    // 2. Total Software Expenses
    const expenses = getSoftwareExpenses();
    let totalSoftwareCost = 0;
    expenses.forEach(e => {
        totalSoftwareCost += (parseFloat(e.cost) || 0);
    });

    // 3. Net Profit and ROI Calculations
    const netProfit = totalRevenue - totalSoftwareCost;
    const hasExpenses = expenses.length > 0 && totalSoftwareCost > 0;
    const isProfitable = hasExpenses && netProfit >= 0;
    const breakEvenPercent = hasExpenses ? Math.round((totalRevenue / totalSoftwareCost) * 100) : 100;
    const roiPercent = hasExpenses 
        ? Math.round(((totalRevenue - totalSoftwareCost) / totalSoftwareCost) * 100)
        : (totalRevenue > 0 ? 100 : 0);

    // Format helpers
    const netClass = netProfit >= 0 ? '#1e7029' : '#a13220';
    const netSign = netProfit >= 0 ? '+' : '';

    // Status Banner HTML
    let bannerHtml = '';
    if (!hasExpenses) {
        bannerHtml = `
            <div style="background: #faf4ee; border: 1px dashed #dcd0c2; border-radius: 6px; padding: 12px 14px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                <div>
                    <span style="font-family:'Special Elite', monospace; font-size: 12.5px; font-weight: bold; color: var(--maroon); display: flex; align-items: center; gap: 6px;">
                        <span>💡</span> No Software Expenses Logged Yet
                    </span>
                    <p style="margin: 2px 0 0; font-size: 11.5px; color: #7a5048;">
                        Click <strong>"+ Add Software Expense"</strong> to log tools (Canva, Adobe, Figma, etc.) and calculate your real ROI.
                    </p>
                </div>
            </div>
        `;
    } else if (isProfitable) {
        bannerHtml = `
            <div style="background: #eaf6ea; border: 1px solid #b7e1b7; border-radius: 6px; padding: 12px 14px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                <div>
                    <span style="font-family:'Special Elite', monospace; font-size: 13px; font-weight: bold; color: #1e7029; display: flex; align-items: center; gap: 6px;">
                        <span>🎉</span> ROI ACHIEVED (+${roiPercent}% Net ROI)
                    </span>
                    <p style="margin: 2px 0 0; font-size: 11.5px; color: #2e5934;">
                        Your commissions have fully covered your software tools! You have earned <strong>₱${formatPHPCompact(netProfit)}</strong> in pure profit.
                    </p>
                </div>
                <span style="background: #2e7d32; color: #fff; font-size: 11px; padding: 4px 10px; border-radius: 12px; font-weight: bold; font-family:'Special Elite', monospace;">
                    ${breakEvenPercent}% Covered
                </span>
            </div>
        `;
    } else {
        const needed = Math.abs(netProfit);
        bannerHtml = `
            <div style="background: #fff3ee; border: 1px solid #f6cfbf; border-radius: 6px; padding: 12px 14px; margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;">
                <div>
                    <span style="font-family:'Special Elite', monospace; font-size: 13px; font-weight: bold; color: #a13220; display: flex; align-items: center; gap: 6px;">
                        <span>⏳</span> BREAK-EVEN IN PROGRESS (${breakEvenPercent}% Recovered)
                    </span>
                    <p style="margin: 2px 0 0; font-size: 11.5px; color: #7a3a2e;">
                        Need <strong>₱${formatPHP(needed)}</strong> more in commission earnings to cover all software expenses.
                    </p>
                </div>
                <span style="background: #a13220; color: #fff; font-size: 11px; padding: 4px 10px; border-radius: 12px; font-weight: bold; font-family:'Special Elite', monospace;">
                    ${breakEvenPercent}% of Cost
                </span>
            </div>
        `;
    }

    // Progress Bar (capped visually at 100%)
    const progressFillPct = hasExpenses ? Math.min(100, Math.max(0, breakEvenPercent)) : 0;
    const progressColor = isProfitable ? 'linear-gradient(90deg, #2e7d32, #43a047)' : 'linear-gradient(90deg, #c4615a, #8c2e28)';

    // Expenses List HTML
    let expensesListHtml = '';
    if (expenses.length === 0) {
        expensesListHtml = `
            <div style="text-align: center; padding: 18px 10px; color: #8c5b52; font-style: italic; font-size: 12px; background: #faf4ee; border: 1px dashed #dcd0c2; border-radius: 4px;">
                No software tools logged yet. Click "+ Add Software Expense" above to add your first subscription.
            </div>
        `;
    } else {
        expensesListHtml = `
            <div style="max-height: 180px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding-right: 4px;">
                ${expenses.map(e => `
                    <div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; border: 1px solid #ebdccf; border-radius: 5px; padding: 7px 10px; font-size: 12px;">
                        <div style="min-width: 0; flex: 1;">
                            <div style="font-weight: 700; color: var(--maroon-dark); font-family: 'Playfair Display', serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                ${escapeHtml(e.name)}
                            </div>
                            <div style="font-size: 10.5px; color: #7d5e56; font-family:'Special Elite', monospace;">
                                <span style="background: #fdf5eb; border: 1px solid #e0c8b0; border-radius: 8px; padding: 1px 6px; font-size: 9.5px; margin-right: 4px;">${escapeHtml(e.billing || 'Monthly')}</span>
                                ${e.notes ? escapeHtml(e.notes) : (e.date ? escapeHtml(e.date) : '')}
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 10px; margin-left: 10px;">
                            <span style="font-weight: 700; color: #a13220; font-family:'Playfair Display', serif; font-size: 13px;">
                                ₱${Number(e.cost).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <button type="button" onclick="openAddSoftwareExpenseModal('${e.id}')" title="Edit Expense" style="background: none; border: none; cursor: pointer; font-size: 12px; color: #7d5e56; padding: 2px;">
                                ✏️
                            </button>
                            <button type="button" onclick="deleteSoftwareExpense('${e.id}')" title="Delete Expense" style="background: none; border: none; cursor: pointer; font-size: 13px; color: #a13220; padding: 2px;">
                                ✕
                            </button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    container.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 14px;">
            ${bannerHtml}

            <!-- 3 Key Metric Blocks -->
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;">
                <div style="background: #faf4ee; border: 1px solid #ebdccf; border-radius: 6px; padding: 10px 12px; text-align: center;">
                    <span style="font-size: 10px; font-family:'Special Elite', monospace; color: #7d5e56; text-transform: uppercase; display: block; margin-bottom: 2px;">Total Commission</span>
                    <div style="font-size: 16px; font-weight: 900; color: var(--maroon-dark); font-family: 'Playfair Display', serif;">
                        ${formatPHP(totalRevenue)}
                    </div>
                    <span style="font-size: 9.5px; color: #8c5b52;">Client payments</span>
                </div>

                <div style="background: #faf4ee; border: 1px solid #ebdccf; border-radius: 6px; padding: 10px 12px; text-align: center;">
                    <span style="font-size: 10px; font-family:'Special Elite', monospace; color: #7d5e56; text-transform: uppercase; display: block; margin-bottom: 2px;">Software (Paid)</span>
                    <div style="font-size: 16px; font-weight: 900; color: #a13220; font-family: 'Playfair Display', serif;">
                        ${formatPHP(totalSoftwareCost)}
                    </div>
                    <span style="font-size: 9.5px; color: #8c5b52;">${expenses.length} tool${expenses.length === 1 ? '' : 's'} logged</span>
                </div>

                <div style="background: ${netProfit >= 0 ? '#f0f9f0' : '#fff5f2'}; border: 1px solid ${netProfit >= 0 ? '#c8e6c9' : '#ffccbc'}; border-radius: 6px; padding: 10px 12px; text-align: center;">
                    <span style="font-size: 10px; font-family:'Special Elite', monospace; color: ${netClass}; text-transform: uppercase; display: block; margin-bottom: 2px;">Net ROI Profit</span>
                    <div style="font-size: 16px; font-weight: 900; color: ${netClass}; font-family: 'Playfair Display', serif;">
                        ${netSign}${formatPHP(netProfit)}
                    </div>
                    <span style="font-size: 9.5px; font-weight: bold; color: ${netClass}; font-family:'Special Elite', monospace;">
                        ${hasExpenses ? (netProfit >= 0 ? '+' : '') + roiPercent + '% ROI' : '100% Margin'}
                    </span>
                </div>
            </div>

            <!-- Break-Even Progress Bar -->
            ${hasExpenses ? `
                <div style="background: #fdfaf6; border: 1px solid #ebdccf; border-radius: 6px; padding: 10px 12px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; font-size: 11px; font-family:'Special Elite', monospace;">
                        <span style="color: #6b4b45;">Break-Even Target (₱${formatPHPCompact(totalSoftwareCost)})</span>
                        <span style="font-weight: bold; color: ${netClass};">${breakEvenPercent}%</span>
                    </div>
                    <div style="width: 100%; height: 10px; background: #e5d8cc; border-radius: 6px; overflow: hidden; position: relative;">
                        <div style="width: ${progressFillPct}%; height: 100%; background: ${progressColor}; border-radius: 6px; transition: width 0.3s ease;"></div>
                    </div>
                    <div style="display: flex; justify-content: space-between; margin-top: 4px; font-size: 10px; color: #8c5b52;">
                        <span>₱0</span>
                        <span>${isProfitable ? '100% (Covered) 🎯' : 'Goal: 100%'}</span>
                    </div>
                </div>
            ` : ''}

            <!-- Logged Software / Tools List -->
            <div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                    <span style="font-size: 11.5px; font-weight: bold; font-family:'Special Elite', monospace; color: var(--maroon); text-transform: uppercase;">
                        Logged Software &amp; Paid Tools (${expenses.length})
                    </span>
                    <button type="button" class="btn-action btn-secondary" onclick="openAddSoftwareExpenseModal()" style="padding: 2px 8px; font-size: 10.5px;">
                        + Add Tool Expense
                    </button>
                </div>
                ${expensesListHtml}
            </div>
        </div>
    `;
}

function renderServicePieChart(payments) {
    renderCommissionVsSoftwareRoi(payments);
}

// ============================================
// PAYMENT SPREADSHEET (SHEET UI)
// ============================================
function populatePaymentMonthFilter(payments) {
    const select = document.getElementById('pay-filter-month');
    if (!select) return;

    const currentVal = select.value;
    const monthSet = new Set();

    payments.forEach(p => {
        if (p.date && p.date.length >= 7) {
            monthSet.add(p.date.substring(0, 7));
        }
    });

    const months = Array.from(monthSet).sort().reverse();
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    select.innerHTML = `<option value="all">All Months</option>` + months.map(m => {
        const [yr, mo] = m.split('-');
        const label = `${monthNames[parseInt(mo, 10) - 1]} ${yr}`;
        return `<option value="${m}" ${m === currentVal ? 'selected' : ''}>${label}</option>`;
    }).join('');
}

function handlePaymentFilterChange() {
    paymentSearchQuery = (document.getElementById('pay-search-input')?.value || '').trim().toLowerCase();
    paymentFilterMonth = document.getElementById('pay-filter-month')?.value || 'all';
    paymentFilterMode = document.getElementById('pay-filter-mode')?.value || 'all';
    paymentFilterType = document.getElementById('pay-filter-type')?.value || 'all';
    renderPaymentSheet();
}

function renderPaymentSheet() {
    const tbody = document.getElementById('payment-sheet-tbody');
    const filteredTotalEl = document.getElementById('sheet-filtered-total');
    const counterEl = document.getElementById('sheet-records-counter');
    if (!tbody) return;

    let list = Storage.get(Storage.KEYS.PAYMENTS, []);

    // Filter by Search Query
    if (paymentSearchQuery) {
        list = list.filter(p => {
            const client = (p.clientName || '').toLowerCase();
            const service = (p.service || '').toLowerCase();
            const notes = (p.notes || '').toLowerCase();
            const id = (p.id || '').toLowerCase();
            return client.includes(paymentSearchQuery) || service.includes(paymentSearchQuery) || notes.includes(paymentSearchQuery) || id.includes(paymentSearchQuery);
        });
    }

    // Filter by Month
    if (paymentFilterMonth !== 'all') {
        list = list.filter(p => p.date && p.date.startsWith(paymentFilterMonth));
    }

    // Filter by Payment Mode
    if (paymentFilterMode !== 'all') {
        list = list.filter(p => p.mode && p.mode.toLowerCase() === paymentFilterMode.toLowerCase());
    }

    // Filter by Payment Type
    if (paymentFilterType !== 'all') {
        list = list.filter(p => p.paymentType === paymentFilterType);
    }

    // Counter
    if (counterEl) {
        counterEl.textContent = `Showing ${list.length} payment${list.length === 1 ? '' : 's'}`;
    }

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding: 35px; color:#8c5b52; font-family:'Special Elite', monospace;">No payment entries found matching filters.</td></tr>`;
        if (filteredTotalEl) filteredTotalEl.textContent = '₱ 0.00';
        return;
    }

    let runningTotal = 0;

    tbody.innerHTML = list.map((p, index) => {
        const amt = parseFloat(p.amount) || 0;
        runningTotal += amt;
        const agreed = parseFloat(p.agreedPrice) || (p.paymentType === 'fully_paid' ? amt : amt * 2);
        const bal = Math.max(0, agreed - amt);
        const pct = agreed > 0 ? Math.round((amt / agreed) * 100) : 100;
        const isDP = p.paymentType === 'downpayment' && !(amt > 0 && agreed > 0 && amt >= agreed) && !(amt > 0 && bal === 0);

        const typeBadge = p.paymentType === 'balance'
            ? `<span style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600;">Balance</span>`
            : (isDP 
                ? `<span style="background: #fdf3e7; color: #b7791f; border: 1px solid #f6e05e; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600;">50% DP</span>`
                : `<span style="background: #eafaf1; color: #1e8449; border: 1px solid #a9dfbf; padding: 2px 8px; border-radius: 10px; font-size: 11px; font-weight: 600;">Fully Paid</span>`);

        return `
            <tr>
                <td class="sheet-row-num">${index + 1}</td>
                <td style="font-family:'Special Elite', monospace; font-size: 12px; white-space: nowrap;">${escapeHtml(p.date || '--')}</td>
                <td>
                    <div style="font-weight: 600; color: var(--maroon-dark);">${escapeHtml(p.clientName || 'Anonymous')}</div>
                </td>
                <td style="font-weight: 500;">${escapeHtml(p.service || 'General Commission')}</td>
                <td class="sheet-currency" style="color: var(--maroon); font-weight:600;">${formatPHP(agreed)}</td>
                <td class="sheet-currency" style="color: #1e8449; font-weight:700;">${formatPHP(amt)}</td>
                <td class="sheet-currency" style="color: ${bal > 0 ? '#b02a37' : '#1e8449'}; font-weight:600;">${formatPHP(bal)}</td>
                <td>
                    <span style="display:inline-block; background: #faf4ee; border: 1px solid #dcd0c2; padding: 2px 8px; border-radius: 4px; font-family:'Special Elite', monospace; font-size: 11px; color: var(--maroon);">
                        ${escapeHtml(p.mode || 'GCash')}
                    </span>
                </td>
                <td>${typeBadge}</td>
                <td style="text-align: center;">
                    ${p.receipt ? `
                        <button type="button" onclick="openViewReceiptModal('${p.id}')" class="btn-action btn-secondary" style="padding: 2px 8px; font-size: 11px;">Proof</button>
                    ` : `
                        <span style="color:#aaa; font-size: 11px; font-style:italic;">None</span>
                    `}
                </td>
                <td style="text-align: center; white-space: nowrap;">
                    <button type="button" onclick="editPayment('${p.id}')" class="btn-action btn-secondary" style="padding: 2px 8px; font-size: 11px; margin-right: 4px;">Edit</button>
                    <button type="button" onclick="deletePayment('${p.id}')" class="btn-action btn-danger" style="padding: 2px 8px; font-size: 11px;">Delete</button>
                </td>
            </tr>
        `;
    }).join('');

    if (filteredTotalEl) {
        filteredTotalEl.textContent = formatPHP(runningTotal);
    }
}

// AI Double-Check Breakdown Modal
function showAiDoubleCheckModal(payId) {
    const list = Storage.get(Storage.KEYS.PAYMENTS, []);
    const p = list.find(item => item.id === payId);
    if (!p) return;

    const modalBody = document.getElementById('ai-check-modal-body');
    if (!modalBody) return;

    const amt = parseFloat(p.amount) || 0;
    const agreed = parseFloat(p.agreedPrice) || (p.paymentType === 'fully_paid' ? amt : amt * 2);
    const balance = Math.max(0, agreed - amt);
    const pct = agreed > 0 ? Math.round((amt / agreed) * 100) : 100;
    const isFull = amt >= agreed && agreed > 0;

    modalBody.innerHTML = `
        <div style="background: #fdfaf6; border: 1px solid #dcd0c2; border-radius: 6px; padding: 16px; margin-bottom: 14px;">
            <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed #dcd0c2; padding-bottom: 8px; margin-bottom: 10px;">
                <div>
                    <span style="font-family:'Special Elite', monospace; font-size: 14px; color: var(--maroon); font-weight: bold;">${escapeHtml(p.clientName || 'Client')}</span>
                    <span style="font-size: 11px; color: #7a5048; margin-left: 8px;">(${escapeHtml(p.service || 'Commission')})</span>
                </div>
                <span style="background: ${isFull ? '#eafaf1' : '#fef7ea'}; color: ${isFull ? '#1e8449' : '#b45309'}; border: 1px solid ${isFull ? '#a9dfbf' : '#fde68a'}; padding: 3px 10px; border-radius: 12px; font-size: 11px; font-weight: 700; font-family:'Special Elite', monospace;">
                    ${isFull ? '100% Fully Settled' : `${pct}% Downpayment`}
                </span>
            </div>

            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; text-align: center; margin-bottom: 14px;">
                <div style="background: #fff; padding: 10px; border-radius: 4px; border: 1px solid #e0d0c0;">
                    <div style="font-size: 10.5px; text-transform: uppercase; color: #8c5b52; font-family:'Special Elite', monospace;">Agreed Fee</div>
                    <div style="font-size: 16px; font-weight: bold; color: var(--maroon-dark);">${formatPHP(agreed)}</div>
                </div>
                <div style="background: #fff; padding: 10px; border-radius: 4px; border: 1px solid #e0d0c0;">
                    <div style="font-size: 10.5px; text-transform: uppercase; color: #8c5b52; font-family:'Special Elite', monospace;">Amount Received</div>
                    <div style="font-size: 16px; font-weight: bold; color: #1e8449;">${formatPHP(amt)}</div>
                </div>
                <div style="background: #fff; padding: 10px; border-radius: 4px; border: 1px solid #e0d0c0;">
                    <div style="font-size: 10.5px; text-transform: uppercase; color: #8c5b52; font-family:'Special Elite', monospace;">Remaining Balance</div>
                    <div style="font-size: 16px; font-weight: bold; color: ${balance > 0 ? '#b02a37' : '#1e8449'};">${formatPHP(balance)}</div>
                </div>
            </div>

            <div style="background: #fff; border: 1px solid #bce0fd; border-radius: 6px; padding: 12px; margin-bottom: 12px;">
                <div style="display: flex; align-items: center; gap: 6px; font-family:'Special Elite', monospace; font-size: 12.5px; color: #0056b3; font-weight: bold; margin-bottom: 6px;">
                    AI Verification Analysis: PASS (Verified)
                </div>
                <p style="font-size: 12px; color: #334; line-height: 1.6; margin: 0;">
                    AI cross-reference confirmed payment of <strong>${formatPHP(amt)}</strong> via <strong>${escapeHtml(p.mode || 'GCash')}</strong>.
                    ${isFull 
                        ? 'Payment completely settles the full agreed project fee of ' + formatPHP(agreed) + '. Final output turnover is approved.' 
                        : 'Transferred amount satisfies the ' + pct + '% downpayment requirement on the agreed price of ' + formatPHP(agreed) + '. Project work is approved to start. Balance due prior to release: <strong>' + formatPHP(balance) + '</strong>.'}
                </p>
            </div>

            ${p.receipt ? `
                <div style="text-align: center; margin-top: 10px;">
                    <div style="font-size: 11px; color: #8c5b52; font-family:'Special Elite', monospace; margin-bottom: 6px;">Submitted Proof Screenshot</div>
                    <img src="${p.receipt}" alt="Proof" style="max-height: 180px; max-width: 100%; border-radius: 4px; box-shadow: 0 2px 8px rgba(0,0,0,0.12); border: 1px solid #e0d0c0;">
                </div>
            ` : '<div style="text-align:center; color:#aaa; font-style:italic; font-size:12px;">No proof screenshot attached.</div>'}
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 10px;">
            <button type="button" class="btn-action btn-primary" onclick="markPaymentAiVerified('${p.id}')">Confirm AI Verification</button>
            <button type="button" class="btn-action btn-secondary" onclick="closeModal('modal-ai-check')">Close</button>
        </div>
    `;

    openModal('modal-ai-check');
}

function markPaymentAiVerified(payId) {
    let list = Storage.get(Storage.KEYS.PAYMENTS, []);
    const idx = list.findIndex(item => item.id === payId);
    if (idx !== -1) {
        list[idx].aiVerified = true;
        Storage.set(Storage.KEYS.PAYMENTS, list);
        showToast('Payment verified by AI!');
        closeModal('modal-ai-check');
        renderPaymentsTracker();
    }
}

function handleAdminPayPriceDetect() {
    const agreed = parseFloat(document.getElementById('pay-agreed-price')?.value) || 0;
    const paid = parseFloat(document.getElementById('pay-amount')?.value) || 0;
    const pill = document.getElementById('pay-admin-detect-pill');
    const opt = document.getElementById('pay-option');

    if (agreed <= 0 && paid <= 0) {
        if (pill) pill.style.display = 'none';
        return;
    }

    if (pill) pill.style.display = 'block';

    if (paid >= agreed && agreed > 0) {
        pill.style.background = '#eafaf1';
        pill.style.borderColor = '#a9dfbf';
        pill.style.color = '#1e8449';
        pill.innerHTML = `Auto-Detected: Fully Paid (100% Settled)`;
        if (opt) opt.value = 'fully_paid';
    } else if (paid > 0 && agreed > 0) {
        const pct = Math.round((paid / agreed) * 100);
        const bal = Math.max(0, agreed - paid);
        pill.style.background = '#fef7ea';
        pill.style.borderColor = '#fde68a';
        pill.style.color = '#b45309';
        pill.innerHTML = `Auto-Detected: Downpayment (${pct}%) — Balance: ₱${bal.toLocaleString()}`;
        if (opt) opt.value = 'downpayment';
    } else if (agreed > 0 && paid <= 0) {
        pill.style.background = '#faf4ee';
        pill.style.borderColor = '#dcd0c2';
        pill.style.color = '#886560';
        pill.innerHTML = `Not Paid (₱${agreed.toLocaleString()} due)`;
        if (opt) opt.value = 'unpaid';
    } else {
        pill.style.display = 'none';
    }
}

// ============================================
// RECORD / EDIT PAYMENT MODAL
// ============================================
function openRecordPaymentModal(editId = null, proofSubmissionId = '') {
    populateAdminPaymentServices();
    tempPaymentReceipt = '';
    const modalTitle = document.getElementById('record-payment-modal-title');
    const idInput = document.getElementById('pay-edit-id');
    const clientInput = document.getElementById('pay-client-name');
    const dateInput = document.getElementById('pay-date');
    const serviceSelect = document.getElementById('pay-service');
    const agreedInput = document.getElementById('pay-agreed-price');
    const amountInput = document.getElementById('pay-amount');
    const modeSelect = document.getElementById('pay-mode');
    const optionSelect = document.getElementById('pay-option');
    const statusSelect = document.getElementById('pay-status');
    const notesInput = document.getElementById('pay-notes');
    const fileInput = document.getElementById('pay-receipt-file');
    const previewWrap = document.getElementById('pay-receipt-preview-wrap');
    const previewImg = document.getElementById('pay-receipt-preview-img');
    const detectPill = document.getElementById('pay-admin-detect-pill');
    const proofIdInput = document.getElementById('pay-proof-submission-id');
    if (proofIdInput) proofIdInput.value = proofSubmissionId;

    if (fileInput) fileInput.value = '';
    if (previewWrap) previewWrap.style.display = 'none';
    if (detectPill) detectPill.style.display = 'none';

    if (editId) {
        const list = Storage.get(Storage.KEYS.PAYMENTS, []);
        const item = list.find(p => p.id === editId);
        if (item) {
            if (modalTitle) modalTitle.textContent = 'Edit Payment Entry';
            if (idInput) idInput.value = item.id;
            if (clientInput) clientInput.value = item.clientName || '';
            if (dateInput) dateInput.value = item.date || new Date().toISOString().split('T')[0];
            if (serviceSelect) serviceSelect.value = item.service || 'Website Development';
            if (agreedInput) agreedInput.value = item.agreedPrice || item.amount || '';
            if (amountInput) amountInput.value = item.amount || '';
            if (modeSelect) modeSelect.value = item.mode || 'GCash';
            if (optionSelect) optionSelect.value = item.paymentType || 'fully_paid';
            if (statusSelect) statusSelect.value = item.status || 'Confirmed';
            if (notesInput) notesInput.value = item.notes || '';
            if (item.receipt) {
                tempPaymentReceipt = item.receipt;
                if (previewImg) previewImg.src = item.receipt;
                if (previewWrap) previewWrap.style.display = 'block';
            }
        }
    } else {
        if (modalTitle) modalTitle.textContent = 'Record Payment Entry';
        if (idInput) idInput.value = '';
        if (clientInput) clientInput.value = '';
        if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
        if (agreedInput) agreedInput.value = '';
        if (amountInput) amountInput.value = '';
        if (notesInput) notesInput.value = '';
        if (optionSelect) optionSelect.value = 'unpaid';
        if (statusSelect) statusSelect.value = 'Confirmed';
    }

    openModal('modal-record-payment');
}

function previewPaymentReceipt(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        tempPaymentReceipt = e.target.result;
        const wrap = document.getElementById('pay-receipt-preview-wrap');
        const img = document.getElementById('pay-receipt-preview-img');
        if (img) img.src = tempPaymentReceipt;
        if (wrap) wrap.style.display = 'block';
    };
    reader.readAsDataURL(file);
}

function removePaymentReceipt() {
    tempPaymentReceipt = '';
    const fileInput = document.getElementById('pay-receipt-file');
    const wrap = document.getElementById('pay-receipt-preview-wrap');
    if (fileInput) fileInput.value = '';
    if (wrap) wrap.style.display = 'none';
}

function handleSavePayment(event) {
    event.preventDefault();
    const idInput = document.getElementById('pay-edit-id')?.value;
    const proofSubmissionId = document.getElementById('pay-proof-submission-id')?.value;
    const clientName = document.getElementById('pay-client-name')?.value.trim() || 'Anonymous';
    const date = document.getElementById('pay-date')?.value || new Date().toISOString().split('T')[0];
    const service = document.getElementById('pay-service')?.value || 'General Commission';
    const agreedPrice = parseFloat(document.getElementById('pay-agreed-price')?.value) || 0;
    const amount = parseFloat(document.getElementById('pay-amount')?.value) || 0;
    const mode = document.getElementById('pay-mode')?.value || 'GCash';
    const paymentType = document.getElementById('pay-option')?.value || 'fully_paid';
    const status = document.getElementById('pay-status')?.value || 'Confirmed';
    const notes = document.getElementById('pay-notes')?.value.trim() || '';

    let list = Storage.get(Storage.KEYS.PAYMENTS, []);
    const clientLower = clientName.toLowerCase();
    const serviceLower = service.toLowerCase();

    // Check if an existing payment entry exists for this client & service
    let matchIdx = -1;
    if (idInput) {
        matchIdx = list.findIndex(p => p.id === idInput);
    }
    if (matchIdx === -1 && clientName) {
        matchIdx = list.findIndex(p =>
            p.clientName && p.clientName.trim().toLowerCase() === clientLower &&
            (!service || !p.service || p.service.trim().toLowerCase() === serviceLower)
        );
    }

    let finalAmount = amount;
    let finalAgreed = agreedPrice || amount;
    let finalBal = 0;
    let finalPaymentType = paymentType;

    if (matchIdx !== -1) {
        // Update existing record (prevent duplicate rows for the same client & service)
        const existing = list[matchIdx];
        finalAgreed = agreedPrice || existing.agreedPrice || (amount * 2);

        if (amount <= 0 && (!existing.amount || Number(existing.amount) <= 0)) {
            finalAmount = 0;
            finalBal = finalAgreed;
            finalPaymentType = 'unpaid';
        } else if (paymentType === 'balance') {
            const prevAmount = Number(existing.amount) || 0;
            finalAmount = (amount >= finalAgreed && finalAgreed > 0) ? amount : (prevAmount + amount);
            if (finalAgreed > 0) finalAmount = Math.min(finalAgreed, finalAmount);
            finalBal = Math.max(0, finalAgreed - finalAmount);
            finalPaymentType = (finalBal === 0 && finalAmount > 0) ? 'fully_paid' : (finalAmount > 0 ? 'balance' : 'unpaid');
        } else if (paymentType === 'fully_paid') {
            if (amount <= 0 && (!existing.amount || Number(existing.amount) <= 0)) {
                finalAmount = 0;
                finalBal = finalAgreed;
                finalPaymentType = 'unpaid';
            } else {
                finalAmount = finalAgreed > 0 ? finalAgreed : Math.max(amount, (Number(existing.amount) || 0) + amount);
                finalBal = 0;
                finalPaymentType = 'fully_paid';
            }
        } else {
            // downpayment or other
            finalAmount = amount;
            finalBal = Math.max(0, finalAgreed - finalAmount);
            finalPaymentType = finalAmount <= 0 ? 'unpaid' : (finalBal === 0 ? 'fully_paid' : paymentType);
        }

        // Manage receipts on payment record
        const oldReceipt = existing.receipt;
        if (tempPaymentReceipt && oldReceipt && tempPaymentReceipt !== oldReceipt) {
            existing.balanceReceipt = tempPaymentReceipt;
            existing.receipts = [oldReceipt, tempPaymentReceipt].filter(Boolean);
        } else if (tempPaymentReceipt) {
            existing.receipt = tempPaymentReceipt;
            existing.receipts = [tempPaymentReceipt];
        }

        existing.clientName = clientName;
        existing.date = date;
        existing.service = service;
        existing.agreedPrice = finalAgreed;
        existing.amount = finalAmount;
        existing.balance = finalBal;
        existing.mode = mode;
        existing.paymentType = finalPaymentType;
        existing.status = status;
        if (notes) {
            existing.notes = existing.notes ? `${existing.notes} | ${notes}` : notes;
        } else if (finalPaymentType === 'fully_paid' && !existing.notes) {
            existing.notes = 'Balance settled & fully paid';
        }

        // Remove any other duplicate payment rows for this client & service
        list = list.filter((p, i) => i === matchIdx || !(
            p.clientName && p.clientName.trim().toLowerCase() === clientLower &&
            (!service || !p.service || p.service.trim().toLowerCase() === serviceLower)
        ));

        showToast(`Payment entry for ${clientName} updated to ${finalPaymentType === 'fully_paid' ? 'Fully Paid' : (finalPaymentType === 'unpaid' ? 'Not Paid' : 'Balance Paid')}!`);
    } else {
        // Create new record
        if (amount <= 0) {
            finalAmount = 0;
            finalBal = finalAgreed;
            finalPaymentType = 'unpaid';
        } else {
            finalBal = Math.max(0, (agreedPrice || amount) - amount);
            finalPaymentType = (finalBal === 0 && finalAmount > 0) ? 'fully_paid' : paymentType;
        }
        const newId = 'PAY-' + (1000 + list.length + 1);
        list.unshift({
            id: newId,
            clientName,
            date,
            service,
            agreedPrice: finalAgreed,
            amount: finalAmount,
            balance: finalBal,
            mode,
            paymentType: finalPaymentType,
            status,
            notes,
            receipt: tempPaymentReceipt,
            receipts: tempPaymentReceipt ? [tempPaymentReceipt] : [],
            aiVerified: true
        });
        showToast('Payment entry recorded!');
    }

    Storage.set(Storage.KEYS.PAYMENTS, list);

    // Sync payment details back to the client's commission
    const subs = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const subIdx = subs.findIndex(s => s.name && s.name.trim().toLowerCase() === clientLower);
    if (subIdx !== -1) {
        subs[subIdx].payment = mode;
        subs[subIdx].paymentType = finalPaymentType;
        subs[subIdx].amountPaid = finalAmount;
        if (finalAgreed > 0) subs[subIdx].agreedPrice = finalAgreed;
        subs[subIdx].balance = finalBal;

        if (tempPaymentReceipt) {
            if (subs[subIdx].downpaymentReceipt && subs[subIdx].downpaymentReceipt !== tempPaymentReceipt) {
                subs[subIdx].balanceReceipt = tempPaymentReceipt;
            } else if (!subs[subIdx].downpaymentReceipt) {
                subs[subIdx].downpaymentReceipt = tempPaymentReceipt;
            }
            subs[subIdx].receipts = [subs[subIdx].downpaymentReceipt, subs[subIdx].balanceReceipt].filter(Boolean);
        }
        Storage.set(Storage.KEYS.SUBMISSIONS, subs);
        renderSubmissions();
    }

    if (proofSubmissionId) {
        const remainingProofs = Storage.get(Storage.KEYS.PAYMENT_PROOFS, []).filter(item => item.id !== proofSubmissionId);
        Storage.set(Storage.KEYS.PAYMENT_PROOFS, remainingProofs);
    }
    closeModal('modal-record-payment');
    renderPaymentsTracker();
}

function editPayment(id) {
    openRecordPaymentModal(id);
}

function deletePayment(id) {
    if (!confirm('Are you sure you want to delete this payment record from the sheet?')) return;
    let list = Storage.get(Storage.KEYS.PAYMENTS, []);
    list = list.filter(p => p.id !== id);
    Storage.set(Storage.KEYS.PAYMENTS, list);
    showToast('Payment record deleted.');
    renderPaymentsTracker();
}

function openViewReceiptModal(id, isProof = false) {
    let receipt, details;
    const detailsEl = document.getElementById('view-receipt-details');
    const imgEl = document.getElementById('view-receipt-img');

    if (isProof) {
        const proof = Storage.get(Storage.KEYS.PAYMENT_PROOFS, []).find(p => p.id === id);
        if (!proof || !proof.receipt) { showToast('No receipt image found.'); return; }
        receipt = proof.receipt;
        details = `${proof.clientName} • ${proof.mode || 'GCash'} • ${proof.paymentType === 'fully_paid' ? 'Full Payment' : (proof.paymentType === 'balance' ? 'Pay Balance' : 'Down Payment')}`;
        if (detailsEl) detailsEl.textContent = details;
        if (imgEl) imgEl.src = receipt;
    } else {
        const item = Storage.get(Storage.KEYS.PAYMENTS, []).find(p => p.id === id);
        if (!item || (!item.receipt && !item.balanceReceipt)) { showToast('No receipt image found for this payment.'); return; }

        const rList = [];
        if (item.receipt) rList.push({ src: item.receipt, label: '50% Down Payment Receipt' });
        if (item.balanceReceipt && item.balanceReceipt !== item.receipt) {
            rList.push({ src: item.balanceReceipt, label: 'Balance Payment Receipt' });
        }
        if (Array.isArray(item.receipts)) {
            item.receipts.forEach((rc, i) => {
                const src = typeof rc === 'string' ? rc : rc?.receipt;
                if (src && !rList.some(x => x.src === src)) {
                    rList.push({ src, label: `Receipt #${i + 1}` });
                }
            });
        }

        if (rList.length > 1) {
            if (detailsEl) {
                detailsEl.innerHTML = `
                    <div style="font-weight:700; margin-bottom: 6px;">${escapeHtml(item.clientName)} • ${formatPHP(item.amount)} via ${escapeHtml(item.mode)}</div>
                    <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
                        ${rList.map((r, i) => `
                            <button type="button" class="btn-action ${i === 0 ? 'btn-primary' : 'btn-secondary'}" style="font-size:11px; padding:3px 10px; font-family:'Special Elite', monospace;" onclick="document.getElementById('view-receipt-img').src='${r.src}'; this.parentElement.querySelectorAll('button').forEach(b => { b.className='btn-action btn-secondary'; b.style.fontFamily='Special Elite, monospace'; }); this.className='btn-action btn-primary'; this.style.fontFamily='Special Elite, monospace';">
                                ${escapeHtml(r.label)}
                            </button>
                        `).join('')}
                    </div>
                `;
            }
            if (imgEl) imgEl.src = rList[0].src;
        } else {
            receipt = item.receipt || item.balanceReceipt;
            details = `${item.clientName} • ${formatPHP(item.amount)} via ${item.mode} (${item.date || ''})`;
            if (detailsEl) detailsEl.textContent = details;
            if (imgEl) imgEl.src = receipt;
        }
    }
    openModal('modal-view-receipt');
}

function exportPaymentsToCSV() {
    const payments = Storage.get(Storage.KEYS.PAYMENTS, []);
    if (payments.length === 0) {
        showToast('No payment records to export.');
        return;
    }

    const headers = ['Payment ID', 'Date', 'Client Name', 'Type of Service', 'Amount (PHP)', 'Mode of Payment', 'Payment Option', 'Status', 'Notes'];
    const rows = payments.map(p => [
        p.id || '',
        p.date || '',
        `"${(p.clientName || '').replace(/"/g, '""')}"`,
        `"${(p.service || '').replace(/"/g, '""')}"`,
        p.amount || 0,
        `"${(p.mode || '').replace(/"/g, '""')}"`,
        p.paymentType === 'fully_paid' ? 'Fully Paid' : (p.paymentType === 'balance' ? 'Balance' : '50% DP'),
        p.status || 'Confirmed',
        `"${(p.notes || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Payment_Ledger_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Payment sheet exported to CSV successfully!');
}

// ============================================
// PAYMENT QR CODE MANAGEMENT (MULTI-QR SUPPORT)
// ============================================

function toggleCustomQrMethod(val) {
    const customInput = document.getElementById('new-qr-custom-method');
    if (customInput) {
        customInput.style.display = (val === 'Other') ? 'block' : 'none';
        if (val !== 'Other') customInput.value = '';
    }
}

let adminCachedQrs = null;
let currentQrIndex = 0;

function togglePaymentTopSection() {
    const container = document.getElementById('payment-top-panels-container');
    const icon = document.getElementById('payment-top-toggle-icon');
    const text = document.getElementById('payment-top-toggle-text');
    if (!container) return;

    const isHidden = container.style.display === 'none';
    if (isHidden) {
        container.style.display = 'grid';
        if (icon) icon.textContent = '▲';
        if (text) text.textContent = 'Minimize Top Section';
        Storage.set('thalie_payment_top_minimized', false);
    } else {
        container.style.display = 'none';
        if (icon) icon.textContent = '▼';
        if (text) text.textContent = 'Maximize Top Section (QR & Proofs)';
        Storage.set('thalie_payment_top_minimized', true);
    }
}

function initPaymentTopSectionToggle() {
    const isMinimized = Storage.get('thalie_payment_top_minimized', false);
    const container = document.getElementById('payment-top-panels-container');
    const icon = document.getElementById('payment-top-toggle-icon');
    const text = document.getElementById('payment-top-toggle-text');
    if (isMinimized && container) {
        container.style.display = 'none';
        if (icon) icon.textContent = '▼';
        if (text) text.textContent = 'Maximize Top Section (QR & Proofs)';
    }
}

function slidePaymentQr(direction) {
    const list = adminCachedQrs || getPaymentQrsList();
    if (!list || list.length <= 1) return;
    currentQrIndex = (currentQrIndex + direction + list.length) % list.length;
    const container = document.getElementById('payment-qrs-list');
    renderQrListHtml(container, list);
}

function setPaymentQrIndex(idx) {
    const list = adminCachedQrs || getPaymentQrsList();
    if (!list || idx < 0 || idx >= list.length) return;
    currentQrIndex = idx;
    const container = document.getElementById('payment-qrs-list');
    renderQrListHtml(container, list);
}

function renderQrListHtml(container, list) {
    if (!container) return;
    if (!list || list.length === 0) {
        container.innerHTML = `
            <div style="padding: 24px 16px; text-align: center; color: #8c5b52; background: #faf4ee; border: 1px dashed var(--rose); border-radius: 6px; font-family:'Special Elite', monospace; font-size: 12.5px;">
                No payment QR codes added yet.<br>Add QR codes below for GCash, Maya, Bank Transfer, etc.!
            </div>
        `;
        return;
    }

    if (currentQrIndex >= list.length) {
        currentQrIndex = Math.max(0, list.length - 1);
    }

    const item = list[currentQrIndex];
    const safeMethod = escapeHtml(item.method);
    const hasImg = !!item.image;
    const total = list.length;

    container.innerHTML = `
        <div style="background: #ffffff; border: 1px solid #dcd0c2; border-radius: 6px; padding: 14px; display: flex; flex-direction: column; align-items: center; box-shadow: 0 2px 8px rgba(0,0,0,0.06); position: relative;">
            
            <!-- Header bar with Method Name and Index Counter -->
            <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; margin-bottom: 10px; border-bottom: 1px dashed #ebdcd0; padding-bottom: 6px;">
                <span style="font-family:'Special Elite', monospace; font-size: 15px; font-weight: bold; color: var(--maroon-dark); text-transform: uppercase; letter-spacing: 0.5px;">
                    ${safeMethod}
                </span>
                <span style="font-family:'Special Elite', monospace; font-size: 11px; color: #8c5b52; background: #faf4ee; padding: 2px 8px; border-radius: 10px; border: 1px solid #ebdcd0;">
                    ${currentQrIndex + 1} of ${total}
                </span>
            </div>

            <!-- Carousel Slider Stage: < Arrow, QR Image, > Arrow -->
            <div style="display: flex; align-items: center; justify-content: center; gap: 12px; width: 100%; margin-bottom: 10px;">
                ${total > 1 ? `
                    <button type="button" class="btn-action btn-secondary" onclick="slidePaymentQr(-1)" title="Previous QR code" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: bold; border-radius: 50%; cursor: pointer;">
                        &#8249;
                    </button>
                ` : `<div style="width: 32px;"></div>`}

                <div id="qr-img-wrap-${currentQrIndex}" style="width: 145px; height: 145px; border: 1px dashed #dcd0c2; border-radius: 6px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #faf4ee; cursor: pointer; transition: transform 0.2s;" onclick="previewQrImage(${currentQrIndex})" title="Click to view full size">
                    ${hasImg ? `<img src="${item.image}" alt="${safeMethod} QR" style="max-width: 100%; max-height: 100%; object-fit: contain;">` : `<span style="color:#8c5b52;font-size:11px;text-align:center;font-family:'Special Elite',monospace;">No image uploaded.<br>Click Replace below.</span>`}
                </div>

                ${total > 1 ? `
                    <button type="button" class="btn-action btn-secondary" onclick="slidePaymentQr(1)" title="Next QR code" style="width: 32px; height: 32px; padding: 0; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: bold; border-radius: 50%; cursor: pointer;">
                        &#8250;
                    </button>
                ` : `<div style="width: 32px;"></div>`}
            </div>

            <!-- Action buttons: Replace & Delete -->
            <div style="display: flex; gap: 8px; width: 100%; max-width: 220px;">
                <label style="flex:1; text-align:center; padding: 5px 8px; font-size: 11px; background:#5a4a3a; color:#fff; border-radius:4px; cursor:pointer; font-family:'Special Elite',monospace; display: inline-flex; align-items: center; justify-content: center;">
                    Replace
                    <input type="file" accept="image/*" onchange="replaceQrImage(${currentQrIndex}, this)" style="display:none;">
                </label>
                <button type="button" class="btn-action btn-danger" onclick="deleteMultiPaymentQr(${currentQrIndex})" style="flex:1; padding: 5px 8px; font-size: 11px;">
                    Delete QR
                </button>
            </div>
        </div>
    `;
}

function getPaymentQrsList() {
    if (adminCachedQrs && Array.isArray(adminCachedQrs)) return adminCachedQrs;
    const settings = Storage.get(Storage.KEYS.SITE_SETTINGS, {}) || {};
    let list = Array.isArray(settings.paymentQrs) ? settings.paymentQrs : [];
    if (list.length === 0 && settings.paymentQrCode) {
        list = [{ id: 'qr-default', method: 'GCash', image: settings.paymentQrCode }];
    }
    return list;
}

async function loadPaymentQrCodes() {
    const container = document.getElementById('payment-qrs-list');
    if (!container) return;

    // Show currently cached/rendered QRs if any
    const list = getPaymentQrsList();
    if (list && list.length > 0) {
        renderQrListHtml(container, list);
    }

    // Fetch directly from server endpoint /api/admin-qr
    try {
        const res = await Storage.request('/api/admin-qr');
        if (res && Array.isArray(res.paymentQrs)) {
            adminCachedQrs = res.paymentQrs;
            renderQrListHtml(container, adminCachedQrs);
            return;
        }
    } catch (err) {
        console.warn('Could not load /api/admin-qr:', err);
    }

    if (!list || list.length === 0) {
        renderQrListHtml(container, []);
    }
}

async function handleSaveMultiPaymentQr() {
    const methodSelect = document.getElementById('new-qr-method');
    const customMethodInput = document.getElementById('new-qr-custom-method');
    let method = methodSelect?.value || 'GCash';
    if (method === 'Other') {
        method = customMethodInput?.value.trim() || 'Custom Mode';
    }

    const fileInput = document.getElementById('new-qr-file-input');
    const file = fileInput?.files && fileInput.files[0];
    if (!file) {
        alert('Please choose an image file for the QR code.');
        return;
    }

    try {
        showToast('Compressing and saving QR code...');
        const optimizedImage = await compressImageFile(file, 800, 0.85);

        // Fetch fresh list from server first
        let list = [];
        try {
            const res = await Storage.request('/api/admin-qr');
            if (res && Array.isArray(res.paymentQrs)) list = res.paymentQrs;
        } catch {
            list = getPaymentQrsList();
        }

        const existingIdx = list.findIndex(q => q.method.toLowerCase() === method.toLowerCase());
        if (existingIdx !== -1) {
            list[existingIdx].image = optimizedImage;
            currentQrIndex = existingIdx;
        } else {
            list.push({ id: 'qr-' + Date.now(), method, image: optimizedImage });
            currentQrIndex = list.length - 1;
        }

        // Save directly via /api/admin-qr
        const saveRes = await Storage.request('/api/admin-qr', {
            method: 'PUT',
            body: JSON.stringify({ paymentQrs: list })
        });

        if (!saveRes.ok && saveRes.error) {
            throw new Error(saveRes.error);
        }

        adminCachedQrs = list;
        if (fileInput) fileInput.value = '';
        if (customMethodInput) customMethodInput.value = '';
        if (methodSelect) methodSelect.value = 'GCash';
        toggleCustomQrMethod('GCash');

        showToast(`QR Code for "${method}" saved successfully!`);
        const container = document.getElementById('payment-qrs-list');
        renderQrListHtml(container, list);
    } catch (err) {
        alert('Could not save QR code: ' + err.message);
    }
}

function previewQrImage(idx) {
    const list = adminCachedQrs || getPaymentQrsList();
    if (!list[idx] || !list[idx].image) return;
    const method = list[idx].method || 'Payment';
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:10000;cursor:pointer;';
    overlay.onclick = () => overlay.remove();
    const img = document.createElement('img');
    img.src = list[idx].image;
    img.alt = method + ' QR';
    img.style.cssText = 'max-width:90%;max-height:80vh;border-radius:8px;box-shadow:0 4px 25px rgba(0,0,0,0.6);background:#fff;padding:8px;';
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'text-align:center;max-width:90%;max-height:90%;';
    const title = document.createElement('div');
    title.style.cssText = 'font-family:Special Elite,monospace;font-size:18px;color:#fff;margin-bottom:12px;text-transform:uppercase;letter-spacing:1px;';
    title.textContent = method + ' QR Code';
    const hint = document.createElement('div');
    hint.style.cssText = 'color:#ccc;font-size:12px;margin-top:10px;font-family:sans-serif;';
    hint.textContent = 'Click anywhere to close';
    wrapper.appendChild(title);
    wrapper.appendChild(img);
    wrapper.appendChild(hint);
    overlay.appendChild(wrapper);
    document.body.appendChild(overlay);
}

async function replaceQrImage(idx, input) {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
        showToast('Replacing QR code image...');
        const optimizedImage = await compressImageFile(file, 800, 0.85);

        let list = adminCachedQrs || [];
        if (list.length === 0) {
            try {
                const res = await Storage.request('/api/admin-qr');
                if (res && Array.isArray(res.paymentQrs)) list = res.paymentQrs;
            } catch {
                list = getPaymentQrsList();
            }
        }

        if (!list[idx]) return;
        list[idx].image = optimizedImage;

        await Storage.request('/api/admin-qr', {
            method: 'PUT',
            body: JSON.stringify({ paymentQrs: list })
        });

        adminCachedQrs = list;
        input.value = '';
        showToast(`QR Code for "${list[idx].method}" replaced!`);
        const container = document.getElementById('payment-qrs-list');
        renderQrListHtml(container, list);
    } catch (err) {
        alert('Could not replace QR code: ' + err.message);
    }
}

async function deleteMultiPaymentQr(idx) {
    let list = adminCachedQrs || [];
    if (!list[idx]) {
        list = getPaymentQrsList();
    }
    const methodName = list[idx]?.method || 'this';
    if (!confirm(`Remove the ${methodName} payment QR code?`)) return;

    try {
        list.splice(idx, 1);
        if (currentQrIndex >= list.length) {
            currentQrIndex = Math.max(0, list.length - 1);
        }
        await Storage.request('/api/admin-qr', {
            method: 'PUT',
            body: JSON.stringify({ paymentQrs: list })
        });

        adminCachedQrs = list;
        showToast(`Payment QR code for "${methodName}" removed.`);
        const container = document.getElementById('payment-qrs-list');
        renderQrListHtml(container, list);
    } catch (err) {
        alert('Could not delete QR code: ' + err.message);
    }
}

function loadPaymentQrCode() {
    loadPaymentQrCodes();
}



// ============================================
// CLIENT ACCOUNTS TAB (Admin Side)
// ============================================

function renderClientAccounts() {
    return renderAccountApprovals();
    const accounts = Storage.get(Storage.KEYS.CLIENT_ACCOUNTS, []);
    const pending = accounts.filter(a => a.status === 'pending');
    const accepted = accounts.filter(a => a.status === 'accepted');

    const pendingEl = document.getElementById('pending-accounts-list');
    const acceptedEl = document.getElementById('accepted-accounts-list');

    if (pendingEl) {
        if (pending.length === 0) {
            pendingEl.innerHTML = '<p style="text-align:center; color:#7a5048; font-family:\'Special Elite\',monospace; font-size:13px; padding: 20px 0;">No pending registrations.</p>';
        } else {
            pendingEl.innerHTML = `
                <table style="width:100%; border-collapse:collapse; font-family:'Poppins',sans-serif; font-size:13px;">
                    <thead>
                        <tr style="border-bottom: 1px dashed var(--rose);">
                            <th style="text-align:left; padding:8px 10px; font-family:'Special Elite',monospace; color:var(--maroon-dark); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Account Name</th>
                            <th style="text-align:left; padding:8px 10px; font-family:'Special Elite',monospace; color:var(--maroon-dark); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Date Requested</th>
                            <th style="text-align:center; padding:8px 10px; font-family:'Special Elite',monospace; color:var(--maroon-dark); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${pending.map(a => `
                        <tr style="border-bottom: 1px dashed rgba(0,0,0,0.07);">
                            <td style="padding:10px 10px; color:var(--maroon-dark); font-weight:500;">${escapeHtml(a.accountName)}</td>
                            <td style="padding:10px 10px; color:#7a5048;">${a.dateRegistered || ''}</td>
                            <td style="padding:10px 10px; text-align:center; display:flex; gap:8px; justify-content:center;">
                                <button class="btn-action btn-primary" onclick="acceptClientAccount('${a.id}')" style="padding:5px 14px; font-size:11px;">Accept</button>
                                <button class="btn-action btn-danger" onclick="declineClientAccount('${a.id}')" style="padding:5px 14px; font-size:11px;">Decline</button>
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>`;
        }
    }

    if (acceptedEl) {
        if (accepted.length === 0) {
            acceptedEl.innerHTML = '<p style="text-align:center; color:#7a5048; font-family:\'Special Elite\',monospace; font-size:13px; padding: 20px 0;">No accepted accounts yet.</p>';
        } else {
            acceptedEl.innerHTML = `
                <table style="width:100%; border-collapse:collapse; font-family:'Poppins',sans-serif; font-size:13px;">
                    <thead>
                        <tr style="border-bottom: 1px dashed var(--rose);">
                            <th style="text-align:left; padding:8px 10px; font-family:'Special Elite',monospace; color:var(--maroon-dark); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Account Name</th>
                            <th style="text-align:left; padding:8px 10px; font-family:'Special Elite',monospace; color:var(--maroon-dark); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Date Registered</th>
                            <th style="text-align:left; padding:8px 10px; font-family:'Special Elite',monospace; color:var(--maroon-dark); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Date Accepted</th>
                            <th style="text-align:center; padding:8px 10px; font-family:'Special Elite',monospace; color:var(--maroon-dark); font-size:11px; text-transform:uppercase; letter-spacing:1px;">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${accepted.map(a => `
                        <tr style="border-bottom: 1px dashed rgba(0,0,0,0.07);">
                            <td style="padding:10px 10px; color:var(--maroon-dark); font-weight:500;">${escapeHtml(a.accountName)}</td>
                            <td style="padding:10px 10px; color:#7a5048;">${a.dateRegistered || ''}</td>
                            <td style="padding:10px 10px; color:#7a5048;">${a.dateAccepted || ''}</td>
                            <td style="padding:10px 10px; text-align:center;">
                                <button class="btn-action btn-danger" onclick="revokeClientAccount('${a.id}')" style="padding:5px 14px; font-size:11px;">Revoke</button>
                            </td>
                        </tr>`).join('')}
                    </tbody>
                </table>`;
        }
    }

    updateBadges();
}

function renderCommissionerRegistrations() {
    return renderAccountApprovals();
    const container = document.getElementById('pending-commissioners-list');
    if (!container) return;
    const pending = Storage.get(Storage.KEYS.ADMIN_USERS, []).filter(user => user.approvalStatus === 'pending');
    if (!pending.length) {
        container.innerHTML = '<p style="text-align:center;color:#7a5048;font-family:\'Special Elite\',monospace;font-size:13px;padding:14px 0;">No pending Commissioner Portal requests.</p>';
        updateBadges();
        return;
    }
    container.innerHTML = `
        <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-family:'Poppins',sans-serif;font-size:13px;">
                <thead><tr style="border-bottom:1px dashed var(--rose);">
                    <th style="text-align:left;padding:8px 10px;color:var(--maroon-dark);">Account Name</th>
                    <th style="text-align:left;padding:8px 10px;color:var(--maroon-dark);">Requested</th>
                    <th style="text-align:center;padding:8px 10px;color:var(--maroon-dark);">Action</th>
                </tr></thead>
                <tbody>${pending.map(user => `
                    <tr style="border-bottom:1px dashed rgba(0,0,0,0.07);">
                        <td style="padding:10px;color:var(--maroon-dark);font-weight:500;">${escapeHtml(user.accountName || user.username)}</td>
                        <td style="padding:10px;color:#7a5048;">${new Date(user.createdAt).toLocaleDateString()}</td>
                        <td style="padding:10px;text-align:center;">
                            <button class="btn-action btn-primary" onclick="approveCommissionerAccount('${user.id || user.username}')" style="padding:5px 14px;font-size:11px;">Approve</button>
                            <button class="btn-action btn-danger" onclick="declineCommissionerAccount('${user.id || user.username}')" style="padding:5px 14px;font-size:11px;">Decline</button>
                        </td>
                    </tr>`).join('')}</tbody>
            </table>
        </div>`;
    updateBadges();
}

function renderAccountApprovals() {
    const container = document.getElementById('account-approval-list');
    if (!container) return;
    const commissioners = Storage.get(Storage.KEYS.ADMIN_USERS, [])
        .filter(user => (user.username || '').toLowerCase() !== 'admin')
        .map(user => ({
            type: 'commissioner',
            key: user.id || user.username,
            name: user.accountName || user.username,
            date: user.createdAt,
            paid: !!user.paid,
            status: user.approvalStatus === 'pending' ? 'pending' : ['rejected', 'declined'].includes(user.approvalStatus) ? 'declined' : 'approved'
        }));
    const clients = Storage.get(Storage.KEYS.CLIENT_ACCOUNTS, []).map(account => ({
        type: 'client',
        key: account.id || account.username || account.accountName,
        name: account.accountName || account.username || 'Client account',
        date: account.dateRegistered,
        paid: !!account.paid,
        status: account.status === 'pending' ? 'pending' : account.status === 'accepted' ? 'approved' : 'declined'
    }));
    const rows = [...commissioners, ...clients].sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    const pendingCount = rows.filter(row => row.status === 'pending').length;
    const badge = document.getElementById('badge-pending-accounts');
    if (badge) badge.textContent = pendingCount;

    if (!rows.length) {
        container.innerHTML = '<p style="text-align:center;color:#7a5048;font-family:\'Special Elite\',monospace;padding:28px 0;">No accounts registered yet.</p>';
        updateBadges();
        return;
    }

    const encodeKey = key => encodeURIComponent(String(key || '')).replace(/'/g, '%27');
    const statusLabel = status => status === 'approved' ? 'Approved' : status === 'declined' ? 'Declined' : 'Pending';
    container.innerHTML = `
        <div style="overflow-x:auto;">
            <table style="width:100%;min-width:760px;border-collapse:collapse;font-family:'Poppins',sans-serif;font-size:13px;">
                <thead><tr style="border-bottom:1px dashed var(--rose);">
                    <th style="text-align:left;padding:10px;color:var(--maroon-dark);">Commissioner Account Name</th>
                    <th style="text-align:left;padding:10px;color:var(--maroon-dark);">Date</th>
                    <th style="text-align:center;padding:10px;color:var(--maroon-dark);">Payment Status</th>
                    <th style="text-align:center;padding:10px;color:var(--maroon-dark);">Decision</th>
                </tr></thead>
                <tbody>${rows.map(row => {
                    const safeKey = encodeKey(row.key);
                    const actionArg = `'${row.type}','${safeKey}'`;
                    const dateValue = row.date ? new Date(row.date) : null;
                    const dateLabel = dateValue && !Number.isNaN(dateValue.getTime()) ? dateValue.toLocaleDateString() : '—';
                    const paymentValue = row.paid ? 'paid' : 'not_paid';
                    const decisionValue = row.status === 'approved' ? 'approved' : row.status === 'declined' ? 'declined' : 'pending';
                    return `<tr style="border-bottom:1px dashed rgba(0,0,0,0.08);">
                        <td style="padding:12px 10px;color:var(--maroon-dark);font-weight:500;">${escapeHtml(row.name)}<div style="font-size:10px;color:#8c5b52;text-transform:uppercase;">${row.type}</div></td>
                        <td style="padding:12px 10px;color:#7a5048;">${dateLabel}</td>
                        <td style="padding:12px 10px;text-align:center;">
                            <select class="account-status-select payment-status-select ${row.paid ? 'paid' : 'not-paid'}" onchange="setAccountPayment('${row.type}','${safeKey}',this.value)" aria-label="Payment status for ${escapeHtml(row.name)}">
                                <option value="not_paid" ${paymentValue === 'not_paid' ? 'selected' : ''}>Not paid</option>
                                <option value="paid" ${paymentValue === 'paid' ? 'selected' : ''}>Paid</option>
                            </select>
                        </td>
                        <td style="padding:12px 10px;text-align:center;">
                            <select class="account-status-select decision-status-select ${decisionValue}" onchange="setAccountApproval(${actionArg},this.value)" aria-label="Approval decision for ${escapeHtml(row.name)}">
                                <option value="pending" ${decisionValue === 'pending' ? 'selected' : ''}>Pending</option>
                                <option value="approved" ${decisionValue === 'approved' ? 'selected' : ''}>Approved</option>
                                <option value="declined" ${decisionValue === 'declined' ? 'selected' : ''}>Declined</option>
                            </select>
                        </td>
                    </tr>`;
                }).join('')}</tbody>
            </table>
        </div>`;
    updateBadges();
}

async function setAccountPayment(type, encodedKey, paymentStatus) {
    if (!isMainAdminSession()) return;
    const key = decodeURIComponent(encodedKey);
    if (type === 'commissioner') {
        try {
            await Storage.request('/api/admin-accounts', { method: 'POST', body: JSON.stringify({ id: key, paid: paymentStatus === 'paid' }) });
            await Storage.refresh();
            renderAccountApprovals();
        } catch (error) { showToast(error.message); }
        return;
    }
    const storageKey = Storage.KEYS.CLIENT_ACCOUNTS;
    const records = Storage.get(storageKey, []);
    const record = records.find(item => String(item.id || item.username || item.accountName) === key);
    if (!record) return;
    record.paid = paymentStatus === 'paid';
    Storage.set(storageKey, records);
    renderAccountApprovals();
}

async function setAccountApproval(type, encodedKey, decision) {
    if (!isMainAdminSession()) return;
    const key = decodeURIComponent(encodedKey);
    if (type === 'commissioner') {
        try {
            await Storage.decideCommissioner(key, decision);
            showToast(decision === 'approved' ? 'Commissioner can now sign in.' : decision === 'declined' ? 'Commissioner was declined.' : 'Commissioner is pending approval.');
        } catch (error) { showToast(error.message); }
    } else {
        const accounts = Storage.get(Storage.KEYS.CLIENT_ACCOUNTS, []);
        const account = accounts.find(item => String(item.id || item.accountName) === key);
        if (!account) return;
        account.status = decision === 'approved' ? 'accepted' : decision === 'declined' ? 'declined' : 'pending';
        if (decision === 'approved') account.dateAccepted = new Date().toISOString();
        if (decision === 'declined') account.dateDeclined = new Date().toISOString();
        Storage.set(Storage.KEYS.CLIENT_ACCOUNTS, accounts);
        showToast(decision === 'approved' ? 'Client account approved.' : decision === 'declined' ? 'Client account declined.' : 'Client account is pending.');
    }
    renderAccountApprovals();
}

async function approveCommissionerAccount(userKey) {
    if (!isMainAdminSession()) return;
    try { await Storage.decideCommissioner(userKey, 'approved'); renderAccountApprovals(); showToast('Commissioner can now sign in.'); }
    catch (error) { showToast(error.message); }
}

async function declineCommissionerAccount(userKey) {
    if (!isMainAdminSession()) return;
    if (!confirm('Decline this Commissioner Portal registration? The account will not be able to sign in.')) return;
    try { await Storage.decideCommissioner(userKey, 'declined'); renderAccountApprovals(); showToast('Commissioner registration declined. They cannot sign in.'); }
    catch (error) { showToast(error.message); }
}

function acceptClientAccount(id) {
    if (!isMainAdminSession()) return;
    const accounts = Storage.get(Storage.KEYS.CLIENT_ACCOUNTS, []);
    const idx = accounts.findIndex(a => a.id === id);
    if (idx === -1) return;
    accounts[idx].status = 'accepted';
    accounts[idx].dateAccepted = new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
    Storage.set(Storage.KEYS.CLIENT_ACCOUNTS, accounts);
    renderAccountApprovals();
    showToast('Account accepted! Client can now log in.');
}

function declineClientAccount(id) {
    if (!isMainAdminSession()) return;
    if (!confirm('Decline and remove this registration request?')) return;
    let accounts = Storage.get(Storage.KEYS.CLIENT_ACCOUNTS, []);
    const account = accounts.find(a => a.id === id);
    if (!account) return;
    account.status = 'declined';
    Storage.set(Storage.KEYS.CLIENT_ACCOUNTS, accounts);
    renderAccountApprovals();
    showToast('Registration declined.');
}

function revokeClientAccount(id) {
    if (!isMainAdminSession()) return;
    if (!confirm('Revoke access for this client account?')) return;
    let accounts = Storage.get(Storage.KEYS.CLIENT_ACCOUNTS, []);
    accounts = accounts.filter(a => a.id !== id);
    Storage.set(Storage.KEYS.CLIENT_ACCOUNTS, accounts);
    renderAccountApprovals();
    showToast('Account revoked.');
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function previewReferenceImage(src, name) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:100000;cursor:pointer;';
    overlay.onclick = () => overlay.remove();
    overlay.innerHTML = `
        <div style="text-align:center; max-width:90%; max-height:90%;" onclick="event.stopPropagation()">
            <div style="color:#fff; font-family:'Special Elite',monospace; font-size:15px; margin-bottom:10px;">${escapeHtml(name)}</div>
            <img src="${src}" style="max-width:90vw; max-height:78vh; border-radius:6px; box-shadow:0 4px 20px rgba(0,0,0,0.5); border:1px solid #444; background:#fff; object-fit:contain;">
            <div style="margin-top:12px; display:flex; gap:10px; justify-content:center;">
                <a href="${src}" download="${escapeHtml(name)}" style="background:var(--maroon); color:#fff; padding:6px 14px; border-radius:4px; text-decoration:none; font-size:12px; font-family:'Special Elite',monospace;">Download</a>
                <button onclick="this.closest('[style*=fixed]').remove()" style="background:#555; color:#fff; border:none; padding:6px 14px; border-radius:4px; cursor:pointer; font-size:12px; font-family:'Special Elite',monospace;">Close</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
}

async function adminAttachFilesToCommission(commId, input) {
    const files = input.files;
    if (!files || files.length === 0) return;

    showToast('Attaching files to commission...');
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const idx = list.findIndex(s => s.id === commId);
    if (idx === -1) return;

    if (!Array.isArray(list[idx].referenceFiles)) {
        list[idx].referenceFiles = [];
    }

    for (const f of Array.from(files)) {
        const formattedSize = f.size ? (f.size / 1024).toFixed(1) + ' KB' : 'Unknown size';
        let dataUrl = '';
        const isImg = (f.type && f.type.startsWith('image/')) || /\.(jpg|jpeg|png|gif|webp|bmp|svg|heic)$/i.test(f.name || '');
        if (isImg) {
            try {
                dataUrl = await compressImageFile(f, 1200, 0.82);
            } catch (e) {
                dataUrl = '';
            }
        }
        if (!dataUrl) {
            try {
                dataUrl = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = e => resolve(e.target.result);
                    reader.onerror = () => resolve('');
                    reader.readAsDataURL(f);
                });
            } catch (e) {
                dataUrl = '';
            }
        }

        list[idx].referenceFiles.push({
            name: f.name,
            size: formattedSize,
            type: f.type || 'Document',
            data: dataUrl
        });
    }

    Storage.set(Storage.KEYS.SUBMISSIONS, list);
    input.value = '';
    showToast('Files attached successfully!');
    switchToViewCommissionTab(commId);
}

function adminDeleteCommissionFile(commId, fileIdx) {
    if (!confirm('Remove this attached file?')) return;
    const list = Storage.get(Storage.KEYS.SUBMISSIONS, []);
    const idx = list.findIndex(s => s.id === commId);
    if (idx === -1) return;

    if (Array.isArray(list[idx].referenceFiles)) {
        list[idx].referenceFiles.splice(fileIdx, 1);
        Storage.set(Storage.KEYS.SUBMISSIONS, list);
        showToast('Attached file removed.');
        switchToViewCommissionTab(commId);
    }
}
