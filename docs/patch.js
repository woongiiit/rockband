(() => {
  'use strict';
  const bridge = window.BandUpdater;
  if (!bridge) return;

  const $ = id => document.getElementById(id);
  const btn = $('patchBtn');
  const cover = $('patchCover');
  const title = $('patchTitle');
  const body = $('patchBody');
  const closeBtn = $('patchClose');
  if (!btn || !cover || !title || !body || !closeBtn) return;

  let mode = 'idle'; // idle | available | progress | ready | apk_required | settings | error
  let info = safeJson(bridge.getInfo && bridge.getInfo(), {});
  let latest = null;
  let lastAutoCheck = 0;

  function safeJson(raw, fallback) {
    if (raw && typeof raw === 'object') return raw;
    try { return JSON.parse(raw); } catch { return fallback; }
  }

  function esc(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function refreshInfo() {
    info = safeJson(bridge.getInfo && bridge.getInfo(), info);
  }

  function openModal() {
    cover.hidden = false;
  }

  function closeModal() {
    if (mode === 'progress' || mode === 'ready') return;
    cover.hidden = true;
  }

  function setClosable(allow) {
    closeBtn.hidden = !allow;
  }

  function renderAvailable(evt) {
    mode = 'available';
    latest = evt;
    btn.classList.add('dot');
    title.textContent = '새 업데이트가 있습니다';
    setClosable(true);
    const notesHtml = evt.notes ? `<p class="patch-notes">${esc(evt.notes)}</p>` : '';
    const count = Number(evt.changedCount) || 0;
    const sizeText = count > 0
      ? `변경 파일 ${count}개 · ${formatBytes(evt.downloadBytes)}`
      : '버전 메타데이터 업데이트';
    body.innerHTML = `
      <div class="patch-card">
        <div class="patch-ver"><span>v${esc(evt.currentVersion || info.currentVersion || '0.2.0')}</span><b>→</b><strong>v${esc(evt.latestVersion)}</strong></div>
        ${notesHtml}
        <small class="patch-meta">${esc(sizeText)} · 저장 데이터는 그대로 유지됩니다.</small>
      </div>
      <button class="action" id="patchStartBtn">패치 진행</button>
      <button class="action alt" id="patchLaterBtn">나중에</button>
    `;
    $('patchStartBtn').addEventListener('click', () => {
      renderProgress({ doneFiles: 0, totalFiles: count, downloadedBytes: 0, totalBytes: evt.downloadBytes || 0, currentFile: '' });
      bridge.startPatch();
    });
    $('patchLaterBtn').addEventListener('click', closeModal);
    openModal();
  }

  function renderProgress(evt) {
    mode = 'progress';
    title.textContent = '패치 다운로드 중';
    setClosable(false);
    const totalFiles = Number(evt.totalFiles) || 0;
    const doneFiles = Number(evt.doneFiles) || 0;
    const totalBytes = Number(evt.totalBytes) || 0;
    const downloadedBytes = Number(evt.downloadedBytes) || 0;
    const pct = totalBytes > 0
      ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
      : totalFiles > 0 ? Math.min(100, Math.round((doneFiles / totalFiles) * 100)) : 0;
    const detail = totalFiles > 0
      ? `${doneFiles} / ${totalFiles} 파일 · ${formatBytes(downloadedBytes)} / ${formatBytes(totalBytes)}`
      : '패치 검증 중...';
    const fileNote = evt.currentFile ? `<small class="patch-meta">${esc(evt.currentFile)}</small>` : '';
    body.innerHTML = `
      <div class="patch-card">
        <strong>잠시만 기다려 주세요 (${pct}%)</strong>
        <div class="progress"><i style="width:${pct}%"></i></div>
        <small class="patch-meta">${esc(detail)}</small>
        ${fileNote}
      </div>
    `;
    openModal();
  }

  function renderReady(evt) {
    mode = 'ready';
    btn.classList.remove('dot');
    title.textContent = '패치 완료';
    setClosable(false);
    body.innerHTML = `
      <div class="patch-card">
        <strong>v${esc(evt.version)} 적용 완료!</strong>
        <small class="patch-meta">저장 데이터를 유지한 채 게임을 다시 불러옵니다...</small>
      </div>
    `;
    openModal();
    window.dispatchEvent(new Event('bandpause'));
    setTimeout(() => {
      if (bridge.reloadApp) bridge.reloadApp();
      else location.reload();
    }, 350);
  }

  function renderApkRequired(evt) {
    mode = 'apk_required';
    title.textContent = '앱(APK) 재설치 필요';
    setClosable(true);
    body.innerHTML = `
      <div class="patch-card">
        <strong>v${esc(evt.latestVersion)} 업데이트는 새 APK 설치가 필요합니다.</strong>
        ${evt.notes ? `<p class="patch-notes">${esc(evt.notes)}</p>` : ''}
        <small class="patch-meta">현재 네이티브 버전 ${esc(evt.nativeVersionCode)} / 필요 버전 ${esc(evt.minNativeVersionCode)}</small>
      </div>
      <button class="action alt" id="patchOkBtn">확인</button>
    `;
    $('patchOkBtn').addEventListener('click', closeModal);
    openModal();
  }

  function renderError(message) {
    mode = 'error';
    title.textContent = '업데이트 확인 실패';
    setClosable(true);
    body.innerHTML = `
      <div class="patch-card">
        <strong>패치를 진행할 수 없습니다</strong>
        <p class="patch-notes">${esc(message || '네트워크 연결과 패치 주소를 확인해 주세요.')}</p>
        <small class="patch-meta">기존 버전으로 계속 플레이할 수 있습니다.</small>
      </div>
      ${latest ? '<button class="action" id="patchRetryBtn">다시 시도</button>' : ''}
      <button class="action alt" id="patchSettingsBtn">패치 주소 설정</button>
    `;
    const retry = $('patchRetryBtn');
    if (retry) {
      retry.addEventListener('click', () => {
        renderProgress({ doneFiles: 0, totalFiles: latest.changedCount || 0, downloadedBytes: 0, totalBytes: latest.downloadBytes || 0 });
        bridge.startPatch();
      });
    }
    $('patchSettingsBtn').addEventListener('click', () => renderSettings());
    openModal();
  }

  function renderSettings(statusMessage = '') {
    mode = 'settings';
    refreshInfo();
    title.textContent = '업데이트 · 패치 설정';
    setClosable(true);
    const currentUrl = info.patchBaseUrl || '';
    const statusHtml = statusMessage ? `<p class="patch-status">${esc(statusMessage)}</p>` : '';
    body.innerHTML = `
      <div class="patch-card">
        <div class="patch-ver"><span>현재 버전</span><strong>v${esc(info.currentVersion || '0.2.0')}</strong></div>
        <label class="patch-label" for="patchUrlInput">외부 HTTPS 패치 서버 주소</label>
        <input id="patchUrlInput" class="patch-input" type="url" inputmode="url" placeholder="https://your-site.vercel.app/patch" value="${esc(currentUrl)}" autocomplete="off" spellcheck="false">
        <small class="patch-meta">manifest.json이 위치한 HTTPS 폴더 주소를 입력하세요.</small>
        ${statusHtml}
      </div>
      <button class="action" id="patchSaveCheckBtn">저장 및 업데이트 확인</button>
      ${latest ? `<button class="action alt" id="patchOpenAvailBtn">발견된 업데이트 보기 (v${esc(latest.latestVersion)})</button>` : ''}
    `;
    $('patchSaveCheckBtn').addEventListener('click', () => {
      const inputVal = $('patchUrlInput').value.trim();
      const res = safeJson(bridge.setBaseUrl && bridge.setBaseUrl(inputVal), { ok: false, error: '주소 저장 실패' });
      if (!res.ok) {
        renderSettings(res.error || 'https:// 주소를 입력해 주세요.');
        return;
      }
      refreshInfo();
      if (!info.patchBaseUrl) {
        renderSettings('패치 서버 주소가 비워졌습니다.');
        return;
      }
      renderSettings('업데이트를 확인하는 중...');
      bridge.checkForUpdate(true);
    });
    const availBtn = $('patchOpenAvailBtn');
    if (availBtn && latest) availBtn.addEventListener('click', () => renderAvailable(latest));
    openModal();
  }

  window.__bandPatchEvent = evt => {
    if (!evt || !evt.type) return;
    if (evt.type === 'available') {
      renderAvailable(evt);
    } else if (evt.type === 'progress') {
      renderProgress(evt);
    } else if (evt.type === 'ready') {
      renderReady(evt);
    } else if (evt.type === 'apk_required') {
      renderApkRequired(evt);
    } else if (evt.type === 'up_to_date') {
      btn.classList.remove('dot');
      latest = null;
      if (evt.manual) renderSettings(`최신 버전입니다 (v${evt.currentVersion || info.currentVersion})`);
    } else if (evt.type === 'unconfigured') {
      if (evt.manual) renderSettings('외부 HTTPS 패치 주소를 먼저 입력해 주세요.');
    } else if (evt.type === 'error') {
      if (evt.manual || mode === 'progress') renderError(evt.message);
    }
  };

  function autoCheck() {
    refreshInfo();
    if (!info.patchBaseUrl) return;
    const now = Date.now();
    if (now - lastAutoCheck < 30_000) return;
    lastAutoCheck = now;
    bridge.checkForUpdate(false);
  }

  const prevBack = window.bandBack;
  window.bandBack = () => {
    if (!cover.hidden) {
      if (mode === 'progress' || mode === 'ready') return true;
      closeModal();
      return true;
    }
    return typeof prevBack === 'function' ? prevBack() : false;
  };

  btn.hidden = false;
  const hdr = document.querySelector('header');
  if (hdr) hdr.classList.add('compact');
  btn.addEventListener('click', () => {
    if (latest) renderAvailable(latest);
    else renderSettings();
  });
  closeBtn.addEventListener('click', closeModal);
  cover.addEventListener('click', e => {
    if (e.target === cover) closeModal();
  });

  window.addEventListener('bandresume', autoCheck);
  setTimeout(autoCheck, 600);
})();
