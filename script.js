/**
 * ============================================================
 * SmartCV – HR Candidate Screening Dashboard
 * script.js – Vanilla JavaScript (no framework)
 *
 * Struktur:
 *  1. State management
 *  2. Data loader (fetch JSON)
 *  3. Filter & search helpers
 *  4. KPI updater
 *  5. Chart renderers (Doughnut, Bar, Scatter)
 *  6. Table renderer
 *  7. Modal handler
 *  8. Quick CV Screening form (ATS estimator + add candidate)
 *  9. Event listeners
 * 10. Init
 * ============================================================
 */

/* ============================================================
   1. STATE
   ============================================================ */
const state = {
  all: [],       // semua data kandidat (dari JSON + yang ditambahkan)
  filtered: [],  // data setelah filter/search diterapkan
  nextId: 31,    // ID auto-increment untuk kandidat baru
};

/* ============================================================
   2. DATA LOADER
   Fetch data dari candidates_cv_data.json,
   lalu inisialisasi seluruh dashboard.
   ============================================================ */
async function loadData() {
  try {
    const res = await fetch('candidates_cv_data.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.all = data;
    state.filtered = [...data];
    populateRoleFilter();
    updateDashboard();
  } catch (err) {
    console.error('Gagal memuat data kandidat:', err);
    document.body.insertAdjacentHTML(
      'afterbegin',
      `<div style="background:#fee2e2;color:#991b1b;padding:1rem;text-align:center;font-size:.875rem;">
         Gagal memuat data. Pastikan file <strong>candidates_cv_data.json</strong> tersedia di folder yang sama.
       </div>`
    );
  }
}

/* ============================================================
   3. FILTER & SEARCH HELPERS
   ============================================================ */

/** Isi dropdown role dari data yang ada */
function populateRoleFilter() {
  const roles = [...new Set(state.all.map(c => c.applied_role))].sort();
  const sel = document.getElementById('filter-role');
  // Hapus opsi lama (selain "Semua")
  while (sel.options.length > 1) sel.remove(1);
  roles.forEach(role => {
    const opt = document.createElement('option');
    opt.value = role;
    opt.textContent = role;
    sel.appendChild(opt);
  });
}

/** Terapkan semua filter dan perbarui state.filtered */
function applyFilters() {
  const query  = document.getElementById('search-input').value.trim().toLowerCase();
  const role   = document.getElementById('filter-role').value;
  const status = document.getElementById('filter-status').value;

  state.filtered = state.all.filter(c => {
    // Filter posisi
    if (role && c.applied_role !== role) return false;
    // Filter status
    if (status && c.classification_status !== status) return false;
    // Filter pencarian: nama atau skill
    if (query) {
      const nameMatch  = c.name.toLowerCase().includes(query);
      const skillMatch = c.skills.some(s => s.toLowerCase().includes(query));
      if (!nameMatch && !skillMatch) return false;
    }
    return true;
  });

  updateDashboard();
  updateFilterInfo();
}

/** Tampilkan / sembunyikan info filter aktif */
function updateFilterInfo() {
  const q  = document.getElementById('search-input').value.trim();
  const r  = document.getElementById('filter-role').value;
  const s  = document.getElementById('filter-status').value;
  const el = document.getElementById('filter-info');
  const countEl = document.getElementById('filter-count');
  if (q || r || s) {
    el.classList.remove('hidden');
    countEl.textContent = state.filtered.length;
  } else {
    el.classList.add('hidden');
  }
}

/* ============================================================
   4. KPI UPDATER
   Hitung dan tampilkan 4 KPI dari state.filtered
   ============================================================ */
function updateKPIs() {
  const data = state.filtered;
  const total = data.length;
  const qualified = data.filter(c => c.classification_status === 'Qualified').length;
  const avgATS = total
    ? (data.reduce((sum, c) => sum + c.ats_score, 0) / total).toFixed(1)
    : '—';
  const avgExp = total
    ? (data.reduce((sum, c) => sum + c.experience_years, 0) / total).toFixed(1)
    : '—';

  document.getElementById('kpi-total').textContent     = total;
  document.getElementById('kpi-qualified').textContent = qualified;
  document.getElementById('kpi-avg-ats').textContent   = total ? avgATS : '—';
  document.getElementById('kpi-avg-exp').textContent   = total ? `${avgExp} Thn` : '—';
  // Update nav badge (selalu tampilkan total dari seluruh data)
  document.getElementById('nav-total-badge').textContent = `${state.all.length} Pelamar`;
}

/* ============================================================
   5. CHART RENDERERS
   Semua chart memanfaatkan Chart.js dan mengambil data
   dari state.filtered agar responsif terhadap filter.
   ============================================================ */
let chartDoughnut = null;
let chartBar      = null;
let chartScatter  = null;

// Palet warna utama
const COLORS = {
  qualified:    '#0D9488',
  potential:    '#F59E0B',
  notQualified: '#EF4444',
  primary:      '#1E40AF',
  primaryLight: '#3B82F6',
  grid:         '#E2E8F0',
};

/** Hitung frekuensi tiap status dari array data */
function countByStatus(data) {
  return {
    qualified:    data.filter(c => c.classification_status === 'Qualified').length,
    potential:    data.filter(c => c.classification_status === 'Potential').length,
    notQualified: data.filter(c => c.classification_status === 'Not Qualified').length,
  };
}

/** Hitung jumlah pelamar per posisi */
function countByRole(data) {
  const map = {};
  data.forEach(c => {
    map[c.applied_role] = (map[c.applied_role] || 0) + 1;
  });
  // Urutkan dari terbanyak ke tersedikit
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .reduce((acc, [k, v]) => ({ labels: [...acc.labels, k], values: [...acc.values, v] }),
      { labels: [], values: [] });
}

/** Render / update Doughnut Chart (Distribusi Status) */
function renderDoughnutChart(data) {
  const counts = countByStatus(data);
  const ctx = document.getElementById('chart-doughnut').getContext('2d');

  if (chartDoughnut) {
    chartDoughnut.data.datasets[0].data = [counts.qualified, counts.potential, counts.notQualified];
    chartDoughnut.update();
    return;
  }

  chartDoughnut = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Qualified', 'Potential', 'Not Qualified'],
      datasets: [{
        data: [counts.qualified, counts.potential, counts.notQualified],
        backgroundColor: [COLORS.qualified, COLORS.potential, COLORS.notQualified],
        borderColor: '#ffffff',
        borderWidth: 3,
        hoverOffset: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      cutout: '62%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            font: { size: 11, family: 'Inter' },
            padding: 14,
            usePointStyle: true,
            pointStyleWidth: 10,
          }
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.parsed} kandidat`
          }
        }
      }
    }
  });
}

/** Render / update Bar Chart (Pelamar per Posisi) */
function renderBarChart(data) {
  const { labels, values } = countByRole(data);
  const ctx = document.getElementById('chart-bar').getContext('2d');

  if (chartBar) {
    chartBar.data.labels = labels;
    chartBar.data.datasets[0].data = values;
    chartBar.update();
    return;
  }

  chartBar = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Jumlah Pelamar',
        data: values,
        backgroundColor: COLORS.primaryLight,
        borderRadius: 6,
        borderSkipped: false,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.parsed.y} pelamar`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { size: 10, family: 'Inter' }, maxRotation: 30 }
        },
        y: {
          beginAtZero: true,
          grid: { color: COLORS.grid },
          ticks: {
            stepSize: 1,
            font: { size: 10, family: 'Inter' }
          }
        }
      }
    }
  });
}

/** Render / update Scatter Plot (Pengalaman vs Skor ATS) */
function renderScatterChart(data) {
  // Warna titik berdasarkan klasifikasi
  const colorMap = {
    'Qualified':     COLORS.qualified,
    'Potential':     COLORS.potential,
    'Not Qualified': COLORS.notQualified,
  };

  const points = data.map(c => ({
    x: c.experience_years,
    y: c.ats_score,
    name: c.name,
    status: c.classification_status,
  }));

  const ctx = document.getElementById('chart-scatter').getContext('2d');

  if (chartScatter) {
    chartScatter.data.datasets[0].data = points;
    chartScatter.data.datasets[0].backgroundColor = points.map(p => colorMap[p.status] + 'CC');
    chartScatter.update();
    return;
  }

  chartScatter = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [{
        label: 'Kandidat',
        data: points,
        backgroundColor: points.map(p => colorMap[p.status] + 'CC'),
        borderColor: points.map(p => colorMap[p.status]),
        borderWidth: 1.5,
        pointRadius: 6,
        pointHoverRadius: 8,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => {
              const { x, y, name, status } = ctx.raw;
              return [`${name}`, `Exp: ${x} thn  |  ATS: ${y}  |  ${status}`];
            }
          }
        }
      },
      scales: {
        x: {
          title: { display: true, text: 'Pengalaman (Tahun)', font: { size: 10, family: 'Inter' } },
          grid: { color: COLORS.grid },
          ticks: { stepSize: 1, font: { size: 10 } }
        },
        y: {
          title: { display: true, text: 'Skor ATS', font: { size: 10, family: 'Inter' } },
          min: 0, max: 100,
          grid: { color: COLORS.grid },
          ticks: { font: { size: 10 } }
        }
      }
    }
  });
}

/* ============================================================
   6. TABLE RENDERER
   Render baris tabel dari state.filtered
   ============================================================ */
function renderTable() {
  const tbody = document.getElementById('candidate-table-body');
  const emptyEl = document.getElementById('table-empty');
  const countEl = document.getElementById('table-count');
  const data = state.filtered;

  tbody.innerHTML = '';

  if (data.length === 0) {
    emptyEl.classList.remove('hidden');
    countEl.textContent = '0 kandidat';
    return;
  }

  emptyEl.classList.add('hidden');
  countEl.textContent = `${data.length} kandidat`;

  data.forEach(c => {
    const badgeClass = getBadgeClass(c.classification_status);
    const barClass   = getBarClass(c.classification_status);
    const skillsHtml = c.skills.slice(0, 3)
      .map(s => `<span class="skill-tag">${s}</span>`)
      .join(' ');
    const extraSkill = c.skills.length > 3
      ? `<span class="skill-tag text-slate-400">+${c.skills.length - 3}</span>`
      : '';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td class="px-4 py-3 font-medium text-slate-800">${escHtml(c.name)}</td>
      <td class="px-4 py-3 text-slate-600 hidden sm:table-cell">${escHtml(c.applied_role)}</td>
      <td class="px-4 py-3 text-slate-600 hidden md:table-cell">${c.experience_years} thn</td>
      <td class="px-4 py-3 hidden lg:table-cell">
        <div class="flex flex-wrap gap-1">${skillsHtml}${extraSkill}</div>
      </td>
      <td class="px-4 py-3 text-center">
        <div class="ats-bar-wrap justify-center">
          <div class="ats-bar-bg"><div class="ats-bar-fill ${barClass}" style="width:${c.ats_score}%"></div></div>
          <span class="text-xs font-semibold text-slate-700 w-7 text-right">${c.ats_score}</span>
        </div>
      </td>
      <td class="px-4 py-3 text-center">
        <span class="badge ${badgeClass}">${escHtml(c.classification_status)}</span>
      </td>
      <td class="px-4 py-3 text-center">
        <button class="btn-detail" data-id="${c.id}">Detail CV</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Pasang event listener pada setiap tombol Detail CV
  tbody.querySelectorAll('.btn-detail').forEach(btn => {
    btn.addEventListener('click', () => openModal(parseInt(btn.dataset.id, 10)));
  });
}

/* ============================================================
   7. MODAL HANDLER
   Buka modal detail CV berdasarkan ID kandidat
   ============================================================ */
function openModal(id) {
  const c = state.all.find(x => x.id === id);
  if (!c) return;

  document.getElementById('modal-candidate-name').textContent  = c.name;
  document.getElementById('modal-candidate-role').textContent  = c.applied_role;
  document.getElementById('modal-ats-score').textContent       = c.ats_score;
  document.getElementById('modal-education').textContent       = c.education;
  document.getElementById('modal-experience').textContent      = `${c.experience_years} Tahun`;
  document.getElementById('modal-salary').textContent          = formatRupiah(c.expected_salary_idr);
  document.getElementById('modal-summary').textContent         = c.cv_summary;

  // Status badge
  const badge = document.getElementById('modal-status-badge');
  badge.textContent  = c.classification_status;
  badge.className    = `badge ${getBadgeClass(c.classification_status)}`;

  // Skills
  const skillsEl = document.getElementById('modal-skills');
  skillsEl.innerHTML = c.skills
    .map(s => `<span class="skill-tag">${escHtml(s)}</span>`)
    .join('');

  // Tampilkan overlay
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden'; // lock scroll
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

/* ============================================================
   8. QUICK CV SCREENING – ATS ESTIMATOR + ADD CANDIDATE
   
   Algoritma estimasi skor ATS (sederhana & transparan):
   - Base score: 40
   - Pengalaman: min(experience_years * 4, 24)  → maks +24
   - Jumlah skill: min(skills.length * 2.5, 20)  → maks +20
   - Panjang ringkasan CV: min(length / 20, 8)   → maks +8
   - Kelengkapan data (edu, salary terisi): +8
   - Total maks ≈ 100
   ============================================================ */
function estimateAtsScore(expYears, skills, summary) {
  const exp      = Math.min(expYears * 4, 24);
  const skillPts = Math.min(skills.length * 2.5, 20);
  const summPts  = Math.min(summary.length / 20, 8);
  const complete = 8; // asumsi field lain terisi
  const raw = 40 + exp + skillPts + summPts + complete;
  return Math.min(Math.round(raw), 100);
}

/** Klasifikasi berdasarkan skor */
function classify(score) {
  if (score >= 80) return 'Qualified';
  if (score >= 65) return 'Potential';
  return 'Not Qualified';
}

/** Tangani klik tombol "Hitung Skor" */
function handleCalculateScore() {
  const exp     = parseInt(document.getElementById('f-exp').value, 10) || 0;
  const rawSkill = document.getElementById('f-skills').value.trim();
  const summary  = document.getElementById('f-summary').value.trim();
  const skills   = rawSkill ? rawSkill.split(',').map(s => s.trim()).filter(Boolean) : [];

  const score  = estimateAtsScore(exp, skills, summary);
  const status = classify(score);

  const scoreEl  = document.getElementById('preview-score');
  const statusEl = document.getElementById('preview-status');

  scoreEl.textContent = score;
  scoreEl.className   = `text-2xl font-bold mt-0.5 score-${status.toLowerCase().replace(/ /g, '-')}`;

  statusEl.textContent = status;
  const colorMap = { Qualified: 'text-teal', Potential: 'text-yellow-600', 'Not Qualified': 'text-red-500' };
  statusEl.className = `text-sm font-semibold mt-0.5 ${colorMap[status]}`;
}

/** Tangani submit form tambah kandidat baru */
function handleFormSubmit(e) {
  e.preventDefault();

  const name    = document.getElementById('f-name').value.trim();
  const role    = document.getElementById('f-role').value.trim();
  const exp     = parseInt(document.getElementById('f-exp').value, 10);
  const edu     = document.getElementById('f-edu').value.trim();
  const rawSkill = document.getElementById('f-skills').value.trim();
  const salary  = parseInt(document.getElementById('f-salary').value, 10);
  const summary = document.getElementById('f-summary').value.trim();
  const errEl   = document.getElementById('form-error');

  // Validasi sederhana
  if (!name || !role || isNaN(exp) || !edu || !rawSkill || isNaN(salary) || !summary) {
    errEl.textContent = 'Harap lengkapi semua field yang bertanda *.';
    errEl.classList.remove('hidden');
    return;
  }
  errEl.classList.add('hidden');

  const skills = rawSkill.split(',').map(s => s.trim()).filter(Boolean);
  const score  = estimateAtsScore(exp, skills, summary);
  const status = classify(score);

  const newCandidate = {
    id: state.nextId++,
    name,
    applied_role: role,
    experience_years: exp,
    education: edu,
    skills,
    ats_score: score,
    classification_status: status,
    expected_salary_idr: salary,
    cv_summary: summary,
  };

  // Tambahkan ke state utama
  state.all.push(newCandidate);
  // Update dropdown role jika posisi baru
  populateRoleFilter();
  // Terapkan filter ulang (inklusif dengan data baru)
  applyFilters();
  // Reset form
  e.target.reset();
  document.getElementById('preview-score').textContent  = '—';
  document.getElementById('preview-status').textContent = '—';
  document.getElementById('preview-score').className    = 'text-2xl font-bold mt-0.5';

  // Feedback singkat — scroll ke tabel
  document.querySelector('[aria-label="Daftar Kandidat"]')
    .scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ============================================================
   9. TOP 3 RECOMMENDED CANDIDATES RENDERER
   Ambil 3 kandidat dengan skor ATS tertinggi dari state.filtered,
   lalu render sebagai kartu interaktif di panel rekomendasi.
   ============================================================ */
function renderTopCandidates() {
  const grid     = document.getElementById('top-candidates-grid');
  const emptyEl  = document.getElementById('top-candidates-empty');

  // Urutkan descending berdasarkan ats_score, ambil 3 teratas
  const top3 = [...state.filtered]
    .sort((a, b) => b.ats_score - a.ats_score)
    .slice(0, 3);

  grid.innerHTML = '';

  if (top3.length === 0) {
    grid.classList.add('hidden');
    emptyEl.classList.remove('hidden');
    return;
  }

  grid.classList.remove('hidden');
  emptyEl.classList.add('hidden');

  // Label rank (medali)
  const rankLabels = ['🥇', '🥈', '🥉'];
  const rankClass  = ['rank-1', 'rank-2', 'rank-3'];

  top3.forEach((c, idx) => {
    const badgeClass  = getBadgeClass(c.classification_status);
    const scoreClass  = c.classification_status === 'Qualified'     ? 'qualified'
                      : c.classification_status === 'Potential'     ? 'potential'
                      : 'not-qualified';

    // Tampilkan maks 5 skill; lebih dari itu tampilkan "+N lagi"
    const visibleSkills = c.skills.slice(0, 5);
    const extraCount    = c.skills.length - visibleSkills.length;
    const skillsHtml = visibleSkills
      .map(s => `<span class="skill-tag">${escHtml(s)}</span>`)
      .join('') +
      (extraCount > 0 ? `<span class="skill-tag" style="color:#94a3b8">+${extraCount}</span>` : '');

    const card = document.createElement('div');
    card.className = `top-candidate-card${idx === 0 ? ' rank-first' : ''}`;
    // Klik kartu membuka modal detail CV yang sama
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `Lihat detail CV ${c.name}`);
    card.dataset.id = c.id;

    card.innerHTML = `
      <!-- Row: rank medal + skor ATS -->
      <div class="flex items-center justify-between">
        <div class="top-card-rank ${rankClass[idx]}" aria-label="Peringkat ${idx + 1}">
          ${rankLabels[idx]}
        </div>
        <div class="text-right">
          <p class="text-xs text-slate-400 font-medium leading-none mb-0.5">Skor ATS</p>
          <span class="top-card-score ${scoreClass}">${c.ats_score}</span>
        </div>
      </div>

      <!-- Nama & posisi -->
      <div>
        <p class="font-semibold text-slate-800 text-sm leading-tight">${escHtml(c.name)}</p>
        <span class="inline-block mt-1 text-xs font-medium bg-blue-50 text-primary px-2 py-0.5 rounded-full">
          ${escHtml(c.applied_role)}
        </span>
      </div>

      <!-- Status badge + pengalaman -->
      <div class="flex items-center gap-2 flex-wrap">
        <span class="badge ${badgeClass}">${escHtml(c.classification_status)}</span>
        <span class="text-xs text-slate-400">${c.experience_years} thn exp</span>
      </div>

      <!-- Skills -->
      <div class="flex flex-wrap gap-1">
        ${skillsHtml}
      </div>
    `;

    // Keyboard accessibility: Enter / Space membuka modal
    card.addEventListener('click', () => openModal(c.id));
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(c.id); }
    });

    grid.appendChild(card);
  });
}

/* ============================================================
   10. CENTRAL UPDATE FUNCTION
   Dipanggil setiap kali filter/data berubah.
   ============================================================ */
function updateDashboard() {
  updateKPIs();
  renderDoughnutChart(state.filtered);
  renderBarChart(state.filtered);
  renderScatterChart(state.filtered);
  renderTopCandidates();
  renderTable();
}

/* ============================================================
   10. UTILITY FUNCTIONS
   ============================================================ */

/** Escape HTML untuk mencegah XSS */
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Format angka ke Rupiah */
function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** Kembalikan class badge CSS sesuai status */
function getBadgeClass(status) {
  const map = {
    'Qualified':     'badge-qualified',
    'Potential':     'badge-potential',
    'Not Qualified': 'badge-not-qualified',
  };
  return map[status] || '';
}

/** Kembalikan class ATS bar CSS sesuai status */
function getBarClass(status) {
  const map = {
    'Qualified':     'qualified',
    'Potential':     'potential',
    'Not Qualified': 'not-qualified',
  };
  return map[status] || '';
}

/* ============================================================
   11. EVENT LISTENERS
   ============================================================ */
function attachEvents() {
  // Filter & search — real-time
  document.getElementById('search-input').addEventListener('input', applyFilters);
  document.getElementById('filter-role').addEventListener('change', applyFilters);
  document.getElementById('filter-status').addEventListener('change', applyFilters);

  // Reset filter
  document.getElementById('btn-reset-filter').addEventListener('click', () => {
    document.getElementById('search-input').value = '';
    document.getElementById('filter-role').value  = '';
    document.getElementById('filter-status').value = '';
    applyFilters();
  });

  // Quick Screening: hitung skor
  document.getElementById('btn-calculate').addEventListener('click', handleCalculateScore);

  // Quick Screening: tambah kandidat
  document.getElementById('form-screening').addEventListener('submit', handleFormSubmit);

  // Modal close — tombol ×
  document.getElementById('modal-close').addEventListener('click', closeModal);

  // Modal close — klik overlay luar
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === document.getElementById('modal-overlay')) closeModal();
  });

  // Modal close — tekan Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });
}

/* ============================================================
   12. INIT — titik masuk utama
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  attachEvents();
  loadData();
});
