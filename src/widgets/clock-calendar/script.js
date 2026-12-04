/**
 * Clock & Calendar Widget Logic
 * Renders smooth real-time analog hands, 12h/24h digital clock,
 * and interactive monthly calendar with live config reactivity.
 */
(function () {
  const ticksGroup = document.getElementById('clock-ticks');
  const handHour = document.getElementById('hand-hour');
  const handMinute = document.getElementById('hand-minute');
  const handSecond = document.getElementById('hand-second');

  const cardEl = document.getElementById('widget-card');
  const clockSection = document.getElementById('clock-section');
  const analogWrap = document.getElementById('analog-wrap');
  const digitalWrap = document.getElementById('digital-wrap');
  const sectionDivider = document.getElementById('section-divider');
  const calendarSection = document.getElementById('calendar-section');

  const digitalTimeEl = document.getElementById('digital-time');
  const digitalSecEl = document.getElementById('digital-sec');
  const digitalAmpmEl = document.getElementById('digital-ampm');
  const digitalDateEl = document.getElementById('digital-date');

  const calMonthLabel = document.getElementById('cal-month-label');
  const calWeekdaysEl = document.getElementById('cal-weekdays');
  const calGridEl = document.getElementById('cal-grid');
  const calPrevBtn = document.getElementById('cal-prev-btn');
  const calNextBtn = document.getElementById('cal-next-btn');
  const calTodayBtn = document.getElementById('cal-today-btn');

  let options = {
    showAnalog: true,
    showDigital: true,
    showCalendar: true,
    use24Hour: false,
    showSeconds: true,
    weekStartsOnMonday: false
  };

  const nowInit = new Date();
  let viewYear = nowInit.getFullYear();
  let viewMonth = nowInit.getMonth();
  let lastRenderedDayKey = '';
  let rafId = null;
  let intervalId = null;

  function buildAnalogTicks() {
    if (!ticksGroup) return;
    const svgNS = 'http://www.w3.org/2000/svg';
    ticksGroup.innerHTML = '';

    for (let i = 0; i < 60; i++) {
      const isMajor = i % 5 === 0;
      const angle = (i * 6) * (Math.PI / 180);
      const rOuter = 67;
      const rInner = isMajor ? 58 : 63;

      const x1 = 80 + Math.sin(angle) * rInner;
      const y1 = 80 - Math.cos(angle) * rInner;
      const x2 = 80 + Math.sin(angle) * rOuter;
      const y2 = 80 - Math.cos(angle) * rOuter;

      const line = document.createElementNS(svgNS, 'line');
      line.setAttribute('x1', x1.toFixed(2));
      line.setAttribute('y1', y1.toFixed(2));
      line.setAttribute('x2', x2.toFixed(2));
      line.setAttribute('y2', y2.toFixed(2));
      line.setAttribute('class', isMajor ? 'tick-major' : 'tick-minor');
      ticksGroup.appendChild(line);
    }
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function updateClock() {
    const now = new Date();
    const ms = now.getMilliseconds();
    const sec = now.getSeconds();
    const min = now.getMinutes();
    const hr24 = now.getHours();

    // Smooth analog angles
    const smoothSec = sec + ms / 1000;
    const secAngle = smoothSec * 6;
    const minAngle = (min + smoothSec / 60) * 6;
    const hrAngle = ((hr24 % 12) + min / 60 + sec / 3600) * 30;

    if (options.showAnalog) {
      handHour.setAttribute('transform', `rotate(${hrAngle.toFixed(2)} 80 80)`);
      handMinute.setAttribute('transform', `rotate(${minAngle.toFixed(2)} 80 80)`);
      if (options.showSeconds) {
        handSecond.setAttribute('transform', `rotate(${secAngle.toFixed(2)} 80 80)`);
      }
    }

    if (options.showDigital) {
      let displayHr = hr24;
      if (!options.use24Hour) {
        displayHr = hr24 % 12 || 12;
        digitalAmpmEl.textContent = hr24 >= 12 ? 'PM' : 'AM';
        digitalAmpmEl.classList.remove('is-hidden');
      } else {
        digitalAmpmEl.classList.add('is-hidden');
      }

      const hrStr = options.use24Hour ? pad2(displayHr) : String(displayHr);
      digitalTimeEl.textContent = `${hrStr}:${pad2(min)}`;
      digitalSecEl.textContent = pad2(sec);
      digitalSecEl.classList.toggle('is-hidden', !options.showSeconds);

      digitalDateEl.textContent = now.toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric'
      });
    }

    // Re-render calendar automatically at midnight
    const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    if (dayKey !== lastRenderedDayKey) {
      lastRenderedDayKey = dayKey;
      renderCalendar();
    }
  }

  function startClockLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }

    updateClock();

    if (!options.showAnalog && !options.showDigital) {
      // Only update once per minute for midnight calendar rollover
      intervalId = setInterval(updateClock, 15000);
      return;
    }

    if (options.showAnalog && options.showSeconds) {
      const tick = () => {
        updateClock();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    } else {
      intervalId = setInterval(updateClock, 1000);
    }
  }

  function renderCalendar() {
    if (!calWeekdaysEl || !calGridEl) return;

    const today = new Date();
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDate = today.getDate();

    const monthDate = new Date(viewYear, viewMonth, 1);
    calMonthLabel.textContent = monthDate.toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric'
    });

    const weekdays = options.weekStartsOnMonday
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    calWeekdaysEl.innerHTML = '';
    for (const label of weekdays) {
      const div = document.createElement('div');
      div.textContent = label;
      calWeekdaysEl.appendChild(div);
    }

    const firstDayRaw = monthDate.getDay(); // 0=Sun..6=Sat
    const startOffset = options.weekStartsOnMonday
      ? (firstDayRaw === 0 ? 6 : firstDayRaw - 1)
      : firstDayRaw;

    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();
    const totalCells = startOffset + daysInMonth > 35 ? 42 : 35;

    calGridEl.innerHTML = '';

    for (let i = 0; i < totalCells; i++) {
      const cell = document.createElement('div');
      cell.className = 'cal-cell';

      let dayNum;
      let isOutside = false;
      let cellMonth = viewMonth;
      let cellYear = viewYear;

      if (i < startOffset) {
        dayNum = daysInPrevMonth - startOffset + i + 1;
        isOutside = true;
        cellMonth = viewMonth - 1;
        if (cellMonth < 0) {
          cellMonth = 11;
          cellYear -= 1;
        }
      } else if (i >= startOffset + daysInMonth) {
        dayNum = i - (startOffset + daysInMonth) + 1;
        isOutside = true;
        cellMonth = viewMonth + 1;
        if (cellMonth > 11) {
          cellMonth = 0;
          cellYear += 1;
        }
      } else {
        dayNum = i - startOffset + 1;
      }

      cell.textContent = String(dayNum);
      if (isOutside) {
        cell.classList.add('is-outside');
      }

      if (
        cellYear === todayYear &&
        cellMonth === todayMonth &&
        dayNum === todayDate
      ) {
        cell.classList.add('is-today');
      }

      calGridEl.appendChild(cell);
    }
  }

  function applyVisibility() {
    const showClock = options.showAnalog || options.showDigital;
    clockSection.classList.toggle('is-hidden', !showClock);
    analogWrap.classList.toggle('is-hidden', !options.showAnalog);
    digitalWrap.classList.toggle('is-hidden', !options.showDigital);
    handSecond.classList.toggle('is-hidden', !options.showSeconds);

    calendarSection.classList.toggle('is-hidden', !options.showCalendar);
    sectionDivider.classList.toggle('is-hidden', !(showClock && options.showCalendar));
    cardEl.classList.toggle('no-calendar', !options.showCalendar);
  }

  calPrevBtn.addEventListener('click', () => {
    viewMonth -= 1;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear -= 1;
    }
    renderCalendar();
  });

  calNextBtn.addEventListener('click', () => {
    viewMonth += 1;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear += 1;
    }
    renderCalendar();
  });

  calTodayBtn.addEventListener('click', () => {
    const now = new Date();
    viewYear = now.getFullYear();
    viewMonth = now.getMonth();
    renderCalendar();
  });

  window.onGlassDeskConfig = (widget) => {
    if (!widget || !widget.options) return;
    options = { ...options, ...widget.options };
    applyVisibility();
    renderCalendar();
    startClockLoop();
  };

  buildAnalogTicks();
  applyVisibility();
  renderCalendar();
  startClockLoop();
})();
