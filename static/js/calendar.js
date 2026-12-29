
(() => {
  'use strict';

  const STORAGE_KEY = 'studyPlanner-plans';
  const $ = (selector, root = document) => root.querySelector(selector);

  const css = `
    #calendarView { color:#292541; }
    .cal-layout { display:grid;grid-template-columns:minmax(0,1.6fr) minmax(260px,1fr);gap:20px; }
    .cal-card { background:#fff;border:1px solid #ebe8f7;border-radius:20px;padding:22px;box-shadow:0 12px 35px rgba(50,35,100,.05);min-width:0; }
    .cal-toolbar { display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:20px; }
    .cal-toolbar h2 { margin:0;font-size:23px; }
    .cal-actions { display:flex;gap:8px;align-items:center; }
    .cal-btn { border:1px solid #e7e2f7;background:#fff;color:#6551d9;border-radius:10px;padding:9px 13px;cursor:pointer;font-weight:700; }
    .cal-btn:hover { background:#f1edff; }
    .cal-today { background:#7865e8;color:white;border-color:#7865e8; }
    .cal-weekdays,.cal-grid { display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:7px; }
    .cal-weekdays { margin-bottom:8px;text-align:center;color:#89849f;font-size:12px;font-weight:800; }
    .cal-weekdays div { padding:8px 0; }
    .cal-day { min-height:91px;border:1px solid #efedf7;border-radius:12px;padding:8px 6px;background:#fff;text-align:left;cursor:pointer;overflow:hidden; }
    .cal-day:hover { border-color:#9a8cff;background:#faf8ff; }
    .cal-day.outside { background:#faf9fc;color:#b8b4c8; }
    .cal-day.today { border:2px solid #7865e8;background:#f4f0ff; }
    .cal-day.selected { box-shadow:inset 0 0 0 2px #b9adff; }
    .cal-day-number { display:block;font-size:13px;font-weight:800;margin-bottom:7px; }
    .cal-dot { display:block;font-size:10px;line-height:1.5;padding:3px 5px;border-radius:5px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis; }
    .cal-dot.todo { background:#fff0d9;color:#98601a; }
    .cal-dot.done { background:#ddf8e9;color:#18794e; }
    .cal-dot.more { background:#eee9ff;color:#654bcb; }
    .cal-legend { display:flex;gap:14px;flex-wrap:wrap;margin-top:15px;color:#77728d;font-size:12px; }
    .cal-legend span { display:flex;align-items:center;gap:6px; }
    .cal-swatch { width:9px;height:9px;border-radius:3px;display:inline-block; }
    .cal-side-title { margin:0 0 5px;font-size:19px; }
    .cal-muted { color:#8b87a1;font-size:13px;margin:0 0 18px; }
    .cal-task { padding:13px;margin-bottom:10px;border:1px solid #eeeaf8;border-radius:13px;border-left:4px solid #a18bff; }
    .cal-task.is-done { border-left-color:#36b37e;background:#f6fff9; }
    .cal-task strong { display:block;margin-bottom:5px;overflow-wrap:anywhere; }
    .cal-task p { font-size:12px;color:#817c98;margin:0 0 8px;overflow-wrap:anywhere; }
    .cal-task small { color:#8b87a1; }
    .cal-empty { text-align:center;padding:30px 12px;color:#918ba8;background:#faf9ff;border-radius:12px;font-size:13px; }
    .cal-stat-row { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:18px; }
    .cal-stat { padding:15px;border-radius:14px;background:#f3efff; }
    .cal-stat:nth-child(2) { background:#e6fbf1; }
    .cal-stat small { display:block;color:#817b9c;font-size:12px; }
    .cal-stat strong { display:block;font-size:26px;margin-top:5px; }
    .cal-chart { width:100%;height:190px;display:block; }
    .cal-chart-note { font-size:12px;color:#8b87a1; }
    @media(max-width:900px) { .cal-layout{grid-template-columns:1fr;} }
    @media(max-width:520px) { .cal-card{padding:13px;} .cal-day{min-height:66px;padding:4px 3px;} .cal-dot{font-size:9px;padding:2px;} .cal-weekdays{font-size:10px;gap:3px;} .cal-grid{gap:3px;} .cal-toolbar h2{font-size:19px;} }
  `;

  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const planner = $('#plannerView');
  if (!planner) {
    console.error('Calendar: plannerView not found.');
    return;
  }

  const view = document.createElement('section');
  view.className = 'view';
  view.id = 'calendarView';
  view.innerHTML = `
    <div class="page-intro">
      <div class="eyebrow"><span class="eyebrow-dot"></span> PLAN · TRACK · ACHIEVE</div>
      <h1>Study <span>calendar</span></h1>
      <p class="subtitle">Your study tasks and progress, all in one place.</p>
    </div>

    <div class="cal-layout">
      <article class="cal-card">
        <div class="cal-toolbar">
          <h2 id="calMonthTitle">Month Year</h2>
          <div class="cal-actions">
            <button class="cal-btn" id="calPrev" type="button" aria-label="Previous month">‹</button>
            <button class="cal-btn cal-today" id="calToday" type="button">Today</button>
            <button class="cal-btn" id="calNext" type="button" aria-label="Next month">›</button>
          </div>
        </div>
        <div class="cal-weekdays">
          <div>Sun</div><div>Mon</div><div>Tue</div><div>Wed</div>
          <div>Thu</div><div>Fri</div><div>Sat</div>
        </div>
        <div class="cal-grid" id="calGrid"></div>
        <div class="cal-legend">
          <span><i class="cal-swatch" style="background:#ffca78"></i> Pending</span>
          <span><i class="cal-swatch" style="background:#36b37e"></i> Completed</span>
          <span><i class="cal-swatch" style="background:#a18bff"></i> Today</span>
        </div>
      </article>

      <div>
        <article class="cal-card" style="margin-bottom:20px">
          <h2 class="cal-side-title" id="calSelectedTitle">Tasks for today</h2>
          <p class="cal-muted">Tasks saved from your Study planner</p>
          <div id="calDayTasks"></div>
        </article>

        <article class="cal-card">
          <h2 class="cal-side-title">Study progress</h2>
          <p class="cal-muted">Completed vs pending study sessions</p>
          <div class="cal-stat-row">
            <div class="cal-stat"><small>Total sessions</small><strong id="calTotal">0</strong></div>
            <div class="cal-stat"><small>Completed</small><strong id="calDone">0</strong></div>
          </div>
          <svg class="cal-chart" id="calChart" viewBox="0 0 340 180" role="img" aria-label="Study session progress graph"></svg>
          <p class="cal-chart-note">The graph updates when you add, complete or delete a task.</p>
        </article>
      </div>
    </div>
  `;

  planner.insertAdjacentElement('afterend', view);

  const nav = $('.nav-list');
  const plannerLink = $('a[data-view="planner"]');

  if (nav && plannerLink && !$('a[data-view="calendar"]', nav)) {
    const link = document.createElement('a');
    link.className = 'nav-item';
    link.href = '#calendar';
    link.dataset.view = 'calendar';
    link.innerHTML = '<span class="nav-icon">▦</span> Study calendar';
    plannerLink.insertAdjacentElement('afterend', link);
  }

  const monthTitle = $('#calMonthTitle');
  const grid = $('#calGrid');
  const dayTasks = $('#calDayTasks');
  const selectedTitle = $('#calSelectedTitle');
  const totalEl = $('#calTotal');
  const doneEl = $('#calDone');
  const chart = $('#calChart');

  const now = new Date();
  let shownYear = now.getFullYear();
  let shownMonth = now.getMonth();
  let selectedDate = dateKey(now);

  function dateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
  }

  function getPlans() {
    try {
      const plans = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(plans) ? plans : [];
    } catch (error) {
      console.error('Could not read saved study sessions:', error);
      return [];
    }
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({
      '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
    })[c]);
  }

  function plansFor(date) {
    return getPlans().filter(plan => plan.date === date);
  }

  function renderCalendar() {
    const first = new Date(shownYear, shownMonth, 1);
    const startDay = first.getDay();
    const monthDays = new Date(shownYear, shownMonth + 1, 0).getDate();
    const previousDays = new Date(shownYear, shownMonth, 0).getDate();

    monthTitle.textContent = first.toLocaleDateString(undefined, {
      month: 'long', year: 'numeric'
    });

    grid.innerHTML = '';

    for (let i = 0; i < 42; i++) {
      let day, date, outside = false;

      if (i < startDay) {
        day = previousDays - startDay + i + 1;
        date = new Date(shownYear, shownMonth - 1, day);
        outside = true;
      } else if (i >= startDay + monthDays) {
        day = i - startDay - monthDays + 1;
        date = new Date(shownYear, shownMonth + 1, day);
        outside = true;
      } else {
        day = i - startDay + 1;
        date = new Date(shownYear, shownMonth, day);
      }

      const key = dateKey(date);
      const tasks = plansFor(key);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cal-day';
      if (outside) cell.classList.add('outside');
      if (key === dateKey(new Date())) cell.classList.add('today');
      if (key === selectedDate) cell.classList.add('selected');

      cell.innerHTML = `<span class="cal-day-number">${day}</span>` +
        tasks.slice(0, 2).map(task =>
          `<span class="cal-dot ${task.done ? 'done' : 'todo'}">${escapeHTML(task.subject || 'Study task')}</span>`
        ).join('') +
        (tasks.length > 2 ? `<span class="cal-dot more">+${tasks.length - 2} more</span>` : '');

      cell.setAttribute('aria-label', `${key}, ${tasks.length} study tasks`);
      cell.addEventListener('click', () => {
        selectedDate = key;
        shownYear = date.getFullYear();
        shownMonth = date.getMonth();
        renderAll();
      });
      grid.appendChild(cell);
    }
  }

  function renderDayTasks() {
    const date = new Date(`${selectedDate}T12:00:00`);
    selectedTitle.textContent = date.toLocaleDateString(undefined, {
      weekday: 'long', day: 'numeric', month: 'long'
    });

    const tasks = plansFor(selectedDate);
    if (!tasks.length) {
      dayTasks.innerHTML = '<div class="cal-empty">✦<br><br>No study tasks for this day.<br>Add one from Study planner.</div>';
      return;
    }

    dayTasks.innerHTML = tasks.map(task => `
      <div class="cal-task ${task.done ? 'is-done' : ''}">
        <strong>${task.done ? '✓ ' : '◷ '}${escapeHTML(task.subject || 'Study task')}</strong>
        <p>${escapeHTML(task.goal || 'Study session')}</p>
        <small>${Number(task.duration) || 0} minutes · ${task.done ? 'Completed' : 'Pending'}</small>
      </div>
    `).join('');
  }

  function renderGraph() {
    const plans = getPlans();
    const done = plans.filter(p => p.done).length;
    const pending = plans.length - done;

    totalEl.textContent = plans.length;
    doneEl.textContent = done;

    const max = Math.max(plans.length, 1);
    const doneHeight = 115 * done / max;
    const pendingHeight = 115 * pending / max;

    chart.innerHTML = `
      <line x1="28" y1="140" x2="320" y2="140" stroke="#e9e5f4"/>
      <line x1="28" y1="25" x2="28" y2="140" stroke="#e9e5f4"/>
      <rect x="78" y="${140-doneHeight}" width="62" height="${doneHeight}" rx="8" fill="#36b37e"/>
      <rect x="190" y="${140-pendingHeight}" width="62" height="${pendingHeight}" rx="8" fill="#9a86ff"/>
      <text x="109" y="160" text-anchor="middle" font-size="12" fill="#77728d">Completed</text>
      <text x="221" y="160" text-anchor="middle" font-size="12" fill="#77728d">Pending</text>
      <text x="109" y="${Math.max(18,135-doneHeight)}" text-anchor="middle" font-size="12" fill="#292541">${done}</text>
      <text x="221" y="${Math.max(18,135-pendingHeight)}" text-anchor="middle" font-size="12" fill="#292541">${pending}</text>
    `;
  }

  function renderAll() {
    renderCalendar();
    renderDayTasks();
    renderGraph();
  }

  $('#calPrev').addEventListener('click', () => {
    shownMonth--;
    if (shownMonth < 0) { shownMonth = 11; shownYear--; }
    renderCalendar();
  });

  $('#calNext').addEventListener('click', () => {
    shownMonth++;
    if (shownMonth > 11) { shownMonth = 0; shownYear++; }
    renderCalendar();
  });

  $('#calToday').addEventListener('click', () => {
    const today = new Date();
    shownYear = today.getFullYear();
    shownMonth = today.getMonth();
    selectedDate = dateKey(today);
    renderAll();
  });

  // Open calendar through the existing hash-based navigation.
  function openCalendar() {
    document.querySelectorAll('.view').forEach(el => el.classList.remove('active-view'));
    view.classList.add('active-view');

    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const calendarLink = $('a[data-view="calendar"]');
    if (calendarLink) calendarLink.classList.add('active');

    const pageName = $('#pageName');
    if (pageName) pageName.textContent = 'Study calendar';

    const sidebar = $('#sidebar');
    if (sidebar) sidebar.classList.remove('open');

    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderAll();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-view="calendar"]');
    if (!link) return;
    event.preventDefault();
    history.replaceState(null, '', '#calendar');
    openCalendar();
  });

  window.addEventListener('hashchange', () => {
    if (location.hash === '#calendar') openCalendar();
  });

  window.addEventListener('storage', event => {
    if (event.key === STORAGE_KEY) renderAll();
  });

  // Refresh calendar whenever the user returns to this tab.
  window.addEventListener('focus', renderAll);

  renderAll();
})();
