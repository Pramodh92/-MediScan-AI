/* ═══════════════════════════════════════════════════════════
   MediScan AI — main.js
   Upload dropzone · Polling · Auth form validation
═══════════════════════════════════════════════════════════ */

/* ── Helpers ─────────────────────────────────────────────── */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

function getExt(filename) {
  return filename.substring(filename.lastIndexOf('.')).toLowerCase();
}

/* ── Upload Dropzone ─────────────────────────────────────── */
(function initDropzone() {
  const dropzone    = $('#dropzone');
  if (!dropzone) return;

  const fileInput   = $('#file-input');
  const dropContent = $('#drop-content');
  const progressUI  = $('#upload-progress');
  const progressMsg = $('#progress-msg');
  const errorEl     = $('#dropzone-error');

  const ALLOWED = ['.pdf', '.jpg', '.jpeg', '.png'];
  const MESSAGES_LOCAL = [
    'Extracting text from your document…',
    'Identifying clinical values…',
    'Generating plain-language summary…',
    'Almost done…',
  ];
  const MESSAGES_AWS = [
    'Uploading securely to AWS…',
    'Extracting clinical text…',
    'Claude Haiku 4.5 is analysing your report…',
    'Checking reference ranges…',
    'Generating plain-language summary…',
    'Almost done — writing your results…',
  ];

  /* Drag events */
  dropzone.addEventListener('dragover', e => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
  dropzone.addEventListener('drop', e => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  });

  if (fileInput) {
    fileInput.addEventListener('change', () => {
      if (fileInput.files[0]) handleFile(fileInput.files[0]);
    });
  }

  function showError(msg) {
    if (!errorEl) return;
    errorEl.textContent = msg;
    errorEl.style.display = 'block';
    dropzone.classList.add('shake');
    setTimeout(() => dropzone.classList.remove('shake'), 600);
  }

  function handleFile(file) {
    const ext = getExt(file.name);
    if (!ALLOWED.includes(ext)) {
      showError('Only PDF, JPG, JPEG, and PNG files are accepted.');
      return;
    }
    if (file.size > 16 * 1024 * 1024) {
      showError('File too large — maximum size is 16 MB.');
      return;
    }
    startUpload(file);
  }

  function startUpload(file) {
    if (errorEl)    errorEl.style.display = 'none';
    if (dropContent) dropContent.style.display = 'none';
    if (progressUI) { progressUI.style.display = 'flex'; progressUI.classList.add('active'); }

    const fd = new FormData();
    fd.append('file', file);

    // Detect AWS mode by checking if the server returns pending_id
    let msgList   = MESSAGES_LOCAL;
    let idx       = 0;
    if (progressMsg) progressMsg.textContent = msgList[idx];
    const msgTimer = setInterval(() => {
      idx = (idx + 1) % msgList.length;
      if (progressMsg) progressMsg.textContent = msgList[idx];
    }, 2800);

    fetch('/upload', { method: 'POST', body: fd })
      .then(res => {
        if (!res.ok) return res.json().then(d => { throw new Error(d.error || 'Upload failed'); });
        return res.json();
      })
      .then(data => {
        clearInterval(msgTimer);
        if (data.pending_id) {
          // AWS mode — Lambda is processing asynchronously
          if (progressMsg) progressMsg.textContent = 'Waiting for AI analysis to complete…';
          pollPendingResult(data.pending_id, progressMsg);
        } else if (data.result_id) {
          // Local mode — result is ready immediately
          pollResult(data.result_id, progressMsg);
        } else {
          throw new Error(data.error || 'Unexpected server response.');
        }
      })
      .catch(err => {
        clearInterval(msgTimer);
        if (dropContent) dropContent.style.display = 'flex';
        if (progressUI) { progressUI.style.display = 'none'; progressUI.classList.remove('active'); }
        showError(err.message || 'Upload failed. Please try again.');
      });
  }

  /** Local mode: poll /api/result/{id} until the record has an 'id' field */
  function pollResult(resultId, msgEl) {
    const timer = setInterval(() => {
      fetch(`/api/result/${resultId}`)
        .then(r => r.json())
        .then(data => {
          if (data && data.id) {
            clearInterval(timer);
            if (msgEl) msgEl.textContent = 'Done! Loading your results…';
            window.location.href = `/result/${resultId}`;
          }
        })
        .catch(() => {});
    }, 2000);
  }

  /** AWS mode: poll /api/poll/{pending_id} until Lambda finishes writing to DynamoDB */
  function pollPendingResult(pendingId, msgEl) {
    let attempts = 0;
    const MAX_ATTEMPTS = 60; // 60 × 3s = 3 minutes max wait
    const timer = setInterval(() => {
      attempts++;
      if (attempts > MAX_ATTEMPTS) {
        clearInterval(timer);
        if (dropContent) dropContent.style.display = 'flex';
        if (progressUI) { progressUI.style.display = 'none'; progressUI.classList.remove('active'); }
        showError('Analysis is taking longer than expected. Please refresh the History page in a minute.');
        return;
      }
      fetch(`/api/poll/${pendingId}`)
        .then(r => r.json())
        .then(data => {
          if (data && data.status === 'ready' && data.result_id) {
            clearInterval(timer);
            if (msgEl) msgEl.textContent = 'Done! Loading your results…';
            window.location.href = `/result/${data.result_id}`;
          }
        })
        .catch(() => {});
    }, 3000);
  }
})();


/* ── Eye toggle (shared) ─────────────────────────────────── */
function initEyeToggle(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn   = document.getElementById(btnId);
  if (!input || !btn) return;
  btn.addEventListener('click', () => {
    const isPass = input.type === 'password';
    input.type   = isPass ? 'text' : 'password';
    btn.innerHTML = isPass
      ? `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
      : `<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M1 12S5 4 12 4s11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>`;
  });
}


/* ── Email validator ─────────────────────────────────────── */
function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function setInputState(input, state) {
  input.classList.remove('error', 'valid');
  if (state) input.classList.add(state);
}

function showFieldErr(errEl, msg) {
  if (!errEl) return;
  errEl.textContent = msg;
  errEl.classList.add('show');
}

function hideFieldErr(errEl) {
  if (!errEl) return;
  errEl.classList.remove('show');
}


/* ── Login Form ──────────────────────────────────────────── */
(function initLogin() {
  const form     = document.getElementById('login-form');
  if (!form) return;

  const emailIn  = document.getElementById('login-email');
  const passIn   = document.getElementById('login-password');
  const submitBtn= document.getElementById('login-submit');
  const errBanner= document.getElementById('login-error');
  const emailErr = document.getElementById('login-email-err');

  initEyeToggle('login-password', 'eye-login');

  if (emailIn) {
    emailIn.addEventListener('blur', () => {
      if (!emailIn.value.trim()) {
        setInputState(emailIn, 'error');
        showFieldErr(emailErr, 'Email is required.');
      } else if (!isValidEmail(emailIn.value)) {
        setInputState(emailIn, 'error');
        showFieldErr(emailErr, 'Please enter a valid email address.');
      } else {
        setInputState(emailIn, null);
        hideFieldErr(emailErr);
      }
    });
    emailIn.addEventListener('input', () => {
      if (isValidEmail(emailIn.value)) { setInputState(emailIn, null); hideFieldErr(emailErr); }
    });
  }

  form.addEventListener('submit', e => {
    let valid = true;
    if (!emailIn.value.trim() || !isValidEmail(emailIn.value)) {
      setInputState(emailIn, 'error');
      showFieldErr(emailErr, 'Please enter a valid email address.');
      valid = false;
    }
    if (!passIn.value) {
      setInputState(passIn, 'error');
      valid = false;
    }
    if (!valid) {
      e.preventDefault();
      form.classList.add('shake');
      setTimeout(() => form.classList.remove('shake'), 600);
      return;
    }
    if (submitBtn) { submitBtn.classList.add('loading'); submitBtn.disabled = true; }
  });

  /* Server-side error banner auto-show */
  if (errBanner && errBanner.dataset.show === 'true') {
    errBanner.classList.add('show');
  }
})();


/* ── Signup Form ─────────────────────────────────────────── */
(function initSignup() {
  const form      = document.getElementById('signup-form');
  if (!form) return;

  const nameIn    = document.getElementById('signup-name');
  const emailIn   = document.getElementById('signup-email');
  const passIn    = document.getElementById('signup-password');
  const confIn    = document.getElementById('signup-confirm');
  const terms     = document.getElementById('signup-terms');
  const submitBtn = document.getElementById('signup-submit');
  const errBanner = document.getElementById('signup-error');
  const strengthFill = document.getElementById('strength-fill');
  const strengthLbl  = document.getElementById('strength-lbl');
  const emailCheck   = document.getElementById('email-check-icon');
  const confErr      = document.getElementById('confirm-err');
  const nameErr      = document.getElementById('signup-name-err');
  const emailErr     = document.getElementById('signup-email-err');

  initEyeToggle('signup-password', 'eye-signup');
  initEyeToggle('signup-confirm', 'eye-confirm');

  /* Password strength */
  function calcStrength(pw) {
    if (!pw) return { cls: '', label: '' };
    const hasSpecial = /[^a-zA-Z0-9]/.test(pw);
    if (pw.length >= 12 && hasSpecial) return { cls: 'strong', label: 'Strong' };
    if (pw.length >= 6)                return { cls: 'fair',   label: 'Fair' };
    return { cls: 'weak', label: 'Weak' };
  }

  if (passIn) {
    passIn.addEventListener('input', () => {
      const { cls, label } = calcStrength(passIn.value);
      if (strengthFill) { strengthFill.className = 'strength-fill ' + cls; }
      if (strengthLbl)  { strengthLbl.className  = 'strength-lbl ' + cls; strengthLbl.textContent = label; }
      checkAllValid();
    });
  }

  /* Email real-time check */
  if (emailIn) {
    emailIn.addEventListener('blur', () => {
      if (!emailIn.value.trim()) {
        setInputState(emailIn, 'error');
        showFieldErr(emailErr, 'Email is required.');
        if (emailCheck) emailCheck.style.display = 'none';
      } else if (!isValidEmail(emailIn.value)) {
        setInputState(emailIn, 'error');
        showFieldErr(emailErr, 'Please enter a valid email address.');
        if (emailCheck) emailCheck.style.display = 'none';
      } else {
        setInputState(emailIn, 'valid');
        hideFieldErr(emailErr);
        if (emailCheck) emailCheck.style.display = 'flex';
      }
      checkAllValid();
    });
  }

  /* Confirm password check */
  if (confIn) {
    confIn.addEventListener('blur', () => {
      if (passIn && confIn.value !== passIn.value) {
        setInputState(confIn, 'error');
        showFieldErr(confErr, 'Passwords do not match.');
      } else {
        setInputState(confIn, confIn.value ? 'valid' : null);
        hideFieldErr(confErr);
      }
      checkAllValid();
    });
  }

  /* Name check */
  if (nameIn) {
    nameIn.addEventListener('blur', () => {
      if (!nameIn.value.trim()) {
        setInputState(nameIn, 'error');
        showFieldErr(nameErr, 'Full name is required.');
      } else {
        setInputState(nameIn, null);
        hideFieldErr(nameErr);
      }
      checkAllValid();
    });
  }

  if (terms) terms.addEventListener('change', checkAllValid);

  function checkAllValid() {
    if (!submitBtn) return;
    const allFilled = nameIn?.value.trim() &&
                      isValidEmail(emailIn?.value || '') &&
                      passIn?.value.length >= 6 &&
                      confIn?.value === passIn?.value &&
                      terms?.checked;
    submitBtn.disabled = !allFilled;
  }

  form.addEventListener('submit', e => {
    let valid = true;
    if (!nameIn?.value.trim())    { setInputState(nameIn, 'error'); showFieldErr(nameErr, 'Full name is required.'); valid = false; }
    if (!isValidEmail(emailIn?.value || '')) { setInputState(emailIn, 'error'); showFieldErr(emailErr, 'Valid email required.'); valid = false; }
    if (!passIn?.value || passIn.value.length < 6) { setInputState(passIn, 'error'); valid = false; }
    if (confIn?.value !== passIn?.value) { setInputState(confIn, 'error'); showFieldErr(confErr, 'Passwords do not match.'); valid = false; }
    if (!terms?.checked) { valid = false; }

    if (!valid) {
      e.preventDefault();
      form.classList.add('shake');
      setTimeout(() => form.classList.remove('shake'), 600);
      return;
    }
    if (submitBtn) { submitBtn.classList.add('loading'); submitBtn.disabled = true; }
  });

  /* Server error */
  if (errBanner && errBanner.dataset.show === 'true') {
    errBanner.classList.add('show');
  }

  checkAllValid();
})();


/* ── History delete confirm ──────────────────────────────── */
$$('.confirm-delete').forEach(btn => {
  btn.addEventListener('click', e => {
    if (!confirm('Permanently delete this report? This cannot be undone.')) {
      e.preventDefault();
    }
  });
});


/* ── Result page: download summary ──────────────────────── */
(function initDownload() {
  const btn = document.getElementById('download-btn');
  if (!btn) return;
  btn.addEventListener('click', () => {
    const summary = document.getElementById('report-summary-text')?.innerText || '';
    const reason  = document.getElementById('triage-reason-text')?.innerText || '';
    const disc    = document.getElementById('disclaimer-text')?.innerText || '';
    const score   = document.getElementById('triage-score-value')?.dataset.score || '';
    const fname   = document.getElementById('report-filename')?.dataset.filename || 'report';

    const text = [
      'MediScan AI — Report Summary',
      '='.repeat(40),
      `Triage Score: ${score.toUpperCase()}`,
      '',
      'Summary:',
      summary,
      '',
      'Why this score:',
      reason,
      '',
      disc,
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `mediscan_${fname.replace(/\.[^.]+$/, '')}_summary.txt`;
    a.click();
    URL.revokeObjectURL(url);
  });
})();
