/**
 * GlassDesk GitHub Pages Website Script
 * 1. Configure GITHUB_CONFIG below with your GitHub username & repository name.
 * 2. Automatically fetches latest Windows .exe assets from GitHub Releases.
 * 3. Powers the live interactive glassmorphism Clock & Calendar widget preview.
 */

const GITHUB_CONFIG = {
  owner: 'YOUR_USERNAME',
  repo: 'glassdesk-widgets'
};

(function () {
  const repoSlug = `${GITHUB_CONFIG.owner}/${GITHUB_CONFIG.repo}`;
  const repoUrl = `https://github.com/${repoSlug}`;
  const releasesLatestUrl = `${repoUrl}/releases/latest`;

  const installerBtn = document.getElementById('btn-download-installer');
  const portableBtn = document.getElementById('btn-download-portable');
  const downloadLabel = document.getElementById('download-btn-label');
  const releaseVersionEl = document.getElementById('release-version');
  const releaseSizeEl = document.getElementById('release-size');
  const navGithubLink = document.getElementById('nav-github-link');
  const footerReleasesLink = document.getElementById('footer-releases-link');

  // Set default fallback URLs immediately
  installerBtn.href = releasesLatestUrl;
  portableBtn.href = releasesLatestUrl;
  navGithubLink.href = repoUrl;
  footerReleasesLink.href = `${repoUrl}/releases`;

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  }

  async function fetchLatestRelease() {
    if (GITHUB_CONFIG.owner === 'YOUR_USERNAME') {
      return;
    }

    try {
      const res = await fetch(`https://api.github.com/repos/${repoSlug}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' }
      });
      if (!res.ok) return;
      const release = await res.json();

      if (release.tag_name) {
        releaseVersionEl.textContent = release.tag_name;
      }

      const assets = Array.isArray(release.assets) ? release.assets : [];
      const setupExe = assets.find((a) => /setup.*\.exe$/i.test(a.name)) ||
        assets.find((a) => /\.exe$/i.test(a.name) && !/portable/i.test(a.name));
      const portableExe = assets.find((a) => /portable.*\.exe$/i.test(a.name));

      if (setupExe) {
        installerBtn.href = setupExe.browser_download_url;
        const sizeLabel = formatBytes(setupExe.size);
        if (sizeLabel) {
          downloadLabel.textContent = `Download for Windows 11 (${sizeLabel})`;
          releaseSizeEl.textContent = `Setup ${sizeLabel}`;
        }
      }

      if (portableExe) {
        portableBtn.href = portableExe.browser_download_url;
      }
    } catch {
      // Silently keep fallback releases URL
    }
  }

  // Interactive Preview Logic
  const previewStage = document.getElementById('preview-stage');
  const widgetCard = document.getElementById('live-widget-card');
  const lwTicks = document.getElementById('lw-ticks');
  const lwHandHour = document.getElementById('lw-hand-hour');
  const lwHandMin = document.getElementById('lw-hand-min');
  const lwHandSec = document.getElementById('lw-hand-sec');
  const lwTime = document.getElementById('lw-time');
  const lwSec = document.getElementById('lw-sec');
  const lwAmpm = document.getElementById('lw-ampm');
  const lwDate = document.getElementById('lw-date');

  const lwClockBlock = document.getElementById('lw-clock-block');
  const lwAnalogWrap = document.getElementById('lw-analog-wrap');
  const lwDigitalWrap = document.getElementById('lw-digital-wrap');
  const lwDivider = document.getElementById('lw-divider');
  const lwCalBlock = document.getElementById('lw-cal-block');

  const lwCalMonth = document.getElementById('lw-cal-month');
  const lwCalWeekdays = document.getElementById('lw-cal-weekdays');
  const lwCalGrid = document.getElementById('lw-cal-grid');
  const lwCalPrev = document.getElementById('lw-cal-prev');
  const lwCalNext = document.getElementById('lw-cal-next');

  const pvOpacity = document.getElementById('pv-opacity');
  const pvOpacityVal = document.getElementById('pv-opacity-val');
  const pvBlur = document.getElementById('pv-blur');
  const pvBlurVal = document.getElementById('pv-blur-val');
  const pvBorder = document.getElementById('pv-border');
  const pvBorderVal = document.getElementById('pv-border-val');

  const pvBgColor = document.getElementById('pv-bg-color');
  const pvTextColor = document.getElementById('pv-text-color');
  const pvAccentColor = document.getElementById('pv-accent-color');

  const pvShowAnalog = document.getElementById('pv-show-analog');
  const pvShowDigital = document.getElementById('pv-show-digital');
  const pvShowCalendar = document.getElementById('pv-show-calendar');
  const pv24h = document.getElementById('pv-24h');

  const now0 = new Date();
  let viewYear = now0.getFullYear();
  let viewMonth = now0.getMonth();

  function hexToRgb(hex) {
    const c = (hex || '#0f172a').replace('#', '');
    return {
      r: parseInt(c.slice(0, 2), 16) || 0,
      g: parseInt(c.slice(2, 4), 16) || 0,
      b: parseInt(c.slice(4, 6), 16) || 0
    };
  }

  function applyPreviewStyle() {
    const op = Number(pvOpacity.value) / 100;
    const blur = Number(pvBlur.value);
    const borderOp = Number(pvBorder.value) / 100;
    const rgb = hexToRgb(pvBgColor.value);
    const textCol = pvTextColor.value;
    const accentCol = pvAccentColor.value;

    pvOpacityVal.textContent = `${pvOpacity.value}%`;
    pvBlurVal.textContent = `${blur}px`;
    pvBorderVal.textContent = `${pvBorder.value}%`;

    widgetCard.style.background = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${op})`;
    widgetCard.style.backdropFilter = `blur(${blur}px) saturate(140%)`;
    widgetCard.style.webkitBackdropFilter = `blur(${blur}px) saturate(140%)`;
    widgetCard.style.borderColor = `rgba(255, 255, 255, ${borderOp})`;
    widgetCard.style.color = textCol;
    widgetCard.style.setProperty('--lw-accent', accentCol);

    const showAnalog = pvShowAnalog.checked;
    const showDigital = pvShowDigital.checked;
    const showCalendar = pvShowCalendar.checked;
    const showClock = showAnalog || showDigital;

    lwClockBlock.classList.toggle('is-hidden', !showClock);
    lwAnalogWrap.classList.toggle('is-hidden', !showAnalog);
    lwDigitalWrap.classList.toggle('is-hidden', !showDigital);
    lwCalBlock.classList.toggle('is-hidden', !showCalendar);
    lwDivider.classList.toggle('is-hidden', !(showClock && showCalendar));
  }

  function buildTicks() {
    const svgNS = 'http://www.w3.org/2000/svg';
    lwTicks.innerHTML = '';
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const rad = (i * 6 * Math.PI) / 180;
      const rOut = 67;
      const rIn = major ? 58 : 63;
      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', (80 + Math.sin(rad) * rIn).toFixed(2));
      line.setAttribute('y1', (80 - Math.cos(rad) * rIn).toFixed(2));
      line.setAttribute('x2', (80 + Math.sin(rad) * rOut).toFixed(2));
      line.setAttribute('y2', (80 - Math.cos(rad) * rOut).toFixed(2));
      line.setAttribute('class', major ? 'lw-tick-major' : 'lw-tick-minor');
      lwTicks.appendChild(line);
    }
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function renderClock() {
    const now = new Date();
    const ms = now.getMilliseconds();
    const s = now.getSeconds();
    const m = now.getMinutes();
    const h = now.getHours();

    const smoothS = s + ms / 1000;
    lwHandSec.setAttribute('transform', `rotate(${(smoothS * 6).toFixed(2)} 80 80)`);
    lwHandMin.setAttribute('transform', `rotate(${((m + smoothS / 60) * 6).toFixed(2)} 80 80)`);
    lwHandHour.setAttribute('transform', `rotate(${(((h % 12) + m / 60) * 30).toFixed(2)} 80 80)`);

    const use24 = pv24h.checked;
    const dispH = use24 ? pad2(h) : String(h % 12 || 12);
    lwTime.textContent = `${dispH}:${pad2(m)}`;
    lwSec.textContent = pad2(s);
    lwAmpm.textContent = h >= 12 ? 'PM' : 'AM';
    lwAmpm.classList.toggle('is-hidden', use24);

    lwDate.textContent = now.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    });

    requestAnimationFrame(renderClock);
  }

  function renderCalendar() {
    const today = new Date();
    const first = new Date(viewYear, viewMonth, 1);
    lwCalMonth.textContent = first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

    lwCalWeekdays.innerHTML = '';
    for (const wd of ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']) {
      const div = document.createElement('div');
      div.textContent = wd;
      lwCalWeekdays.appendChild(div);
    }

    const startOffset = first.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysPrev = new Date(viewYear, viewMonth, 0).getDate();
    const total = startOffset + daysInMonth > 35 ? 42 : 35;

    lwCalGrid.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const cell = document.createElement('div');
      cell.className = 'lw-cal-cell';

      let dayNum;
      let cellMonth = viewMonth;
      let cellYear = viewYear;
      let outside = false;

      if (i < startOffset) {
        dayNum = daysPrev - startOffset + i + 1;
        outside = true;
        cellMonth--;
        if (cellMonth < 0) { cellMonth = 11; cellYear--; }
      } else if (i >= startOffset + daysInMonth) {
        dayNum = i - (startOffset + daysInMonth) + 1;
        outside = true;
        cellMonth++;
        if (cellMonth > 11) { cellMonth = 0; cellYear++; }
      } else {
        dayNum = i - startOffset + 1;
      }

      cell.textContent = String(dayNum);
      if (outside) cell.classList.add('is-outside');
      if (cellYear === today.getFullYear() && cellMonth === today.getMonth() && dayNum === today.getDate()) {
        cell.classList.add('is-today');
      }

      lwCalGrid.appendChild(cell);
    }
  }

  lwCalPrev.addEventListener('click', () => {
    viewMonth--;
    if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    renderCalendar();
  });

  lwCalNext.addEventListener('click', () => {
    viewMonth++;
    if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderCalendar();
  });

  document.querySelectorAll('.wp-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.wp-chip').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      previewStage.className = `preview-stage ${btn.dataset.wp}`;
    });
  });

  [pvOpacity, pvBlur, pvBorder, pvBgColor, pvTextColor, pvAccentColor, pvShowAnalog, pvShowDigital, pvShowCalendar, pv24h]
    .forEach((el) => el.addEventListener('input', applyPreviewStyle));

  buildTicks();
  applyPreviewStyle();
  renderCalendar();
  requestAnimationFrame(renderClock);
  fetchLatestRelease();
})();
