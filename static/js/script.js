
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  let performanceChart = null;
  let analyticsChart = null;
  let toastTimer;

  // --------------------------------------------------
  // BASIC ELEMENT CHECK
  // --------------------------------------------------
  function requiredElement(selector) {
    const element = $(selector);
    if (!element) {
      console.error(`StudyPlanner AI: HTML element missing: ${selector}`);
    }
    return element;
  }

  // --------------------------------------------------
  // DATE AND TOAST
  // --------------------------------------------------
  const today = new Date();
  const todayLabel = $('#todayLabel');
  const planDate = $('#planDate');

  if (todayLabel) {
    todayLabel.textContent = today.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  }

  function todayString() {
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  }

  if (planDate) {
    planDate.value = todayString();
  }

  function showToast(message) {
    const toast = $('#toast');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2600);
  }

  // --------------------------------------------------
  // NAVIGATION
  // --------------------------------------------------
  function showView(name) {
    const validViews = ['dashboard', 'planner', 'prediction', 'progress', 'history', 'recommendations', 'tasks', 'timetable', 'notes', 'quiz', 'focus', 'profile', 'settings', 'help'];

    if (!validViews.includes(name)) {
      name = 'dashboard';
    }

    $$('.view').forEach(view => view.classList.remove('active-view'));

    const targetView = $(`#${name}View`);
    if (targetView) targetView.classList.add('active-view');

    $$('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.view === name);
    });

    const labels = {
      dashboard: 'Dashboard',
      planner: 'Study planner',
      prediction: 'Grade prediction',
      progress: 'Progress analytics',
      history: 'Performance history',
      recommendations: 'AI recommendations',
      tasks: 'Tasks & goals',
      timetable: 'Study timetable',
      notes: 'Study notes',
      quiz: 'Quiz & practice',
      focus: 'Focus timer',
      profile: 'My profile',
      settings: 'Settings',
      help: 'Help & about'
    };

    const pageName = $('#pageName');
    if (pageName) pageName.textContent = labels[name];

    const sidebar = $('#sidebar');
    if (sidebar) sidebar.classList.remove('open');

    if (name === 'progress' || name === 'dashboard') {
      loadStats();
    }
    if (name === 'history') loadHistory();
    if (name === 'recommendations') loadRecommendations();
    if (name === 'profile') loadProfile();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  $$('[data-view]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();

      const view = link.dataset.view;
      history.replaceState(null, '', `#${view}`);
      showView(view);
    });
  });

  window.addEventListener('hashchange', () => {
    showView(location.hash.slice(1));
  });

  const menuToggle = $('#menuToggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      const sidebar = $('#sidebar');
      if (sidebar) sidebar.classList.toggle('open');
    });
  }

  // --------------------------------------------------
  // STUDY PLANNER
  // --------------------------------------------------
  function getPlans() {
    try {
      return JSON.parse(localStorage.getItem('studyPlanner-plans') || '[]');
    } catch {
      return [];
    }
  }

  function savePlans(plans) {
    localStorage.setItem('studyPlanner-plans', JSON.stringify(plans));
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  function renderPlans() {
    const holder = $('#studySessions');
    if (!holder) return;

    const plans = getPlans();

    if (!plans.length) {
      holder.innerHTML = `
        <div class="empty-state">
          <span>✦</span>
          <strong>Your plan starts here</strong>
          <p>Add a study session to see it listed here.</p>
        </div>`;
      return;
    }

    holder.innerHTML = '';

    plans.sort((a, b) => a.date.localeCompare(b.date)).forEach(plan => {
      const card = document.createElement('div');
      card.className = `session-card${plan.done ? ' done' : ''}`;

      card.innerHTML = `
        <input
          class="session-check"
          type="checkbox"
          aria-label="Mark ${escapeHtml(plan.subject)} complete"
          ${plan.done ? 'checked' : ''}
        >
        <div class="session-main">
          <strong>${escapeHtml(plan.subject)}</strong>
          <p>${escapeHtml(plan.goal || 'Study session')}</p>
          <span class="session-meta">
            ${escapeHtml(plan.date)} · ${Number(plan.duration)} min
          </span>
        </div>
        <button type="button" class="delete-session" aria-label="Delete session">×</button>
      `;

      card.querySelector('.session-check').addEventListener('change', event => {
        const allPlans = getPlans();
        const item = allPlans.find(entry => entry.id === plan.id);

        if (item) item.done = event.target.checked;

        savePlans(allPlans);
        renderPlans();
      });

      card.querySelector('.delete-session').addEventListener('click', () => {
        savePlans(getPlans().filter(entry => entry.id !== plan.id));
        renderPlans();
        showToast('Study session removed.');
      });

      holder.appendChild(card);
    });
  }

  const plannerForm = $('#plannerForm');

  if (plannerForm) {
    plannerForm.addEventListener('submit', event => {
      event.preventDefault();

      const form = new FormData(event.currentTarget);
      const plans = getPlans();

      plans.push({
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        subject: String(form.get('subject') || '').trim(),
        date: form.get('date'),
        duration: Number(form.get('duration')),
        goal: String(form.get('goal') || '').trim(),
        done: false
      });

      savePlans(plans);
      renderPlans();
      event.currentTarget.reset();

      if (planDate) planDate.value = todayString();

      showToast('Your study session was added!');
    });
  }

  const clearPlansButton = $('#clearPlans');

  if (clearPlansButton) {
    clearPlansButton.addEventListener('click', () => {
      if (getPlans().length && confirm('Clear all planned study sessions?')) {
        savePlans([]);
        renderPlans();
        showToast('All study sessions cleared.');
      }
    });
  }

  renderPlans();

  // --------------------------------------------------
  // CHARTS AND ANALYTICS
  // --------------------------------------------------
  function createChart(canvas, grades, labels) {
    if (!window.Chart || !canvas) return null;

    return new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Predicted grade',
          data: grades,
          borderColor: '#7865e8',
          backgroundColor: 'rgba(120,101,232,.12)',
          fill: true,
          tension: 0.35,
          borderWidth: 2.5,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: '#fff',
          pointBorderColor: '#7865e8',
          pointBorderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#292541',
            padding: 11,
            displayColors: false,
            callbacks: {
              label: context => ` Predicted grade: ${context.parsed.y} / 20`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#9999ae', font: { size: 10 } },
            border: { display: false }
          },
          y: {
            min: 0,
            max: 20,
            grid: { color: 'rgba(145,143,174,.13)' },
            ticks: {
              stepSize: 5,
              color: '#9999ae',
              font: { size: 10 }
            },
            border: { display: false }
          }
        }
      }
    });
  }

  function formatHistory(history) {
    return [...(history || [])].reverse().map((item, index) => {
      let label = `#${index + 1}`;

      if (item.created_at) {
        const parsedDate = new Date(
          item.created_at.replace(' ', 'T')
        );

        if (!Number.isNaN(parsedDate.getTime())) {
          label = parsedDate.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric'
          });
        }
      }

      return {
        grade: Number(item.predicted_grade),
        label
      };
    }).filter(item => Number.isFinite(item.grade));
  }

  async function loadStats() {
    try {
      const response = await fetch('/api/stats');

      if (!response.ok) {
        throw new Error('Stats endpoint unavailable');
      }

      const data = await response.json();
      const total = Number(data.total_predictions || 0);
      const average = data.average_predicted_grade;

      const totalPredictions = $('#totalPredictions');
      const analyticsTotal = $('#analyticsTotal');
      const averageGrade = $('#averageGrade');
      const analyticsAverage = $('#analyticsAverage');

      if (totalPredictions) totalPredictions.textContent = total;
      if (analyticsTotal) analyticsTotal.textContent = total;

      const averageText = average == null ? '—' : Number(average).toFixed(1);

      if (averageGrade) averageGrade.textContent = averageText;
      if (analyticsAverage) analyticsAverage.textContent = averageText;

      const history = formatHistory(data.recent_predictions || []);
      const grades = history.map(item => item.grade);
      const labels = history.map(item => item.label);

      const chartEmpty = $('#chartEmpty');
      const analyticsEmpty = $('#analyticsEmpty');

      if (chartEmpty) chartEmpty.style.display = grades.length ? 'none' : 'flex';
      if (analyticsEmpty) analyticsEmpty.style.display = grades.length ? 'none' : 'flex';

      if (performanceChart) performanceChart.destroy();
      if (analyticsChart) analyticsChart.destroy();

      performanceChart = createChart($('#performanceChart'), grades, labels);
      analyticsChart = createChart($('#analyticsChart'), grades, labels);
    } catch (error) {
      console.error('Could not load stats:', error);

      const chartEmpty = $('#chartEmpty');
      const analyticsEmpty = $('#analyticsEmpty');

      if (chartEmpty) {
        chartEmpty.style.display = 'flex';
        chartEmpty.textContent = 'Could not load prediction history. Check that Flask is running.';
      }

      if (analyticsEmpty) {
        analyticsEmpty.style.display = 'flex';
        analyticsEmpty.textContent = 'Could not load prediction history. Check that Flask is running.';
      }
    }
  }

  const refreshStatsButton = $('#refreshStats');

  if (refreshStatsButton) {
    refreshStatsButton.addEventListener('click', loadStats);
  }

  // --------------------------------------------------
  // GRADE PREDICTION
  // --------------------------------------------------
  const predictionForm = $('#predictionForm');

  if (predictionForm) {
    predictionForm.addEventListener('submit', async event => {
      event.preventDefault();

      const button = $('#predictButton');
      const errorBox = $('#predictionError');

      if (!button || !errorBox) return;

      errorBox.style.display = 'none';
      button.disabled = true;
      button.innerHTML = '<span>◌</span> Predicting…';

      try {
        const form = new FormData(event.currentTarget);
        const payload = {};

        for (const [key, value] of form.entries()) {
          payload[key] = value;
        }

        const response = await fetch('/predict', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Prediction failed. Please try again.');
        }

        const grade = Number(data.predicted_grade);

        if (!Number.isFinite(grade)) {
          throw new Error('The server returned an invalid predicted grade.');
        }

        const predictedGrade = $('#predictedGrade');
        const resultMeter = $('#resultMeter');
        const resultMessage = $('#resultMessage');
        const resultLevel = $('#resultLevel');
        const resultAdvice = $('#resultAdvice');
        const resultCard = $('#resultCard');
        const meterTrack = $('.result-meter');

        if (predictedGrade) predictedGrade.textContent = grade.toFixed(2);
        if (resultMeter) {
          resultMeter.style.width = `${Math.max(0, Math.min(100, grade / 20 * 100))}%`;
        }
        if (meterTrack) meterTrack.setAttribute('aria-valuenow', String(grade));

        let level = 'Needs support';
        let message = 'This estimate suggests reviewing core topics and building a steady practice routine.';
        let advice = 'Start with one difficult topic, practise a few questions daily, and ask a teacher or classmate when you get stuck.';
        if (grade >= 16) {
          level = 'Strong estimate';
          message = 'Your estimate is in a strong range. Keep your learning habits consistent.';
          advice = 'Maintain your routine, practise challenging questions, and revise regularly so you can retain what you have learned.';
        } else if (grade >= 12) {
          level = 'Good progress';
          message = 'Your estimate is in a promising range, with room to strengthen your results.';
          advice = 'Review mistakes from recent tests, focus on two topics that need work, and schedule short revision sessions each week.';
        } else if (grade >= 10) {
          level = 'Developing';
          message = 'This estimate gives you a starting point for targeted improvement.';
          advice = 'Create a simple weekly plan, practise foundational questions first, and check your understanding after each study session.';
        }

        if (resultLevel) resultLevel.textContent = level;
        if (resultMessage) resultMessage.textContent = message;
        if (resultAdvice) resultAdvice.textContent = advice;
        if (resultCard) resultCard.classList.add('has-result');

        showToast('Grade prediction completed and saved.');
        await loadStats();
      } catch (error) {
        errorBox.textContent =
          error.message || 'Could not connect to the server. Make sure Flask is running.';
        errorBox.style.display = 'block';
      } finally {
        button.disabled = false;
        button.innerHTML = '<span>✧</span> Predict final grade';
      }
    });
  }

  if (predictionForm) {
    predictionForm.addEventListener('reset', () => {
      const errorBox = $('#predictionError');
      if (errorBox) {
        errorBox.textContent = '';
        errorBox.style.display = 'none';
      }
      const predictedGrade = $('#predictedGrade');
      const resultMeter = $('#resultMeter');
      const resultLevel = $('#resultLevel');
      const resultMessage = $('#resultMessage');
      const resultAdvice = $('#resultAdvice');
      const resultCard = $('#resultCard');
      const meterTrack = $('.result-meter');
      if (predictedGrade) predictedGrade.textContent = '—';
      if (resultMeter) resultMeter.style.width = '0%';
      if (meterTrack) meterTrack.setAttribute('aria-valuenow', '0');
      if (resultLevel) resultLevel.textContent = 'Waiting for your first prediction';
      if (resultMessage) resultMessage.textContent = 'Complete the student information and select “Predict final grade” to see your estimate.';
      if (resultAdvice) resultAdvice.textContent = 'Your personalized study guidance will appear here after prediction.';
      if (resultCard) resultCard.classList.remove('has-result');
    });
  }

  // --------------------------------------------------
  // ACCOUNT POPUP
  // --------------------------------------------------
  const accountOverlay = $('#accountOverlay');
  const accountForm = $('#accountForm');
  const accountStatus = $('#accountStatus');
  const accountMessage = $('#accountMessage');
  const logoutButton = $('#logoutButton');
  const topLogoutButton = $('#topLogoutButton');

  let accountMode = 'login';

  function setAccountMessage(message, isError = false) {
    if (!accountMessage) return;

    accountMessage.textContent = message;
    accountMessage.style.color = isError ? '#c44d61' : '#219a72';
  }

  function setAccountMode(mode) {
    accountMode = mode;

    const signup = mode === 'signup';
    const signupTab = $('#signupTab');
    const loginTab = $('#loginTab');
    const accountName = $('#accountName');
    const accountNameLabel = $('#accountNameLabel');
    const accountSubmit = $('#accountSubmit');
    const accountPassword = $('#accountPassword');
    const confirmPassword = $('#accountConfirmPassword');
    const confirmPasswordLabel = $('#confirmPasswordLabel');
    const passwordRules = $('#passwordRules');

    if (confirmPassword) {
      confirmPassword.style.display = signup ? 'block' : 'none';
      confirmPassword.required = signup;
      confirmPassword.value = '';
    }
    if (confirmPasswordLabel) {
      confirmPasswordLabel.style.display = signup ? 'block' : 'none';
    }
    if (passwordRules) {
      passwordRules.style.display = signup ? 'block' : 'none';
    }
    if (accountPassword) {
      accountPassword.minLength = signup ? 8 : 1;
    }

    if (signupTab) signupTab.classList.toggle('active', signup);
    if (loginTab) loginTab.classList.toggle('active', !signup);

    if (accountName) {
      accountName.style.display = signup ? 'block' : 'none';
      accountName.required = signup;
    }

    if (accountNameLabel) {
      accountNameLabel.style.display = signup ? 'block' : 'none';
    }

    if (accountSubmit) {
      accountSubmit.textContent = signup ? 'Create account' : 'Login';
    }

    if (accountPassword) {
      accountPassword.autocomplete = signup ? 'new-password' : 'current-password';
    }

    setAccountMessage('');
  }

  function updateAccountUI(user) {
    const loggedIn = Boolean(user && user.logged_in);
    const tabs = $('.account-tabs');

    if (accountStatus) {
      accountStatus.textContent = loggedIn
        ? `Logged in as ${user.name} (${user.email})`
        : 'Not logged in. Please log in or sign up.';
    }

    if (tabs) tabs.style.display = loggedIn ? 'none' : 'flex';
    if (accountForm) accountForm.style.display = loggedIn ? 'none' : 'block';
    if (logoutButton) logoutButton.style.display = loggedIn ? 'block' : 'none';
    if (topLogoutButton) topLogoutButton.style.display = loggedIn ? 'inline-flex' : 'none';

    const profileName = $('.profile-text strong');
    const profileDetail = $('.profile-text span');
    // Profile-gender.js owns the avatar emoji. Do not replace the emoji with
    // the user's initial when the account popup opens or account status refreshes.
    if (profileName) {
      profileName.textContent = loggedIn ? user.name : 'Student';
    }

    if (profileDetail) {
      profileDetail.textContent = loggedIn ? 'Logged in' : 'Not logged in';
    }

    if (typeof window.updateProfileAppearance === 'function') {
      window.updateProfileAppearance();
    }

    if (!loggedIn) {
      if (accountForm) accountForm.reset();
      setAccountMode('login');
    }
  }

  async function refreshAccountStatus() {
    if (!accountStatus) {
      console.error('studyPlanner AI: #accountStatus is missing from index.html');
      return;
    }

    accountStatus.textContent = 'Checking account status...';

    try {
      const response = await fetch('/api/account', {
        method: 'GET',
        credentials: 'same-origin'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Could not check account status.');
      }

      updateAccountUI(data);
    } catch (error) {
      console.error('Account status error:', error);
      accountStatus.textContent =
        'Could not check account status. Check Flask and the /api/account route.';
    }
  }

  function openAccount() {
    if (!accountOverlay) {
      console.error('studyPlanner AI: #accountOverlay is missing from index.html');
      showToast('Account popup HTML is missing. Check index.html.');
      return;
    }

    accountOverlay.style.display = 'flex';
    setAccountMessage('');
    refreshAccountStatus();
  }

  function closeAccount() {
    if (accountOverlay) accountOverlay.style.display = 'none';
  }

  // Open login/signup popup from the profile page button.
  const profileAccountButton = $('#profileAccountButton');
  if (profileAccountButton) {
    profileAccountButton.addEventListener('click', openAccount);
  }

  // Click profile or avatar to open account popup
  $$('.profile, .top-avatar').forEach(item => {
    item.style.cursor = 'pointer';
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');

    item.addEventListener('click', openAccount);

    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openAccount();
      }
    });
  });

  const closeAccountButton = $('#closeAccount');

  if (closeAccountButton) {
    closeAccountButton.addEventListener('click', closeAccount);
  }

  if (accountOverlay) {
    accountOverlay.addEventListener('click', event => {
      if (event.target === accountOverlay) closeAccount();
    });
  } else {
    console.error('studyPlanner AI: Account popup (#accountOverlay) not found.');
  }

  const loginTab = $('#loginTab');
  const signupTab = $('#signupTab');

  if (loginTab) {
    loginTab.addEventListener('click', () => setAccountMode('login'));
  }

  if (signupTab) {
    signupTab.addEventListener('click', () => setAccountMode('signup'));
  }

  // Login and registration
  if (accountForm) {
    accountForm.addEventListener('submit', async event => {
      event.preventDefault();

      const submitButton = $('#accountSubmit');
      const emailInput = $('#accountEmail');
      const passwordInput = $('#accountPassword');
      const nameInput = $('#accountName');

      if (!emailInput || !passwordInput || !submitButton) {
        setAccountMessage('Account form HTML is incomplete.', true);
        return;
      }

      const payload = {
        email: emailInput.value.trim(),
        password: passwordInput.value
      };

      if (accountMode === 'signup') {
        payload.name = nameInput ? nameInput.value.trim() : '';
        payload.confirm_password = $('#accountConfirmPassword')
          ? $('#accountConfirmPassword').value
          : '';

        const password = payload.password;
        const strongPassword =
          password.length >= 8 &&
          /[A-Z]/.test(password) &&
          /[a-z]/.test(password) &&
          /\d/.test(password) &&
          /[^A-Za-z0-9]/.test(password);

        if (!strongPassword) {
          setAccountMessage(
            'Use at least 8 characters with uppercase, lowercase, a number and a special character.',
            true
          );
          return;
        }
        if (password !== payload.confirm_password) {
          setAccountMessage('Both passwords must match.', true);
          return;
        }
      }

      submitButton.disabled = true;
      submitButton.textContent = 'Please wait...';

      try {
        const endpoint = accountMode === 'signup' ? '/register' : '/login';

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Account request failed.');
        }

        updateAccountUI(data);
        showToast(data.message || 'Account updated successfully.');

        if (accountStatus && data.message) {
          accountStatus.textContent = data.message;
        }

        if (accountForm) accountForm.reset();
      } catch (error) {
        console.error('Login/signup error:', error);
        setAccountMessage(error.message || 'Could not connect to Flask.', true);
      } finally {
        submitButton.disabled = false;
        submitButton.textContent =
          accountMode === 'signup' ? 'Create account' : 'Login';
      }
    });
  } else {
    console.error('studyPlanner AI: #accountForm is missing from index.html');
  }

  // Logout from either the account popup or the top bar.
  async function performLogout(button) {
    if (button) button.disabled = true;

    try {
      const response = await fetch('/logout', {
        method: 'POST',
        credentials: 'same-origin'
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Logout failed.');
      }

      updateAccountUI({ logged_in: false });
      setAccountMessage('You have logged out.');
      showToast('Logged out successfully.');
      if (accountOverlay) accountOverlay.style.display = 'none';
    } catch (error) {
      console.error('Logout error:', error);
      if (button === logoutButton) {
        setAccountMessage(error.message || 'Logout failed.', true);
      } else {
        showToast(error.message || 'Logout failed. Please try again.');
      }
    } finally {
      if (button) button.disabled = false;
    }
  }

  if (logoutButton) {
    logoutButton.addEventListener('click', () => performLogout(logoutButton));
  }

  if (topLogoutButton) {
    topLogoutButton.addEventListener('click', () => performLogout(topLogoutButton));
  }

  // --------------------------------------------------

  // --------------------------------------------------
  // ADDITIONAL PAGES: LOCAL STORAGE HELPERS
  // --------------------------------------------------
  function readLocal(key, fallback = []) {
    try {
      const value = JSON.parse(localStorage.getItem(`studyPlanner-${key}`) || 'null');
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function writeLocal(key, value) {
    localStorage.setItem(`studyPlanner-${key}`, JSON.stringify(value));
  }

  function safeText(value) {
    return escapeHtml(value == null ? '' : value);
  }

  function renderTasks() {
    const holder = $('#taskList');
    if (!holder) return;
    const tasks = readLocal('tasks', []);
    const count = $('#taskCount');
    if (count) count.textContent = `${tasks.filter(t => !t.done).length} open · ${tasks.length} total`;
    if (!tasks.length) {
      holder.innerHTML = '<div class="empty-state"><span>✓</span><strong>No tasks yet</strong><p>Add a task or goal above to get started.</p></div>';
      return;
    }
    holder.innerHTML = tasks
      .slice()
      .sort((a, b) => a.due.localeCompare(b.due))
      .map(task => `<div class="saved-item ${task.done ? 'is-done' : ''}">
        <label class="saved-item-main"><input type="checkbox" data-task-check="${task.id}" ${task.done ? 'checked' : ''}><span><strong>${safeText(task.title)}</strong><small>Due ${safeText(task.due)}</small></span></label>
        <button type="button" class="delete-session" data-task-delete="${task.id}" aria-label="Delete task">×</button>
      </div>`).join('');
  }

  const taskForm = $('#taskForm');
  if (taskForm) {
    const taskDue = $('#taskDue');
    if (taskDue) taskDue.value = todayString();
    taskForm.addEventListener('submit', event => {
      event.preventDefault();
      const title = $('#taskTitle').value.trim();
      const due = $('#taskDue').value;
      if (!title || !due) return;
      const tasks = readLocal('tasks', []);
      tasks.push({ id: `${Date.now()}-${Math.random()}`, title, due, done: false });
      writeLocal('tasks', tasks);
      taskForm.reset();
      if (taskDue) taskDue.value = todayString();
      renderTasks();
      showToast('Task added.');
    });
  }

  const taskList = $('#taskList');
  if (taskList) {
    taskList.addEventListener('change', event => {
      const id = event.target.dataset.taskCheck;
      if (!id) return;
      const tasks = readLocal('tasks', []);
      const task = tasks.find(item => item.id === id);
      if (task) task.done = event.target.checked;
      writeLocal('tasks', tasks);
      renderTasks();
    });
    taskList.addEventListener('click', event => {
      const id = event.target.dataset.taskDelete;
      if (!id) return;
      writeLocal('tasks', readLocal('tasks', []).filter(item => item.id !== id));
      renderTasks();
    });
  }

  function renderTimetable() {
    const holder = $('#timetableList');
    if (!holder) return;
    const entries = readLocal('timetable', []);
    const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    entries.sort((a, b) => order.indexOf(a.day) - order.indexOf(b.day) || a.time.localeCompare(b.time));
    if (!entries.length) {
      holder.innerHTML = '<div class="empty-state"><span>▦</span><strong>Your timetable is empty</strong><p>Add your first session above.</p></div>';
      return;
    }
    holder.innerHTML = entries.map(entry => `<div class="saved-item"><div class="saved-item-main"><span class="timetable-day">${safeText(entry.day)}</span><span><strong>${safeText(entry.subject)}</strong><small>${safeText(entry.time)} · ${Number(entry.duration)} minutes</small></span></div><button type="button" class="delete-session" data-tt-delete="${entry.id}" aria-label="Delete session">×</button></div>`).join('');
  }

  const timetableForm = $('#timetableForm');
  if (timetableForm) {
    timetableForm.addEventListener('submit', event => {
      event.preventDefault();
      const subject = $('#ttSubject').value.trim();
      const time = $('#ttTime').value;
      const duration = Number($('#ttDuration').value);
      if (!subject || !time || duration < 10 || duration > 300) return;
      const entries = readLocal('timetable', []);
      entries.push({ id: `${Date.now()}-${Math.random()}`, day: $('#ttDay').value, time, subject, duration });
      writeLocal('timetable', entries);
      timetableForm.reset();
      $('#ttDuration').value = 45;
      renderTimetable();
      showToast('Timetable session added.');
    });
  }
  const timetableList = $('#timetableList');
  if (timetableList) {
    timetableList.addEventListener('click', event => {
      const id = event.target.dataset.ttDelete;
      if (!id) return;
      writeLocal('timetable', readLocal('timetable', []).filter(item => item.id !== id));
      renderTimetable();
    });
  }

  let editingNoteId = null;
  function renderNotes() {
    const holder = $('#notesList');
    if (!holder) return;
    const notes = readLocal('notes', []);
    if (!notes.length) {
      holder.innerHTML = '<div class="empty-state"><span>▤</span><strong>No notes saved</strong><p>Create your first revision note above.</p></div>';
      return;
    }
    holder.innerHTML = notes.slice().reverse().map(note => `<article class="panel note-card"><div class="note-card-top"><span class="settings-tag">${safeText(note.subject || 'General')}</span><div><button class="subtle-button" type="button" data-note-edit="${note.id}">Edit</button> <button class="subtle-button" type="button" data-note-delete="${note.id}">Delete</button></div></div><h3>${safeText(note.title)}</h3><p class="note-body">${safeText(note.content)}</p><small>${safeText(note.updatedAt || note.createdAt || '')}</small></article>`).join('');
  }
  const noteForm = $('#noteForm');
  if (noteForm) {
    noteForm.addEventListener('submit', event => {
      event.preventDefault();
      const title = $('#noteTitle').value.trim();
      const content = $('#noteContent').value.trim();
      if (!title || !content) return;
      const notes = readLocal('notes', []);
      const now = new Date().toLocaleString();
      if (editingNoteId) {
        const note = notes.find(item => item.id === editingNoteId);
        if (note) Object.assign(note, { title, content, subject: $('#noteSubject').value.trim(), updatedAt: now });
      } else {
        notes.push({ id: `${Date.now()}-${Math.random()}`, title, content, subject: $('#noteSubject').value.trim(), createdAt: now });
      }
      writeLocal('notes', notes);
      noteForm.reset();
      editingNoteId = null;
      $('#noteSubmit').textContent = '＋ Save note';
      $('#noteCancelEdit').hidden = true;
      renderNotes();
      showToast('Note saved.');
    });
  }
  const notesList = $('#notesList');
  if (notesList) {
    notesList.addEventListener('click', event => {
      const editId = event.target.dataset.noteEdit;
      const deleteId = event.target.dataset.noteDelete;
      const notes = readLocal('notes', []);
      if (deleteId) {
        writeLocal('notes', notes.filter(item => item.id !== deleteId));
        renderNotes();
      }
      if (editId) {
        const note = notes.find(item => item.id === editId);
        if (!note) return;
        editingNoteId = editId;
        $('#noteTitle').value = note.title;
        $('#noteSubject').value = note.subject || '';
        $('#noteContent').value = note.content;
        $('#noteSubmit').textContent = 'Save changes';
        $('#noteCancelEdit').hidden = false;
        $('#noteForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }
  const cancelNoteEdit = $('#noteCancelEdit');
  if (cancelNoteEdit) {
    cancelNoteEdit.addEventListener('click', () => {
      editingNoteId = null;
      noteForm.reset();
      $('#noteSubmit').textContent = '＋ Save note';
      cancelNoteEdit.hidden = true;
    });
  }

  // Performance history from Flask
  async function loadHistory() {
    const holder = $('#historyRows');
    if (!holder) return;
    holder.innerHTML = '<tr><td colspan="4">Loading history...</td></tr>';
    try {
      const response = await fetch('/api/history', { credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not load history');
      if (!data.history.length) {
        holder.innerHTML = '<tr><td colspan="4">No predictions saved yet. Use Grade prediction first.</td></tr>';
        return;
      }
      holder.innerHTML = data.history.map((item, index) => {
        const grade = Number(item.predicted_grade);
        const performance = grade >= 16 ? 'Excellent' : grade >= 12 ? 'Good' : grade >= 10 ? 'Average' : 'Needs improvement';
        return `<tr><td>${index + 1}</td><td>${grade.toFixed(2)} / 20</td><td>${performance}</td><td>${safeText(item.created_at || '—')}</td></tr>`;
      }).join('');
    } catch (error) {
      holder.innerHTML = `<tr><td colspan="4">${safeText(error.message)}</td></tr>`;
    }
  }
  const historyRefresh = $('#historyRefresh');
  if (historyRefresh) historyRefresh.addEventListener('click', loadHistory);

  async function loadRecommendations() {
    const summary = $('#recommendationSummary');
    if (!summary) return;
    try {
      const response = await fetch('/api/history', { credentials: 'same-origin' });
      const data = await response.json();
      if (!response.ok || !data.success || !data.history.length) {
        summary.textContent = 'Run a grade prediction to get more tailored guidance. Start with regular study sessions, active recall and weekly review.';
        return;
      }
      const latest = Number(data.history[0].predicted_grade);
      let advice = '';
      if (latest >= 16) {
        advice = 'Your latest predicted grade is strong. Keep your routine steady, explain difficult topics from memory, and use practice tests to maintain progress.';
      } else if (latest >= 12) {
        advice = 'Your latest predicted grade suggests room to grow. Schedule focused revision for weaker topics, practice questions, and review mistakes after each session.';
      } else if (latest >= 10) {
        advice = 'Build a consistent foundation. Break chapters into small goals, study in short sessions, and ask for help when a concept remains unclear.';
      } else {
        advice = 'Start with the basics and one manageable goal at a time. Use short daily sessions, revisit class notes, and practice with feedback rather than cramming.';
      }
      summary.textContent = `Latest predicted grade: ${latest.toFixed(2)} / 20. ${advice} This is guidance, not a guarantee of actual results.`;
    } catch {
      summary.textContent = 'Recommendations could not load right now. You can still use the planner to create a regular study routine.';
    }
  }

  // General study skills quiz
  const quizQuestions = [
    { q: 'Which approach usually helps long-term memory?', options: ['Cramming everything once', 'Spaced practice over time', 'Only rereading headings'], answer: 1 },
    { q: 'What is a useful first step for a large assignment?', options: ['Break it into smaller tasks', 'Wait until the last day', 'Skip planning'], answer: 0 },
    { q: 'During active recall, you should:', options: ['Try to remember without looking first', 'Copy the page word for word', 'Avoid checking answers'], answer: 0 },
    { q: 'A focused study session works best when you:', options: ['Keep every notification on', 'Set one clear goal', 'Switch tasks every minute'], answer: 1 },
    { q: 'After a practice test, it is useful to:', options: ['Ignore mistakes', 'Review errors and learn why', 'Only look at the score'], answer: 1 }
  ];
  const quizHolder = $('#quizQuestions');
  if (quizHolder) {
    quizHolder.innerHTML = quizQuestions.map((question, index) => `<fieldset class="quiz-question"><legend>${index + 1}. ${safeText(question.q)}</legend>${question.options.map((option, optionIndex) => `<label><input type="radio" name="quiz-${index}" value="${optionIndex}"> ${safeText(option)}</label>`).join('')}</fieldset>`).join('');
  }
  const submitQuiz = $('#submitQuiz');
  if (submitQuiz) {
    submitQuiz.addEventListener('click', () => {
      let score = 0;
      let answered = 0;
      quizQuestions.forEach((question, index) => {
        const selected = document.querySelector(`input[name="quiz-${index}"]:checked`);
        if (selected) {
          answered += 1;
          if (Number(selected.value) === question.answer) score += 1;
        }
      });
      const result = $('#quizResult');
      if (answered < quizQuestions.length) {
        result.textContent = `You answered ${answered} of ${quizQuestions.length}. Please answer every question first.`;
        return;
      }
      result.textContent = `Your score: ${score} / ${quizQuestions.length}. ${score === quizQuestions.length ? 'Excellent work!' : 'Review the explanations in your study notes and try again.'}`;
      writeLocal('lastQuiz', { score, total: quizQuestions.length, date: new Date().toISOString() });
    });
  }

  // Custom focus timer
  let timerSeconds = 25 * 60;
  let timerRemaining = timerSeconds;
  let timerInterval = null;

  function renderTimer() {
    const display = $('#timerDisplay');
    if (!display) return;
    const hours = Math.floor(timerRemaining / 3600);
    const minutes = Math.floor((timerRemaining % 3600) / 60);
    const seconds = timerRemaining % 60;
    display.textContent = hours > 0
      ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  function stopTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
  }

  function getCustomTimerSeconds() {
    const hoursInput = $('#timerHours');
    const minutesInput = $('#timerMinutes');
    const secondsInput = $('#timerSeconds');
    const hours = Math.max(0, Math.min(99, Number(hoursInput?.value) || 0));
    const minutes = Math.max(0, Math.min(59, Number(minutesInput?.value) || 0));
    const seconds = Math.max(0, Math.min(59, Number(secondsInput?.value) || 0));
    if (hoursInput) hoursInput.value = String(hours);
    if (minutesInput) minutesInput.value = String(minutes);
    if (secondsInput) secondsInput.value = String(seconds);
    return hours * 3600 + minutes * 60 + seconds;
  }

  const timerSet = $('#timerSet');
  if (timerSet) timerSet.addEventListener('click', () => {
    stopTimer();
    const chosenSeconds = getCustomTimerSeconds();
    const status = $('#timerStatus');
    if (chosenSeconds <= 0) {
      if (status) status.textContent = 'Please set a duration greater than zero.';
      return;
    }
    timerSeconds = chosenSeconds;
    timerRemaining = timerSeconds;
    renderTimer();
    if (status) status.textContent = 'Custom timer is ready. Press Start when you are ready.';
  });

  const timerStart = $('#timerStart');
  if (timerStart) timerStart.addEventListener('click', () => {
    if (timerInterval) return;
    if (timerRemaining <= 0) {
      const status = $('#timerStatus');
      if (status) status.textContent = 'Set a new duration before starting the timer.';
      return;
    }
    const status = $('#timerStatus');
    if (status) status.textContent = 'Timer in progress. Stay with one task.';
    timerInterval = setInterval(() => {
      timerRemaining -= 1;
      renderTimer();
      if (timerRemaining <= 0) {
        stopTimer();
        timerRemaining = 0;
        renderTimer();
        if (status) status.textContent = 'Timer complete! Take a moment before the next one.';
        showToast('Timer complete!');
      }
    }, 1000);
  });

  const timerPause = $('#timerPause');
  if (timerPause) timerPause.addEventListener('click', () => {
    stopTimer();
    const status = $('#timerStatus');
    if (status) status.textContent = 'Timer paused.';
  });

  const timerReset = $('#timerReset');
  if (timerReset) timerReset.addEventListener('click', () => {
    stopTimer();
    timerRemaining = timerSeconds;
    renderTimer();
    const status = $('#timerStatus');
    if (status) status.textContent = 'Timer reset to your selected duration.';
  });

  // --------------------------------------------------
  // PROFILE PAGE
  // --------------------------------------------------

  async function loadProfile() {
    const message = $('#profileMessage');
    const nameInput = $('#profileFullName');
    const emailInput = $('#profileEmail');

    try {
      const response = await fetch('/api/profile', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store'
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        if (response.status === 401) {
          if (message) {
            message.textContent =
              'Please log in first to save your profile.';
          }
          return;
        }

        throw new Error(data.error || 'Could not load profile.');
      }

      if (nameInput) nameInput.value = data.name || '';
      if (emailInput) emailInput.value = data.email || '';

      if (window.restoreProfileGender) {
        window.restoreProfileGender(data.gender || '');
      }

      if (window.updateProfileAppearance) {
        window.updateProfileAppearance();
      }

      if (message) message.textContent = '';

    } catch (error) {
      console.error('Profile loading error:', error);

      if (message) message.textContent = error.message;
    }
  }

  const profileForm = $('#profileForm');

  if (profileForm) {
    profileForm.addEventListener('submit', async function (event) {
      event.preventDefault();

      const message = $('#profileMessage');
      const nameInput = $('#profileFullName');
      const emailInput = $('#profileEmail');

      const name = nameInput ? nameInput.value.trim() : '';
      const email = emailInput ? emailInput.value.trim().toLowerCase() : '';

      const gender = window.getSelectedProfileGender
        ? window.getSelectedProfileGender()
        : '';

      if (!name) {
        if (message) message.textContent = 'Please enter your full name.';
        if (nameInput) nameInput.focus();
        return;
      }

      if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        if (message) message.textContent = 'Please enter a valid email address.';
        if (emailInput) emailInput.focus();
        return;
      }

      if (!['Male', 'Female'].includes(gender)) {
        if (message) message.textContent = 'Please select Male or Female.';
        return;
      }

      const saveButton = profileForm.querySelector(
        'button[type="submit"]'
      );

      if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = 'Saving...';
      }

      if (message) message.textContent = '';

      try {
        const response = await fetch('/api/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'same-origin',
          cache: 'no-store',
          body: JSON.stringify({
            name: name,
            email: email,
            gender: gender
          })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.error ||
            (response.status === 401
              ? 'Please log in before saving your profile.'
              : 'Profile could not be saved.')
          );
        }

        // Save locally only after the server confirms success.
        localStorage.setItem(
          'studyplanner_profile_gender',
          data.gender
        );

        if (nameInput) nameInput.value = data.name || name;
        if (emailInput) emailInput.value = data.email || '';

        if (window.restoreProfileGender) {
          window.restoreProfileGender(data.gender);
        }

        if (window.updateProfileAppearance) {
          window.updateProfileAppearance();
        }

        const profileName = $('.profile-text strong');
        if (profileName) profileName.textContent = data.name;

        const sidebarName = $('#sidebarProfileName');
        if (sidebarName) sidebarName.textContent = data.name;

        const previewName = $('#profilePreviewName');
        if (previewName) previewName.textContent = data.name;

        if (message) {
          message.textContent = 'Profile saved successfully!';
        }

        showToast('Profile saved successfully!');

      } catch (error) {
        console.error('Profile save error:', error);

        if (message) {
          message.textContent = error.message;
        }
      } finally {
        if (saveButton) {
          saveButton.disabled = false;
          saveButton.textContent = 'Save profile';
        }
      }
    });
  }

  // --------------------------------------------------
  // END PROFILE PAGE
  // --------------------------------------------------

  // Settings
  const exportData = $('#exportData');
  if (exportData) {
    exportData.addEventListener('click', () => {
      const data = {
        tasks: readLocal('tasks', []),
        timetable: readLocal('timetable', []),
        notes: readLocal('notes', [])
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'studyplanner-local-data.json';
      anchor.click();
      URL.revokeObjectURL(url);
      showToast('Local data export prepared.');
    });
  }

  // INITIALIZE
  // --------------------------------------------------
  if (location.hash) {
    showView(location.hash.slice(1));
  }

  loadStats();
  refreshAccountStatus();
  renderTasks();
  renderTimetable();
  renderNotes();
  loadHistory();
  loadRecommendations();
  loadProfile();
  renderTimer();

})();
