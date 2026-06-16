/* =====================================================
   AttendEase – Student Attendance System
   Pure HTML/CSS/JS + Supabase
   ===================================================== */

const { createClient } = supabase;

// ── State ──────────────────────────────────────────
let sb = null;          // Supabase client
let students = [];      // cached student list
let reportData = [];    // last report result

// ── Supabase helpers ───────────────────────────────
function getSavedConfig() {
  return {
    url: localStorage.getItem('sb_url') || '',
    key: localStorage.getItem('sb_key') || ''
  };
}

async function initSupabase(url, key) {
  try {
    sb = createClient(url, key);
    // verify connection
    const { error } = await sb.from('students').select('id').limit(1);
    if (error && error.code !== 'PGRST116') throw error;
    document.getElementById('db-status').className = 'status-dot online';
    document.getElementById('db-status').textContent = '⬤ Connected';
    document.getElementById('setup-banner').style.display = 'none';
    await loadAll();
    return true;
  } catch (e) {
    sb = null;
    toast('Connection failed: ' + (e.message || 'Unknown error'), 'error');
    return false;
  }
}

async function ensureSchema() {
  if (!sb) return;
  // The SQL is run via the Supabase dashboard – we just check if tables exist
  const { error } = await sb.from('students').select('id').limit(1);
  if (error && error.code === '42P01') {
    toast('Tables missing. Please run the SQL setup from the guide.', 'error');
  }
}

// ── Bootstrap ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setDefaultDates();
  bindNav();
  bindSidebar();
  bindStudentForm();
  bindAttendance();
  bindReports();
  bindConfig();

  const { url, key } = getSavedConfig();
  if (url && key) initSupabase(url, key);
  else showConfigModal();
});

// ── Date helpers ───────────────────────────────────
function today() {
  return new Date().toISOString().split('T')[0];
}

function setDefaultDates() {
  const t = today();
  const el = id => document.getElementById(id);
  el('attend-date').value = t;
  el('rep-from').value = t;
  el('rep-to').value = t;
  el('today-date').textContent = new Date().toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });
}

// ── Navigation ─────────────────────────────────────
function bindNav() {
  document.querySelectorAll('.nav-item').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      navigate(a.dataset.page);
      closeSidebar();
    });
  });
}

function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.getElementById('page-' + page).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(a => {
    a.classList.toggle('active', a.dataset.page === page);
  });
  if (page === 'dashboard') refreshDashboard();
  if (page === 'students') renderStudents();
  if (page === 'reports') populateStudentSelect();
}

window.navigate = navigate; // expose for inline use

// ── Sidebar (mobile) ──────────────────────────────
function bindSidebar() {
  document.getElementById('hamburger').addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('overlay').classList.add('show');
  });
  document.getElementById('overlay').addEventListener('click', closeSidebar);
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}

// ── Config modal ───────────────────────────────────
function showConfigModal() {
  const { url, key } = getSavedConfig();
  document.getElementById('cfg-url').value = url;
  document.getElementById('cfg-key').value = key;
  document.getElementById('config-modal').style.display = 'flex';
}

function bindConfig() {
  document.getElementById('open-config').addEventListener('click', e => {
    e.preventDefault();
    showConfigModal();
  });
  document.getElementById('close-config').addEventListener('click', () => {
    document.getElementById('config-modal').style.display = 'none';
  });
  document.getElementById('save-config').addEventListener('click', async () => {
    const url = document.getElementById('cfg-url').value.trim();
    const key = document.getElementById('cfg-key').value.trim();
    if (!url || !key) { toast('Please fill in both fields', 'error'); return; }
    document.getElementById('save-config').textContent = 'Connecting…';
    const ok = await initSupabase(url, key);
    if (ok) {
      localStorage.setItem('sb_url', url);
      localStorage.setItem('sb_key', key);
      document.getElementById('config-modal').style.display = 'none';
      toast('Connected to Supabase!', 'success');
      await ensureSchema();
    }
    document.getElementById('save-config').textContent = 'Connect & Initialize';
  });
}

// ── Load all data ──────────────────────────────────
async function loadAll() {
  await fetchStudents();
  await refreshDashboard();
}

// ── Students CRUD ──────────────────────────────────
async function fetchStudents() {
  if (!sb) return;
  const { data, error } = await sb.from('students').select('*').order('name');
  if (error) { toast('Error loading students: ' + error.message, 'error'); return; }
  students = data || [];
  renderStudents();
  populateStudentSelect();
  document.getElementById('student-count').textContent = students.length + ' student' + (students.length !== 1 ? 's' : '');
}

function renderStudents(filter = '') {
  const tbody = document.getElementById('students-tbody');
  let list = filter
    ? students.filter(s =>
        s.name.toLowerCase().includes(filter.toLowerCase()) ||
        s.student_id.toLowerCase().includes(filter.toLowerCase())
      )
    : students;
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty">No students found</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(s => `
    <tr>
      <td><strong>${esc(s.name)}</strong></td>
      <td>${esc(s.student_id)}</td>
      <td>${esc(s.class_section || '—')}</td>
      <td>${esc(s.email || '—')}</td>
      <td>
        <button class="action-btn edit" onclick="editStudent('${s.id}')">Edit</button>
        <button class="action-btn del" onclick="deleteStudent('${s.id}')">Delete</button>
      </td>
    </tr>
  `).join('');
  document.getElementById('student-count').textContent = list.length + ' student' + (list.length !== 1 ? 's' : '');
}

function bindStudentForm() {
  document.getElementById('add-student-btn').addEventListener('click', () => {
    clearStudentForm();
    document.getElementById('form-title').textContent = 'Add New Student';
    document.getElementById('student-form-card').style.display = 'block';
    document.getElementById('s-name').focus();
  });

  document.getElementById('cancel-student').addEventListener('click', () => {
    document.getElementById('student-form-card').style.display = 'none';
    clearStudentForm();
  });

  document.getElementById('save-student').addEventListener('click', saveStudent);

  document.getElementById('student-search').addEventListener('input', e => {
    renderStudents(e.target.value);
  });
}

function clearStudentForm() {
  ['s-name','s-id','s-class','s-email','s-edit-id'].forEach(id => {
    document.getElementById(id).value = '';
  });
}

async function saveStudent() {
  if (!sb) { toast('Not connected to Supabase', 'error'); return; }
  const name = document.getElementById('s-name').value.trim();
  const studentId = document.getElementById('s-id').value.trim();
  const classSection = document.getElementById('s-class').value.trim();
  const email = document.getElementById('s-email').value.trim();
  const editId = document.getElementById('s-edit-id').value;

  if (!name || !studentId) { toast('Name and Student ID are required', 'error'); return; }

  const btn = document.getElementById('save-student');
  btn.textContent = 'Saving…'; btn.disabled = true;

  try {
    if (editId) {
      const { error } = await sb.from('students')
        .update({ name, student_id: studentId, class_section: classSection, email })
        .eq('id', editId);
      if (error) throw error;
      toast('Student updated!', 'success');
    } else {
      const { error } = await sb.from('students')
        .insert({ name, student_id: studentId, class_section: classSection, email });
      if (error) throw error;
      toast('Student added!', 'success');
    }
    document.getElementById('student-form-card').style.display = 'none';
    clearStudentForm();
    await fetchStudents();
  } catch (e) {
    toast('Error: ' + e.message, 'error');
  } finally {
    btn.textContent = 'Save Student'; btn.disabled = false;
  }
}

window.editStudent = function(id) {
  const s = students.find(x => x.id === id);
  if (!s) return;
  document.getElementById('s-name').value = s.name;
  document.getElementById('s-id').value = s.student_id;
  document.getElementById('s-class').value = s.class_section || '';
  document.getElementById('s-email').value = s.email || '';
  document.getElementById('s-edit-id').value = s.id;
  document.getElementById('form-title').textContent = 'Edit Student';
  document.getElementById('student-form-card').style.display = 'block';
  document.getElementById('s-name').focus();
  navigate('students');
};

window.deleteStudent = async function(id) {
  if (!sb) return;
  if (!confirm('Delete this student? Their attendance records will also be removed.')) return;
  const { error } = await sb.from('students').delete().eq('id', id);
  if (error) { toast('Error: ' + error.message, 'error'); return; }
  toast('Student deleted', 'success');
  await fetchStudents();
};

// ── Attendance ─────────────────────────────────────
let attendanceState = {}; // { studentId: 'present' | 'absent' }

function bindAttendance() {
  document.getElementById('load-students-btn').addEventListener('click', loadAttendanceList);
  document.getElementById('mark-all-present').addEventListener('click', () => setAllStatus('present'));
  document.getElementById('mark-all-absent').addEventListener('click', () => setAllStatus('absent'));
  document.getElementById('submit-attendance').addEventListener('click', submitAttendance);
}

async function loadAttendanceList() {
  if (!sb) { toast('Not connected to Supabase', 'error'); return; }
  const date = document.getElementById('attend-date').value;
  const cls = document.getElementById('attend-class').value.trim();

  if (!date) { toast('Please select a date', 'error'); return; }

  let filtered = students;
  if (cls) filtered = students.filter(s => (s.class_section || '').toLowerCase().includes(cls.toLowerCase()));

  if (!filtered.length) { toast('No students found for this filter', 'error'); return; }

  // Load existing records for this date
  const { data: existing } = await sb.from('attendance')
    .select('student_id, status')
    .eq('date', date);
  const existingMap = {};
  (existing || []).forEach(r => { existingMap[r.student_id] = r.status; });

  attendanceState = {};
  filtered.forEach(s => {
    attendanceState[s.id] = existingMap[s.id] || 'present';
  });

  renderAttendanceList(filtered);
  document.getElementById('attendance-list-card').style.display = 'block';
}

function renderAttendanceList(list) {
  const tbody = document.getElementById('attend-tbody');
  tbody.innerHTML = list.map(s => `
    <tr id="arow-${s.id}">
      <td><strong>${esc(s.name)}</strong></td>
      <td>${esc(s.student_id)}</td>
      <td>${esc(s.class_section || '—')}</td>
      <td>
        <div class="status-toggle">
          <button class="toggle-btn present ${attendanceState[s.id] === 'present' ? 'active' : ''}"
            onclick="setStatus('${s.id}','present')">Present</button>
          <button class="toggle-btn absent ${attendanceState[s.id] === 'absent' ? 'active' : ''}"
            onclick="setStatus('${s.id}','absent')">Absent</button>
        </div>
      </td>
    </tr>
  `).join('');
}

window.setStatus = function(studentId, status) {
  attendanceState[studentId] = status;
  const row = document.getElementById('arow-' + studentId);
  if (!row) return;
  row.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.classList.remove('active');
    if (btn.classList.contains(status)) btn.classList.add('active');
  });
};

function setAllStatus(status) {
  Object.keys(attendanceState).forEach(id => setStatus(id, status));
}

async function submitAttendance() {
  if (!sb) { toast('Not connected to Supabase', 'error'); return; }
  const date = document.getElementById('attend-date').value;
  if (!date) { toast('No date selected', 'error'); return; }

  const entries = Object.entries(attendanceState).map(([studentId, status]) => ({
    student_id: studentId,
    date,
    status
  }));

  if (!entries.length) { toast('No students to submit', 'error'); return; }

  const btn = document.getElementById('submit-attendance');
  btn.textContent = 'Saving…'; btn.disabled = true;

  try {
    // Upsert: update existing or insert new
    const { error } = await sb.from('attendance')
      .upsert(entries, { onConflict: 'student_id,date' });
    if (error) throw error;
    toast(`Attendance saved for ${entries.length} student${entries.length !== 1 ? 's' : ''}!`, 'success');
    await refreshDashboard();
  } catch (e) {
    toast('Error: ' + e.message, 'error');
  } finally {
    btn.textContent = 'Submit Attendance'; btn.disabled = false;
  }
}

// ── Dashboard ──────────────────────────────────────
async function refreshDashboard() {
  if (!sb) return;
  const t = today();

  // today's records
  const { data: todayRec } = await sb.from('attendance').select('status').eq('date', t);
  const present = (todayRec || []).filter(r => r.status === 'present').length;
  const absent = (todayRec || []).filter(r => r.status === 'absent').length;
  const total = students.length;
  const rate = total > 0 ? Math.round((present / total) * 100) : 0;

  document.getElementById('stat-students').textContent = total;
  document.getElementById('stat-present').textContent = present;
  document.getElementById('stat-absent').textContent = absent;
  document.getElementById('stat-rate').textContent = rate + '%';

  // recent 10 records
  const { data: recent } = await sb.from('attendance')
    .select('status, date, students(name, student_id)')
    .order('created_at', { ascending: false })
    .limit(10);

  const tbody = document.getElementById('recent-tbody');
  if (!recent || !recent.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="empty">No attendance records yet</td></tr>';
    return;
  }
  tbody.innerHTML = recent.map(r => {
    const s = r.students || {};
    return `<tr>
      <td><strong>${esc(s.name || '—')}</strong> <span style="color:var(--gray-400);font-size:.8rem">${esc(s.student_id || '')}</span></td>
      <td>${r.date}</td>
      <td><span class="badge ${r.status}">${cap(r.status)}</span></td>
    </tr>`;
  }).join('');
}

// ── Reports ────────────────────────────────────────
function populateStudentSelect() {
  const sel = document.getElementById('rep-student');
  const current = sel.value;
  sel.innerHTML = '<option value="">All Students</option>' +
    students.map(s => `<option value="${s.id}" ${s.id === current ? 'selected' : ''}>${esc(s.name)} (${esc(s.student_id)})</option>`).join('');
}

function bindReports() {
  document.getElementById('run-report-btn').addEventListener('click', runReport);
  document.getElementById('export-csv').addEventListener('click', exportCSV);
}

async function runReport() {
  if (!sb) { toast('Not connected to Supabase', 'error'); return; }
  const from = document.getElementById('rep-from').value;
  const to = document.getElementById('rep-to').value;
  const studentFilter = document.getElementById('rep-student').value;

  if (!from || !to) { toast('Please select date range', 'error'); return; }

  const btn = document.getElementById('run-report-btn');
  btn.textContent = 'Loading…'; btn.disabled = true;

  try {
    let query = sb.from('attendance')
      .select('status, date, students(name, student_id, class_section)')
      .gte('date', from)
      .lte('date', to)
      .order('date', { ascending: false });

    if (studentFilter) query = query.eq('student_id', studentFilter);

    const { data, error } = await query;
    if (error) throw error;

    reportData = data || [];
    renderReport();
    document.getElementById('report-result-card').style.display = 'block';
  } catch (e) {
    toast('Error: ' + e.message, 'error');
  } finally {
    btn.textContent = 'Generate Report'; btn.disabled = false;
  }
}

function renderReport() {
  const total = reportData.length;
  const present = reportData.filter(r => r.status === 'present').length;
  const absent = total - present;
  const pct = total > 0 ? Math.round((present / total) * 100) : 0;

  document.getElementById('rep-total').textContent = total;
  document.getElementById('rep-present').textContent = present;
  document.getElementById('rep-absent').textContent = absent;
  document.getElementById('rep-pct').textContent = pct + '%';

  const tbody = document.getElementById('report-tbody');
  if (!reportData.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty">No records found for this filter</td></tr>';
    return;
  }
  tbody.innerHTML = reportData.map(r => {
    const s = r.students || {};
    return `<tr>
      <td><strong>${esc(s.name || '—')}</strong></td>
      <td>${esc(s.student_id || '—')}</td>
      <td>${r.date}</td>
      <td><span class="badge ${r.status}">${cap(r.status)}</span></td>
    </tr>`;
  }).join('');
}

function exportCSV() {
  if (!reportData.length) { toast('No data to export', 'error'); return; }
  const rows = [
    ['Student Name', 'Student ID', 'Class', 'Date', 'Status'],
    ...reportData.map(r => {
      const s = r.students || {};
      return [s.name || '', s.student_id || '', s.class_section || '', r.date, r.status];
    })
  ];
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `attendance-report-${today()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast('CSV exported!', 'success');
}

// ── Utilities ──────────────────────────────────────
function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

function cap(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

let toastTimer;
function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show' + (type ? ' ' + type : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = 'toast'; }, 3000);
}
