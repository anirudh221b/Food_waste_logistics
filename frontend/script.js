/* Food Waste Logistics Tracking and Redistribution System — Frontend Script */

const API_BASE = '/api';
const PICKUP_NEXT = {
  Pending: 'Scheduled',
  Scheduled: 'Collected',
  Collected: 'Completed',
};

let currentUser = null;
let centrePollTimer = null;

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatTime(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return escapeHtml(iso);
  return date.toLocaleString();
}

function statusBadge(status) {
  const s = String(status || 'Pending');
  const cls = `badge badge-${s.toLowerCase()}`;
  return `<span class="${cls}">${escapeHtml(s)}</span>`;
}

function showAlert(el, type, message, retryFn) {
  if (!el) return;
  el.className = `alert alert-${type}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  if (retryFn) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-secondary btn-sm';
    btn.textContent = 'Retry';
    btn.addEventListener('click', () => {
      hideAlert(el);
      retryFn();
    });
    el.appendChild(btn);
  }
  el.classList.remove('hidden');
}

function hideAlert(el) {
  if (!el) return;
  el.classList.add('hidden');
  el.innerHTML = '';
}

function clearFieldErrors(prefix) {
  document.querySelectorAll(`[id^="err-${prefix}-"]`).forEach((el) => {
    el.textContent = '';
  });
  document.querySelectorAll('.input-invalid').forEach((el) => {
    el.classList.remove('input-invalid');
  });
}

function setFieldError(prefix, field, message) {
  const errEl = document.getElementById(`err-${prefix}-${field}`);
  if (errEl) errEl.textContent = message;
  const inputEl = document.querySelector(`[name="${field}"]`);
  if (inputEl) inputEl.classList.add('input-invalid');
}

/**
 * Fetch wrapper for all API calls. Normalises network and API error responses.
 */
async function apiFetch(path, options = {}) {
  const config = {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, config);
  } catch (networkErr) {
    const err = new Error('Network connection error. Please check your connection and retry.');
    err.isNetwork = true;
    throw err;
  }

  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok || !payload || !payload.success) {
    const apiErr = payload?.error || {};
    const err = new Error(apiErr.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = apiErr.code || 'SERVER_ERROR';
    err.fields = apiErr.fields || null;
    throw err;
  }

  return payload.data;
}

/* -------------------- Index Page -------------------- */

async function initIndexPage() {
  try {
    await apiFetch('/auth/me');
    const dashLink = document.getElementById('nav-dashboard-link');
    if (dashLink) dashLink.classList.remove('hidden');
  } catch {
    // Not signed in; keep default landing view
  }
}

/* -------------------- Login & Registration Page -------------------- */

async function initLoginPage() {
  const alertEl = document.getElementById('auth-alert');
  const loginTab = document.getElementById('tab-login');
  const regTab = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const regForm = document.getElementById('register-form');
  const roleSelect = document.getElementById('reg-role');
  const canteenGroup = document.getElementById('reg-canteen-group');
  const centreGroup = document.getElementById('reg-centre-group');

  // If already logged in, redirect to dashboard
  try {
    await apiFetch('/auth/me');
    window.location.href = 'dashboard.html';
    return;
  } catch {
    // Continue on login page
  }

  function switchTab(tab) {
    hideAlert(alertEl);
    const isLogin = tab === 'login';
    loginTab.classList.toggle('active', isLogin);
    regTab.classList.toggle('active', !isLogin);
    loginForm.classList.toggle('hidden', !isLogin);
    regForm.classList.toggle('hidden', isLogin);
  }

  loginTab.addEventListener('click', () => switchTab('login'));
  regTab.addEventListener('click', () => switchTab('register'));

  function updateRoleFields() {
    const role = roleSelect.value;
    canteenGroup.classList.toggle('hidden', role !== 'canteen_staff');
    centreGroup.classList.toggle('hidden', role !== 'centre');
  }
  roleSelect.addEventListener('change', updateRoleFields);
  updateRoleFields();

  // Populate canteen & centre options
  async function loadOptions() {
    try {
      const data = await apiFetch('/auth/options');
      const canteenSelect = document.getElementById('reg-canteen');
      const centreSelect = document.getElementById('reg-centre');

      canteenSelect.innerHTML = data.canteens
        .map((c) => `<option value="${c.canteen_id}">${escapeHtml(c.canteen_name)} (${escapeHtml(c.location)})</option>`)
        .join('');
      centreSelect.innerHTML = data.centres
        .map((c) => `<option value="${c.centre_id}">${escapeHtml(c.centre_name)} (${escapeHtml(c.location)})</option>`)
        .join('');
    } catch (err) {
      showAlert(alertEl, 'warning', err.message, loadOptions);
    }
  }
  loadOptions();

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(alertEl);
    clearFieldErrors('login');

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    let hasError = false;
    if (!email || !email.includes('@')) {
      setFieldError('login', 'email', 'Please enter a valid email address.');
      hasError = true;
    }
    if (!password) {
      setFieldError('login', 'password', 'Password is required.');
      hasError = true;
    }
    if (hasError) return;

    try {
      await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      window.location.href = 'dashboard.html';
    } catch (err) {
      showAlert(alertEl, 'error', err.message);
    }
  });

  regForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(alertEl);
    clearFieldErrors('reg');

    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const role = roleSelect.value;
    const canteen_id = document.getElementById('reg-canteen').value;
    const centre_id = document.getElementById('reg-centre').value;

    let hasError = false;
    if (name.length < 2) {
      setFieldError('reg', 'name', 'Name must be at least 2 characters.');
      hasError = true;
    }
    if (!email || !email.includes('@')) {
      setFieldError('reg', 'email', 'Please enter a valid email address.');
      hasError = true;
    }
    if (password.length < 8) {
      setFieldError('reg', 'password', 'Password must be at least 8 characters.');
      hasError = true;
    }
    if (hasError) return;

    const body = { name, email, password, role };
    if (role === 'canteen_staff') body.canteen_id = Number(canteen_id);
    if (role === 'centre') body.centre_id = Number(centre_id);

    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      switchTab('login');
      document.getElementById('login-email').value = email;
      showAlert(alertEl, 'success', 'Account created successfully. Please sign in.');
    } catch (err) {
      if (err.fields) {
        Object.entries(err.fields).forEach(([field, msg]) => setFieldError('reg', field, msg));
      }
      showAlert(alertEl, 'error', err.message);
    }
  });
}

/* -------------------- Dashboard Page -------------------- */

async function initDashboardPage() {
  const globalAlert = document.getElementById('global-alert');

  try {
    currentUser = await apiFetch('/auth/me');
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      window.location.href = 'login.html';
      return;
    }
    showAlert(globalAlert, 'error', err.message, initDashboardPage);
    return;
  }

  document.getElementById('user-greeting').textContent = `Signed in as ${currentUser.name}`;
  document.getElementById('user-role-badge').textContent = currentUser.role.replace('_', ' ');

  document.getElementById('logout-btn').addEventListener('click', async () => {
    if (centrePollTimer) clearInterval(centrePollTimer);
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on logout
    }
    window.location.href = 'login.html';
  });

  const viewEl = document.getElementById(`view-${currentUser.role}`);
  if (viewEl) viewEl.classList.remove('hidden');

  if (currentUser.role === 'canteen_staff') {
    await initCanteenView(globalAlert);
  } else if (currentUser.role === 'centre') {
    await initCentreView(globalAlert);
  } else if (currentUser.role === 'collection_staff') {
    await initCollectionView(globalAlert);
  } else if (currentUser.role === 'admin') {
    await initAdminView(globalAlert);
  }
}

/* ---------- Canteen Staff View ---------- */

async function initCanteenView(globalAlert) {
  const canteenSelect = document.getElementById('food-canteen');
  const surplusForm = document.getElementById('surplus-form');
  const resultBox = document.getElementById('surplus-result');

  async function loadCanteens() {
    const data = await apiFetch('/canteens');
    const items = currentUser.canteen_id
      ? data.items.filter((c) => c.canteen_id === currentUser.canteen_id)
      : data.items;
    canteenSelect.innerHTML = items
      .map((c) => `<option value="${c.canteen_id}">${escapeHtml(c.canteen_name)}</option>`)
      .join('');
  }

  async function loadCanteenData() {
    try {
      const [donationsData, surplusData] = await Promise.all([
        apiFetch('/donations'),
        apiFetch('/surplus'),
      ]);

      const donBody = document.getElementById('canteen-donations-body');
      donBody.innerHTML = donationsData.items.length
        ? donationsData.items
            .map(
              (d) => `<tr>
                <td>#${d.donation_id}</td>
                <td>${escapeHtml(d.food_name)}</td>
                <td>${d.weight} kg</td>
                <td>${d.estimated_meals}</td>
                <td>${escapeHtml(d.centre_name)}</td>
                <td>${statusBadge(d.status)}</td>
                <td>${statusBadge(d.pickup_status)}</td>
                <td>${formatTime(d.donation_time)}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="8" class="muted">No donation requests yet.</td></tr>';

      const surBody = document.getElementById('canteen-surplus-body');
      surBody.innerHTML = surplusData.items.length
        ? surplusData.items
            .map(
              (s) => `<tr>
                <td>#${s.food_id}</td>
                <td>${escapeHtml(s.food_name)}</td>
                <td>${s.weight} kg</td>
                <td>${s.portion_size} kg</td>
                <td>${s.estimated_meals}</td>
                <td>${s.donation_count}</td>
                <td>${formatTime(s.created_at)}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="7" class="muted">No surplus food submitted yet.</td></tr>';
    } catch (err) {
      showAlert(globalAlert, 'error', err.message, loadCanteenData);
    }
  }

  document.getElementById('canteen-refresh-btn').addEventListener('click', loadCanteenData);

  surplusForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(globalAlert);
    hideAlert(resultBox);
    clearFieldErrors('surplus');

    const food_name = document.getElementById('food-name').value.trim();
    const weightVal = document.getElementById('food-weight').value;
    const portionVal = document.getElementById('food-portion').value;
    const canteen_id = Number(canteenSelect.value);

    const weight = Number(weightVal);
    let hasError = false;

    if (!food_name) {
      setFieldError('surplus', 'food_name', 'Food name is required.');
      hasError = true;
    }
    if (!Number.isFinite(weight) || weight <= 0) {
      setFieldError('surplus', 'weight', 'Weight must be greater than 0.');
      hasError = true;
    }
    if (portionVal !== '' && (!Number.isFinite(Number(portionVal)) || Number(portionVal) <= 0)) {
      setFieldError('surplus', 'portion_size', 'Portion size must be greater than 0.');
      hasError = true;
    }
    if (hasError) return;

    const body = { food_name, weight, canteen_id };
    if (portionVal !== '') body.portion_size = Number(portionVal);

    try {
      const data = await apiFetch('/surplus', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      const mealsText = `Estimated meals: ${data.surplus.estimated_meals}. `;
      const matchText = data.donation
        ? `Matched with ${data.donation.centre_name}${
            data.donation.distance_km !== null ? ` (${data.donation.distance_km} km)` : ''
          } — Status: ${data.donation.status}.`
        : data.message;

      showAlert(resultBox, data.donation ? 'success' : 'warning', mealsText + matchText);
      surplusForm.reset();
      await loadCanteenData();
    } catch (err) {
      if (err.fields) {
        Object.entries(err.fields).forEach(([field, msg]) => setFieldError('surplus', field, msg));
      }
      showAlert(globalAlert, 'error', err.message);
    }
  });

  await loadCanteens();
  await loadCanteenData();
}

/* ---------- Distribution Centre View ---------- */

async function initCentreView(globalAlert) {
  const capInput = document.getElementById('centre-capacity-input');
  const capForm = document.getElementById('centre-capacity-form');

  async function loadCentreDetails() {
    const data = await apiFetch('/centres');
    const mine = data.items.find((c) => c.centre_id === currentUser.centre_id);
    if (mine) {
      document.getElementById('centre-heading').textContent = mine.centre_name;
      document.getElementById('centre-location-text').textContent = mine.location;
      capInput.value = mine.capacity;
    }
  }

  async function loadCentreDonations() {
    try {
      const data = await apiFetch('/donations');
      const pending = data.items.filter((d) => d.status === 'Pending');
      const handled = data.items.filter((d) => d.status !== 'Pending');

      const pendingBody = document.getElementById('centre-pending-body');
      pendingBody.innerHTML = pending.length
        ? pending
            .map(
              (d) => `<tr>
                <td>#${d.donation_id}</td>
                <td>${escapeHtml(d.food_name)}</td>
                <td>${d.weight} kg</td>
                <td>${d.estimated_meals}</td>
                <td>${escapeHtml(d.canteen_name)}</td>
                <td>${formatTime(d.donation_time)}</td>
                <td>
                  <div class="inline-actions">
                    <button type="button" class="btn btn-primary btn-sm" data-action="accept" data-id="${d.donation_id}">Accept</button>
                    <button type="button" class="btn btn-danger btn-sm" data-action="reject" data-id="${d.donation_id}">Reject</button>
                  </div>
                </td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="7" class="muted">No pending donation requests.</td></tr>';

      const historyBody = document.getElementById('centre-history-body');
      historyBody.innerHTML = handled.length
        ? handled
            .map(
              (d) => `<tr>
                <td>#${d.donation_id}</td>
                <td>${escapeHtml(d.food_name)}</td>
                <td>${d.estimated_meals}</td>
                <td>${escapeHtml(d.canteen_name)}</td>
                <td>${statusBadge(d.status)}</td>
                <td>${statusBadge(d.pickup_status)}</td>
                <td>${d.rejection_reason ? escapeHtml(d.rejection_reason) : formatTime(d.responded_at)}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="7" class="muted">No handled donations yet.</td></tr>';
    } catch (err) {
      showAlert(globalAlert, 'error', err.message, loadCentreDonations);
    }
  }

  document.getElementById('centre-pending-body').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    hideAlert(globalAlert);

    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;
    let reason = '';

    if (action === 'reject') {
      reason = window.prompt('Optional reason for rejecting this donation:', '') || '';
    }

    try {
      const res = await apiFetch(`/donations/${id}/respond`, {
        method: 'PUT',
        body: JSON.stringify({ response: action, reason }),
      });
      showAlert(globalAlert, 'success', res.message);
      await Promise.all([loadCentreDetails(), loadCentreDonations()]);
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  capForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(globalAlert);
    const capacity = Number(capInput.value);
    if (!Number.isInteger(capacity) || capacity < 0) {
      document.getElementById('err-centre-capacity').textContent = 'Capacity must be a whole number >= 0.';
      return;
    }
    document.getElementById('err-centre-capacity').textContent = '';

    try {
      await apiFetch(`/centres/${currentUser.centre_id}`, {
        method: 'PUT',
        body: JSON.stringify({ capacity }),
      });
      showAlert(globalAlert, 'success', 'Available capacity updated.');
      await loadCentreDetails();
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  document.getElementById('centre-refresh-btn').addEventListener('click', loadCentreDonations);

  await loadCentreDetails();
  await loadCentreDonations();

  // Poll every 30 seconds for new Pending requests (Phase 0 Decision D-05)
  centrePollTimer = setInterval(loadCentreDonations, 30000);
}

/* ---------- Collection Staff View ---------- */

async function initCollectionView(globalAlert) {
  const bodyEl = document.getElementById('collection-body');

  async function loadQueue() {
    try {
      const data = await apiFetch('/donations');
      bodyEl.innerHTML = data.items.length
        ? data.items
            .map((d) => {
              const nextStatus = PICKUP_NEXT[d.pickup_status];
              const actionHtml = nextStatus
                ? `<button type="button" class="btn btn-primary btn-sm" data-id="${d.donation_id}" data-next="${nextStatus}">Mark ${nextStatus}</button>`
                : '<span class="muted">Done</span>';

              return `<tr>
                <td>#${d.donation_id}</td>
                <td>${escapeHtml(d.food_name)}</td>
                <td>${d.weight} kg</td>
                <td>${d.estimated_meals}</td>
                <td>${escapeHtml(d.canteen_name)}</td>
                <td>${escapeHtml(d.centre_name)}</td>
                <td>${statusBadge(d.pickup_status)}</td>
                <td>${actionHtml}</td>
              </tr>`;
            })
            .join('')
        : '<tr><td colspan="8" class="muted">No accepted donations ready for pickup.</td></tr>';
    } catch (err) {
      showAlert(globalAlert, 'error', err.message, loadQueue);
    }
  }

  bodyEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-next]');
    if (!btn) return;
    hideAlert(globalAlert);

    const id = Number(btn.dataset.id);
    const pickup_status = btn.dataset.next;

    try {
      await apiFetch(`/donations/${id}/pickup`, {
        method: 'PUT',
        body: JSON.stringify({ pickup_status }),
      });
      showAlert(globalAlert, 'success', `Donation #${id} marked as ${pickup_status}.`);
      await loadQueue();
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  document.getElementById('collection-refresh-btn').addEventListener('click', loadQueue);
  await loadQueue();
}

/* ---------- Administrator View ---------- */

async function initAdminView(globalAlert) {
  const filterCentre = document.getElementById('filter-centre');
  const filterStatus = document.getElementById('filter-status');
  const filterPickup = document.getElementById('filter-pickup');

  async function loadAdminAll() {
    try {
      const params = new URLSearchParams();
      if (filterCentre.value) params.set('centre_id', filterCentre.value);
      if (filterStatus.value) params.set('status', filterStatus.value);
      if (filterPickup.value) params.set('pickup_status', filterPickup.value);

      const [donationsData, allDonationsData, surplusData, centresData, canteensData, usersData, settingsData] =
        await Promise.all([
          apiFetch(`/donations?${params.toString()}`),
          apiFetch('/donations?limit=200'),
          apiFetch('/surplus?limit=200'),
          apiFetch('/centres'),
          apiFetch('/canteens'),
          apiFetch('/admin/users?limit=200'),
          apiFetch('/admin/settings'),
        ]);

      // Metrics
      document.getElementById('metric-surplus').textContent = surplusData.total;
      const totalMeals = surplusData.items.reduce((acc, s) => acc + (s.estimated_meals || 0), 0);
      document.getElementById('metric-meals').textContent = totalMeals;
      document.getElementById('metric-accepted').textContent = allDonationsData.items.filter(
        (d) => d.status === 'Accepted'
      ).length;
      document.getElementById('metric-completed').textContent = allDonationsData.items.filter(
        (d) => d.pickup_status === 'Completed'
      ).length;

      // Centre filter dropdown (preserve selection)
      const selectedCentre = filterCentre.value;
      filterCentre.innerHTML =
        '<option value="">All Centres</option>' +
        centresData.items
          .map((c) => `<option value="${c.centre_id}">${escapeHtml(c.centre_name)}</option>`)
          .join('');
      filterCentre.value = selectedCentre;

      // Donations table
      const donBody = document.getElementById('admin-donations-body');
      donBody.innerHTML = donationsData.items.length
        ? donationsData.items
            .map(
              (d) => `<tr>
                <td>#${d.donation_id}</td>
                <td>${escapeHtml(d.food_name)} (${d.weight} kg)</td>
                <td>${d.estimated_meals}</td>
                <td>${escapeHtml(d.canteen_name)}</td>
                <td>${escapeHtml(d.centre_name)}</td>
                <td>${statusBadge(d.status)}</td>
                <td>${statusBadge(d.pickup_status)}</td>
                <td>${formatTime(d.donation_time)}</td>
              </tr>`
            )
            .join('')
        : '<tr><td colspan="8" class="muted">No matching donation records.</td></tr>';

      // Centres table
      document.getElementById('admin-centres-body').innerHTML = centresData.items
        .map(
          (c) => `<tr>
            <td>#${c.centre_id}</td>
            <td>${escapeHtml(c.centre_name)}</td>
            <td>${escapeHtml(c.location)}</td>
            <td><input type="number" min="0" value="${c.capacity}" data-cap-id="${c.centre_id}" style="width: 80px;"></td>
            <td><button type="button" class="btn btn-secondary btn-sm" data-save-centre="${c.centre_id}">Save</button></td>
          </tr>`
        )
        .join('');

      // Canteens table
      document.getElementById('admin-canteens-body').innerHTML = canteensData.items
        .map(
          (c) => `<tr>
            <td>#${c.canteen_id}</td>
            <td>${escapeHtml(c.canteen_name)}</td>
            <td>${escapeHtml(c.location)}</td>
          </tr>`
        )
        .join('');

      // Portion size setting
      document.getElementById('setting-portion-size').value = settingsData.portion_size_kg;

      // Users table
      document.getElementById('admin-users-body').innerHTML = usersData.items
        .map((u) => {
          const activeBadge = u.is_active
            ? '<span class="badge badge-active">Active</span>'
            : '<span class="badge badge-inactive">Inactive</span>';
          const actionBtn =
            u.is_active && u.user_id !== currentUser.user_id
              ? `<button type="button" class="btn btn-danger btn-sm" data-deactivate-user="${u.user_id}">Deactivate</button>`
              : u.is_active
              ? '<span class="muted">Current</span>'
              : `<button type="button" class="btn btn-secondary btn-sm" data-activate-user="${u.user_id}">Reactivate</button>`;
          return `<tr>
            <td>#${u.user_id}</td>
            <td>${escapeHtml(u.name)}</td>
            <td>${escapeHtml(u.email)}</td>
            <td>${escapeHtml(u.role)}</td>
            <td>${activeBadge}</td>
            <td>${actionBtn}</td>
          </tr>`;
        })
        .join('');
    } catch (err) {
      showAlert(globalAlert, 'error', err.message, loadAdminAll);
    }
  }

  [filterCentre, filterStatus, filterPickup].forEach((el) =>
    el.addEventListener('change', loadAdminAll)
  );
  document.getElementById('admin-refresh-btn').addEventListener('click', loadAdminAll);

  // Save centre capacity inline
  document.getElementById('admin-centres-body').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-save-centre]');
    if (!btn) return;
    hideAlert(globalAlert);
    const id = Number(btn.dataset.saveCentre);
    const input = document.querySelector(`input[data-cap-id="${id}"]`);
    const capacity = Number(input.value);
    try {
      await apiFetch(`/centres/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ capacity }),
      });
      showAlert(globalAlert, 'success', `Centre #${id} capacity updated.`);
      await loadAdminAll();
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  // Add centre
  document.getElementById('admin-add-centre-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(globalAlert);
    const centre_name = document.getElementById('new-centre-name').value.trim();
    const location = document.getElementById('new-centre-location').value.trim();
    const capacity = Number(document.getElementById('new-centre-capacity').value);
    const lat = document.getElementById('new-centre-lat').value;
    const lon = document.getElementById('new-centre-lon').value;

    const body = { centre_name, location, capacity };
    if (lat !== '') body.latitude = Number(lat);
    if (lon !== '') body.longitude = Number(lon);

    try {
      await apiFetch('/centres', { method: 'POST', body: JSON.stringify(body) });
      e.target.reset();
      showAlert(globalAlert, 'success', 'Distribution centre added.');
      await loadAdminAll();
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  // Add canteen
  document.getElementById('admin-add-canteen-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(globalAlert);
    const canteen_name = document.getElementById('new-canteen-name').value.trim();
    const location = document.getElementById('new-canteen-location').value.trim();

    try {
      await apiFetch('/canteens', {
        method: 'POST',
        body: JSON.stringify({ canteen_name, location }),
      });
      e.target.reset();
      showAlert(globalAlert, 'success', 'Canteen added.');
      await loadAdminAll();
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  // Save portion size setting
  document.getElementById('admin-settings-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert(globalAlert);
    const portion_size_kg = Number(document.getElementById('setting-portion-size').value);
    try {
      await apiFetch('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ portion_size_kg }),
      });
      showAlert(globalAlert, 'success', 'Default portion size updated.');
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  // Deactivate / reactivate user
  document.getElementById('admin-users-body').addEventListener('click', async (e) => {
    const deactBtn = e.target.closest('button[data-deactivate-user]');
    const reactBtn = e.target.closest('button[data-activate-user]');
    if (!deactBtn && !reactBtn) return;
    hideAlert(globalAlert);

    try {
      if (deactBtn) {
        const id = Number(deactBtn.dataset.deactivateUser);
        await apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
        showAlert(globalAlert, 'success', `User #${id} deactivated.`);
      } else if (reactBtn) {
        const id = Number(reactBtn.dataset.activateUser);
        await apiFetch(`/admin/users/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ is_active: 1 }),
        });
        showAlert(globalAlert, 'success', `User #${id} reactivated.`);
      }
      await loadAdminAll();
    } catch (err) {
      showAlert(globalAlert, 'error', err.message);
    }
  });

  await loadAdminAll();
}

/* -------------------- Bootstrap -------------------- */

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'index') initIndexPage();
  else if (page === 'login') initLoginPage();
  else if (page === 'dashboard') initDashboardPage();
});

