// app.js — BabyCalc

// ─── State ────────────────────────────────────────────────────────────────────
let sessions = [];
let templates = [];
let settings = {
    baseRate: 12.14,          // Taux horaire brut 1-3 enfants
    multiChildRate: 13.35,    // Taux horaire brut 4+ enfants
    nightStartHour: 22,       // Début heures de nuit
    nightEndHour: 7,          // Fin heures de nuit
    sundaySurcharge: 50,      // % majoration dimanche
    holidaySurcharge: 100,    // % majoration jours fériés
    kmRate: 0.45,
    brutToNetRatio: 0.792    // Ratio conversion brut -> net
};
// ─── Persistence ──────────────────────────────────────────────────────────────
const STORAGE_KEY = 'babycalc_data';

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessions, templates, settings }));
}

function loadData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (parsed.sessions) sessions = parsed.sessions;
        if (parsed.templates) templates = parsed.templates;
        if (parsed.settings) settings = { ...settings, ...parsed.settings };
    } catch (e) {
        console.error('Erreur chargement données :', e);
    }
}

// ─── DOM References ───────────────────────────────────────────────────────────
const views = {
    sessions: document.getElementById('view-sessions'),
    templates: document.getElementById('view-templates'),
    settings: document.getElementById('view-settings'),
    calendar: document.getElementById('calendar-section'),
    payslip: document.getElementById('view-payslip')
};

// Modals
const modal = document.getElementById('modal-session');
const templateModal = document.getElementById('modal-template');
const dayDetailsModal = document.getElementById('modal-day-details');

// Forms
const sessionForm = document.getElementById('session-form');
const settingsForm = document.getElementById('settings-form');
const templateForm = document.getElementById('template-form');

// Lists
const sessionList = document.getElementById('session-list');
const templateList = document.getElementById('template-list');
const dayDetailsList = document.getElementById('day-details-list');

// Multi-select
const btnToggleSelect = document.getElementById('btn-toggle-select');
const bulkActionBar = document.getElementById('bulk-action-bar');
const selectedCountEl = document.getElementById('selected-count');
const btnDeleteSelected = document.getElementById('btn-delete-selected');

// Day Details
const btnCloseDayDetails = document.getElementById('btn-close-day-details');
const btnAddDaySession = document.getElementById('btn-add-day-session');
const dayDetailsTitle = document.getElementById('day-details-title');

// Header buttons
const btnShowCalendar = document.getElementById('btn-show-calendar');
const btnSettings = document.getElementById('btn-settings');

// Session modal buttons
const btnAddSession = document.getElementById('btn-add-session');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnDeleteSession = document.getElementById('btn-delete-session');

// Template buttons
const btnCreateTemplate = document.getElementById('btn-create-template');
const btnCloseTemplateModal = document.getElementById('btn-close-template-modal');
const btnDeleteTemplate = document.getElementById('btn-delete-template');
const btnShowTemplates = document.getElementById('btn-show-templates');
const btnBackSessions = document.getElementById('btn-back-sessions');

// Settings buttons
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnExportData = document.getElementById('btn-export-data');
const inputImportData = document.getElementById('input-import-data');

// Calendar buttons
const btnBackToSessions = document.getElementById('btn-back-to-sessions');
const btnToggleCalendarView = document.getElementById('btn-toggle-calendar-view');

const calendarMonthControls = document.getElementById('calendar-month-controls');
const calendarDayControls = document.getElementById('calendar-day-controls');
const calendarMonthView = document.getElementById('calendar-month-view');
const calendarDayView = document.getElementById('calendar-day-view');

const btnPrevMonth = document.getElementById('prev-month');
const btnNextMonth = document.getElementById('next-month');
const calendarMonthTitle = document.getElementById('calendar-month');
const calendarGrid = document.getElementById('calendar-grid');

const btnPrevDay = document.getElementById('prev-day');
const btnNextDay = document.getElementById('next-day');
const calendarDayTitle = document.getElementById('calendar-day-title');
const calendarDaySessions = document.getElementById('calendar-day-sessions');
const btnAddSessionForDay = document.getElementById('btn-add-session-for-day');

// Salary display
const totalSalaryEl = document.getElementById('total-salary');
const totalHoursEl = document.getElementById('total-hours');
const totalKmEl = document.getElementById('total-km');
const totalBreakdownEl = document.getElementById('total-breakdown');
const salaryMonthTitle = document.getElementById('salary-month-title');

// Payslip
const btnShowPayslip = document.getElementById('btn-show-payslip');
const btnBackFromPayslip = document.getElementById('btn-back-from-payslip');
const viewPayslip = document.getElementById('view-payslip');
const payslipContent = document.getElementById('payslip-content');

// Clock
const currentTimeEl = document.getElementById('current-time');

// Stepper (session modal)
const elStart = document.getElementById('session-start');
const elEnd = document.getElementById('session-end');
const elPaidHours = document.getElementById('session-paid-hours');
const elCalcHoursText = document.getElementById('calculated-hours-text');
const btnIncHours = document.getElementById('btn-inc-hours');
const btnDecHours = document.getElementById('btn-dec-hours');
const btnResetHours = document.getElementById('btn-reset-hours');

// Stepper (template modal)
const elTemplateStart = document.getElementById('template-start');
const elTemplateEnd = document.getElementById('template-end');
const elTemplatePaidHours = document.getElementById('template-paid-hours');
const elTemplateCalcHoursText = document.getElementById('template-calculated-hours-text');
const btnTemplateIncHours = document.getElementById('btn-template-inc-hours');
const btnTemplateDecHours = document.getElementById('btn-template-dec-hours');
const btnTemplateResetHours = document.getElementById('btn-template-reset-hours');

// ─── State variables ──────────────────────────────────────────────────────────
let isManualOverride = false;
let currentCalculatedHours = 0;
let isTemplateManualOverride = false;
let currentTemplateCalculatedHours = 0;
let calendarCurrent = new Date(); // currently displayed month
let calendarDayCurrent = new Date(); // currently displayed day
let calendarMode = 'day'; // 'day' or 'month'
let isSelectionMode = false;
let selectedSessionIds = new Set();
let currentDayDetailsDate = null;

// Mois sélectionné pour l'affichage du salaire (navigation ← →)
let selectedMonth = { year: new Date().getFullYear(), month: new Date().getMonth() };
let lastMainView = 'calendar';


// ─── Init ─────────────────────────────────────────────────────────────────────
function init() {
    loadData();
    setupEventListeners();
    populateSettingsForm();
    updateDashboard();
    renderCalendar();

    // Start clock
    setInterval(updateClock, 1000);
    updateClock();

    // Register Service Worker for PWA
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('Service Worker enregistré avec succès:', reg))
            .catch(err => console.error('Erreur lors de l enregistrement du Service Worker:', err));
    }
}

function updateClock() {
    if (!currentTimeEl) return;
    const now = new Date();
    currentTimeEl.textContent = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function getColorForChild(name, lightness = 65) {
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash) % 360;
    return `hsl(${h}, 70%, ${lightness}%)`;
}

// ─── Event Listeners ──────────────────────────────────────────────────────────
function setupEventListeners() {
    // Navigation
    btnSettings.addEventListener('click', () => switchView('settings'));
    btnCloseSettings.addEventListener('click', () => switchView(lastMainView));
    btnShowTemplates.addEventListener('click', () => switchView('templates'));
    btnBackSessions.addEventListener('click', () => switchView(lastMainView));
    btnShowCalendar.addEventListener('click', () => switchView('calendar'));
    btnBackToSessions.addEventListener('click', () => switchView('sessions'));

    // Salary month navigation
    document.getElementById('btn-prev-salary-month').addEventListener('click', () => navigateSalaryMonth(-1));
    document.getElementById('btn-next-salary-month').addEventListener('click', () => navigateSalaryMonth(1));


    // Payslip
    btnShowPayslip.addEventListener('click', () => {
        renderPayslip();
        switchView('payslip');
    });
    btnBackFromPayslip.addEventListener('click', () => switchView(lastMainView));

    // Calendar navigation
    btnToggleCalendarView.addEventListener('click', toggleCalendarView);

    // Month controls
    btnPrevMonth.addEventListener('click', () => {
        calendarCurrent.setMonth(calendarCurrent.getMonth() - 1);
        renderCalendar();
    });
    btnNextMonth.addEventListener('click', () => {
        calendarCurrent.setMonth(calendarCurrent.getMonth() + 1);
        renderCalendar();
    });

    // Day controls
    btnPrevDay.addEventListener('click', () => {
        calendarDayCurrent.setDate(calendarDayCurrent.getDate() - 1);
        renderCalendar();
    });
    btnNextDay.addEventListener('click', () => {
        calendarDayCurrent.setDate(calendarDayCurrent.getDate() + 1);
        renderCalendar();
    });
    btnAddSessionForDay.addEventListener('click', () => {
        const year = calendarDayCurrent.getFullYear();
        const month = String(calendarDayCurrent.getMonth() + 1).padStart(2, '0');
        const day = String(calendarDayCurrent.getDate()).padStart(2, '0');
        openModal(null, `${year}-${month}-${day}`);
    });

    // Session modal
    btnAddSession.addEventListener('click', () => openModal());
    btnCloseModal.addEventListener('click', closeModal);
    btnDeleteSession.addEventListener('click', deleteSession);
    sessionForm.addEventListener('submit', handleSessionSubmit);

    // Template modal
    btnCreateTemplate.addEventListener('click', () => openTemplateModal());
    btnCloseTemplateModal.addEventListener('click', closeTemplateModal);
    btnDeleteTemplate.addEventListener('click', deleteTemplate);
    templateForm.addEventListener('submit', handleTemplateSubmit);

    // Settings form
    settingsForm.addEventListener('submit', handleSettingsSubmit);
    if (btnExportData) btnExportData.addEventListener('click', exportData);
    if (inputImportData) inputImportData.addEventListener('change', importData);

    // Multi-select
    btnToggleSelect.addEventListener('click', toggleSelectionMode);
    btnDeleteSelected.addEventListener('click', deleteSelectedSessions);

    // Day Details Modal
    btnCloseDayDetails.addEventListener('click', closeDayDetailsModal);
    btnAddDaySession.addEventListener('click', () => {
        closeDayDetailsModal();
        openModal(null, currentDayDetailsDate);
    });

    // Stepper
    elStart.addEventListener('change', updateCalculatedHoursUI);
    elEnd.addEventListener('change', updateCalculatedHoursUI);
    btnIncHours.addEventListener('click', () => {
        elPaidHours.value = parseInt(elPaidHours.value || 0) + 1;
        isManualOverride = true;
    });
    btnDecHours.addEventListener('click', () => {
        let v = parseInt(elPaidHours.value || 0) - 1;
        if (v < 0) v = 0;
        elPaidHours.value = v;
        isManualOverride = true;
    });
    btnResetHours.addEventListener('click', () => {
        isManualOverride = false;
        elPaidHours.value = currentCalculatedHours;
    });
    elPaidHours.addEventListener('input', () => { isManualOverride = true; });

    // Multi-children checkbox hint toggle
    const multiChildCheckbox = document.getElementById('session-multi-children');
    const multiChildHint = document.getElementById('multi-child-hint');
    if (multiChildCheckbox && multiChildHint) {
        multiChildCheckbox.addEventListener('change', () => {
            multiChildHint.style.display = multiChildCheckbox.checked ? 'block' : 'none';
        });
    }

    // Date Mode Toggle (Single vs Multi)
    const modeRadios = document.querySelectorAll('input[name="date-mode"]');
    const groupSingle = document.getElementById('group-single-date');
    const groupMulti = document.getElementById('group-multi-days');
    modeRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (e.target.value === 'single') {
                groupSingle.classList.remove('hidden');
                groupMulti.classList.add('hidden');
            } else {
                groupSingle.classList.add('hidden');
                groupMulti.classList.remove('hidden');
            }
        });
    });

    // Exceptional Surcharge Toggle
    const surchargeCheckbox = document.getElementById('session-has-surcharge');
    const surchargeGroup = document.getElementById('group-exceptional-surcharge');
    if (surchargeCheckbox && surchargeGroup) {
        surchargeCheckbox.addEventListener('change', () => {
            if (surchargeCheckbox.checked) {
                surchargeGroup.classList.remove('hidden');
            } else {
                surchargeGroup.classList.add('hidden');
            }
        });
    }

    // Template Stepper
    if (elTemplateStart) elTemplateStart.addEventListener('change', updateTemplateCalculatedHoursUI);
    if (elTemplateEnd) elTemplateEnd.addEventListener('change', updateTemplateCalculatedHoursUI);
    if (btnTemplateIncHours) {
        btnTemplateIncHours.addEventListener('click', () => {
            elTemplatePaidHours.value = parseInt(elTemplatePaidHours.value || 0) + 1;
            isTemplateManualOverride = true;
        });
    }
    if (btnTemplateDecHours) {
        btnTemplateDecHours.addEventListener('click', () => {
            let v = parseInt(elTemplatePaidHours.value || 0) - 1;
            if (v < 0) v = 0;
            elTemplatePaidHours.value = v;
            isTemplateManualOverride = true;
        });
    }
    if (btnTemplateResetHours) {
        btnTemplateResetHours.addEventListener('click', () => {
            isTemplateManualOverride = false;
            elTemplatePaidHours.value = currentTemplateCalculatedHours;
        });
    }
    if (elTemplatePaidHours) {
        elTemplatePaidHours.addEventListener('input', () => { isTemplateManualOverride = true; });
    }

    // Template Multi-children checkbox hint toggle
    const templateMultiChildCheckbox = document.getElementById('template-multi-children');
    const templateMultiChildHint = document.getElementById('template-multi-child-hint');
    if (templateMultiChildCheckbox && templateMultiChildHint) {
        templateMultiChildCheckbox.addEventListener('change', () => {
            templateMultiChildHint.style.display = templateMultiChildCheckbox.checked ? 'block' : 'none';
        });
    }

    // Template Exceptional Surcharge Toggle
    const templateSurchargeCheckbox = document.getElementById('template-has-surcharge');
    const templateSurchargeGroup = document.getElementById('template-group-exceptional-surcharge');
    if (templateSurchargeCheckbox && templateSurchargeGroup) {
        templateSurchargeCheckbox.addEventListener('change', () => {
            if (templateSurchargeCheckbox.checked) {
                templateSurchargeGroup.classList.remove('hidden');
            } else {
                templateSurchargeGroup.classList.add('hidden');
            }
        });
    }
}

// ─── View Management ──────────────────────────────────────────────────────────
function switchView(viewName) {
    Object.values(views).forEach(v => v.classList.add('hidden'));
    if (views[viewName]) views[viewName].classList.remove('hidden');
    if (viewName === 'calendar' || viewName === 'sessions') {
        lastMainView = viewName;
    }
    if (viewName === 'settings') populateSettingsForm();
    if (viewName === 'calendar') renderCalendar();
    if (viewName === 'payslip') renderPayslip();
}

// ─── Hours Calculation ────────────────────────────────────────────────────────
function getExactCalculatedHours(startTime, endTime) {
    if (!startTime || !endTime) return 0;
    const start = new Date(`2000-01-01T${startTime}`);
    let end = new Date(`2000-01-01T${endTime}`);
    if (end < start) end.setDate(end.getDate() + 1);
    return (end - start) / (1000 * 60 * 60);
}

function updateCalculatedHoursUI() {
    const exact = getExactCalculatedHours(elStart.value, elEnd.value);
    currentCalculatedHours = exact > 0 ? Math.ceil(exact) : 0;
    elCalcHoursText.textContent = `${formatHours(exact)} ➔ ${currentCalculatedHours}h`;
    if (!isManualOverride) elPaidHours.value = currentCalculatedHours;
}

function updateTemplateCalculatedHoursUI() {
    const exact = getExactCalculatedHours(elTemplateStart.value, elTemplateEnd.value);
    currentTemplateCalculatedHours = exact > 0 ? Math.ceil(exact) : 0;
    elTemplateCalcHoursText.textContent = `${formatHours(exact)} ➔ ${currentTemplateCalculatedHours}h`;
    if (!isTemplateManualOverride) elTemplatePaidHours.value = currentTemplateCalculatedHours;
}

function formatHours(decimal) {
    const h = Math.floor(decimal);
    const m = Math.round((decimal - h) * 60);
    return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

// ─── Session Modal ────────────────────────────────────────────────────────────
function openModal(session = null, prefillDate = null) {
    sessionForm.reset();
    isManualOverride = false;
    
    const modeToggleGroup = document.getElementById('date-mode-toggle');
    const groupSingle = document.getElementById('group-single-date');
    const groupMulti = document.getElementById('group-multi-days');
    
    // Force Single mode by default
    document.getElementById('mode-single').checked = true;
    if (groupSingle) groupSingle.classList.remove('hidden');
    if (groupMulti) groupMulti.classList.add('hidden');

    const multiChildCheckbox = document.getElementById('session-multi-children');
    const multiChildHint = document.getElementById('multi-child-hint');
    const notesField = document.getElementById('session-notes');

    const surchargeCheckbox = document.getElementById('session-has-surcharge');
    const surchargeGroup = document.getElementById('group-exceptional-surcharge');
    const surchargePercentField = document.getElementById('session-surcharge-percent');
    const surchargeStartField = document.getElementById('session-surcharge-start');
    const surchargeEndField = document.getElementById('session-surcharge-end');

    if (session && session.id) {
        // Edit mode
        if (modeToggleGroup) modeToggleGroup.classList.add('hidden');
        document.getElementById('session-id').value = session.id;
        document.getElementById('session-name').value = session.name;
        document.getElementById('session-date').value = session.date;
        elStart.value = session.startTime;
        elEnd.value = session.endTime;
        document.getElementById('session-km').value = session.km || '';
        document.getElementById('session-bonus').value = session.bonus || '';
        if (multiChildCheckbox) multiChildCheckbox.checked = session.multiChildren || false;
        if (multiChildHint) multiChildHint.style.display = session.multiChildren ? 'block' : 'none';
        if (notesField) notesField.value = session.notes || '';

        if (surchargeCheckbox) {
            surchargeCheckbox.checked = session.hasExceptionalSurcharge || false;
            if (session.hasExceptionalSurcharge) surchargeGroup.classList.remove('hidden');
            else surchargeGroup.classList.add('hidden');
        }
        if (surchargePercentField) surchargePercentField.value = session.exceptionalSurchargePercent || '';
        if (surchargeStartField) surchargeStartField.value = session.exceptionalSurchargeStart || '';
        if (surchargeEndField) surchargeEndField.value = session.exceptionalSurchargeEnd || '';

        isManualOverride = session.isManualOverride || false;
        updateCalculatedHoursUI();
        if (session.paidHours !== undefined) elPaidHours.value = session.paidHours;
        btnDeleteSession.classList.remove('hidden');
        document.querySelector('#modal-session .modal-title').textContent = 'Modifier garde';
    } else {
        // Add mode
        if (modeToggleGroup) modeToggleGroup.classList.remove('hidden');
        document.getElementById('session-id').value = '';
        document.getElementById('session-date').valueAsDate = new Date();
        document.getElementById('session-month').value = new Date().toISOString().substring(0, 7);
        if (prefillDate) document.getElementById('session-date').value = prefillDate;
        if (multiChildCheckbox) multiChildCheckbox.checked = false;
        if (multiChildHint) multiChildHint.style.display = 'none';
        if (notesField) notesField.value = '';

        if (surchargeCheckbox) {
            surchargeCheckbox.checked = false;
            surchargeGroup.classList.add('hidden');
        }
        if (surchargePercentField) surchargePercentField.value = '';
        if (surchargeStartField) surchargeStartField.value = '';
        if (surchargeEndField) surchargeEndField.value = '';

        updateCalculatedHoursUI();
        btnDeleteSession.classList.add('hidden');
        document.querySelector('#modal-session .modal-title').textContent = 'Nouvelle garde';
    }
    modal.classList.remove('hidden');
}

function closeModal() {
    modal.classList.add('hidden');
}

// ─── Session CRUD ─────────────────────────────────────────────────────────────
function handleSessionSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('session-id').value;
    
    // Determine the active date mode (if adding new, check radio; if edit, it's always single)
    let isMulti = false;
    if (!id) {
        const selectedRadio = document.querySelector('input[name="date-mode"]:checked');
        if (selectedRadio && selectedRadio.value === 'multi') isMulti = true;
    }

    const multiChildCheckbox = document.getElementById('session-multi-children');
    const notesField = document.getElementById('session-notes');
    
    const surchargeCheckbox = document.getElementById('session-has-surcharge');
    const hasExceptionalSurcharge = surchargeCheckbox ? surchargeCheckbox.checked : false;

    const baseData = {
        name: document.getElementById('session-name').value,
        startTime: elStart.value,
        endTime: elEnd.value,
        paidHours: parseInt(elPaidHours.value) || 0,
        isManualOverride: isManualOverride,
        km: parseFloat(document.getElementById('session-km').value) || 0,
        bonus: parseFloat(document.getElementById('session-bonus').value) || 0,
        multiChildren: multiChildCheckbox ? multiChildCheckbox.checked : false,
        notes: notesField ? notesField.value.trim() : '',
        hasExceptionalSurcharge: hasExceptionalSurcharge,
        exceptionalSurchargePercent: hasExceptionalSurcharge ? (parseFloat(document.getElementById('session-surcharge-percent').value) || 0) : 0,
        exceptionalSurchargeStart: hasExceptionalSurcharge ? document.getElementById('session-surcharge-start').value : '',
        exceptionalSurchargeEnd: hasExceptionalSurcharge ? document.getElementById('session-surcharge-end').value : ''
    };

    if (id) {
        // Edit mode is always single date
        baseData.date = document.getElementById('session-date').value;
        const idx = sessions.findIndex(s => s.id === id);
        if (idx !== -1) sessions[idx] = { ...baseData, id: id };
    } else {
        if (isMulti) {
            const multiMonthInput = document.getElementById('session-month').value;
            const multiDaysInput = document.getElementById('session-multi-days');
            const multiDaysStr = multiDaysInput ? multiDaysInput.value.trim() : '';
            
            if (!multiMonthInput || !multiDaysStr) {
                alert('Veuillez remplir le mois et les jours pour la création multiple.');
                return;
            }
            
            const [year, month] = multiMonthInput.split('-');
            const days = multiDaysStr.split(',').map(d => parseInt(d.trim())).filter(d => !isNaN(d) && d >= 1 && d <= 31);
            
            if (days.length === 0) {
                alert('Aucun jour valide détecté.');
                return;
            }
            
            days.forEach((day, i) => {
                const dateStr = `${year}-${month}-${String(day).padStart(2, '0')}`;
                sessions.push({ ...baseData, id: Date.now().toString() + '-' + i, date: dateStr });
            });
        } else {
            baseData.date = document.getElementById('session-date').value;
            sessions.push({ ...baseData, id: Date.now().toString() });
        }
    }
    sessions.sort((a, b) => new Date(b.date) - new Date(a.date));
    saveData();
    closeModal();
    updateDashboard();
    renderCalendar();
}

function deleteSession() {
    const id = document.getElementById('session-id').value;
    if (id && confirm('Supprimer cette garde ?')) {
        sessions = sessions.filter(s => s.id !== id);
        saveData();
        closeModal();
        updateDashboard();
        renderCalendar();
    }
}

// ─── Multi-select & Bulk Delete ───────────────────────────────────────────────
function toggleSelectionMode() {
    isSelectionMode = !isSelectionMode;
    if (!isSelectionMode) {
        selectedSessionIds.clear();
        bulkActionBar.classList.add('hidden');
        btnToggleSelect.innerHTML = '<span class="btn-pill-icon">☑️</span> Sélection';
    } else {
        bulkActionBar.classList.remove('hidden');
        btnToggleSelect.innerHTML = '<span class="btn-pill-icon">✖️</span> Annuler';
        updateSelectedCount();
    }
    renderSessions();
}

window.toggleSessionSelection = function (id) {
    if (selectedSessionIds.has(id)) {
        selectedSessionIds.delete(id);
    } else {
        selectedSessionIds.add(id);
    }
    updateSelectedCount();
};

function updateSelectedCount() {
    selectedCountEl.textContent = `${selectedSessionIds.size} sélectionné(s)`;
    btnDeleteSelected.disabled = selectedSessionIds.size === 0;
}

function deleteSelectedSessions() {
    if (selectedSessionIds.size === 0) return;
    if (confirm(`Supprimer ces ${selectedSessionIds.size} gardes ?`)) {
        sessions = sessions.filter(s => !selectedSessionIds.has(s.id));
        selectedSessionIds.clear();
        saveData();
        updateDashboard();
        renderCalendar();
        toggleSelectionMode(); // Exit selection mode
    }
}

// ─── Day Details Modal ────────────────────────────────────────────────────────
window.openDayDetailsModal = function (dateStr, daySessions) {
    currentDayDetailsDate = dateStr;
    const dateObj = new Date(dateStr);
    const formattedDate = dateObj.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    dayDetailsTitle.textContent = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);

    dayDetailsList.innerHTML = '';
    if (daySessions.length === 0) {
        dayDetailsList.innerHTML = '<div class="empty-state">Aucune garde ce jour-là.</div>';
    } else {
        daySessions.forEach(session => {
            const stats = calculateSessionEarnings(session);
            const li = document.createElement('li');
            li.className = 'session-item';
            li.innerHTML = `
                <div class="session-info">
                    <span class="session-name">${session.name}</span>
                    <span class="session-hours" style="font-size:0.8rem;">${session.startTime} – ${session.endTime}</span>
                </div>
                <div class="session-earnings" style="display:flex; align-items:center; gap:8px;">
                    <span class="session-cost" style="font-size:0.9rem;">${stats.earnings.toFixed(2)}€</span>
                    <button class="btn-text" onclick="closeDayDetailsModal(); editSession('${session.id}')">✏️</button>
                </div>`;
            dayDetailsList.appendChild(li);
        });
    }
    dayDetailsModal.classList.remove('hidden');
};

function closeDayDetailsModal() {
    dayDetailsModal.classList.add('hidden');
}

// ─── French Public Holidays ───────────────────────────────────────────────────
function getEasterDate(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month, day);
}

function getFrenchHolidays(year) {
    const easter = getEasterDate(year);
    const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
    const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return new Set([
        `${year}-01-01`, `${year}-05-01`, `${year}-05-08`, `${year}-07-14`,
        `${year}-08-15`, `${year}-11-01`, `${year}-11-11`, `${year}-12-25`,
        fmt(addDays(easter, 1)),   // Lundi de Pâques
        fmt(addDays(easter, 39)),  // Ascension
        fmt(addDays(easter, 50))   // Lundi de Pentecôte
    ]);
}

// ─── Earnings Calculation ─────────────────────────────────────────────────────
function calculateSessionEarnings(session) {
    const start = new Date(`${session.date}T${session.startTime}`);
    let end = new Date(`${session.date}T${session.endTime}`);
    if (end < start) end.setDate(end.getDate() + 1);

    const exactTotalHours = (end - start) / (1000 * 60 * 60);
    
    // Base rate depends on 4+ children
    const baseRate = session.multiChildren ? (settings.multiChildRate || 13.35) : (settings.baseRate || 12.14);

    // Detect Sunday and holidays
    const dateObj = new Date(session.date + 'T00:00:00');
    const isSunday = dateObj.getDay() === 0;
    const holidays = getFrenchHolidays(dateObj.getFullYear());
    const isHoliday = holidays.has(session.date);

    // Default Surcharge (Sunday / Holiday)
    let baseSurchargePercent = 0;
    if (isHoliday) baseSurchargePercent = settings.holidaySurcharge || 100;
    else if (isSunday) baseSurchargePercent = settings.sundaySurcharge || 50;
    const effectiveRate = baseRate * (1 + baseSurchargePercent / 100);

    const nightStart = settings.nightStartHour || 22;
    const nightEnd = settings.nightEndHour || 7;

    let exactNormalHours = 0;
    let exactNightHours = 0;
    let exactNormalEarnings = 0;
    let exactNightEarnings = 0;

    // Minute-by-minute evaluation
    let cur = new Date(start);
    while (cur < end) {
        const h = cur.getHours();
        const isNight = h >= nightStart || h < nightEnd;
        
        let minutePercent = baseSurchargePercent;

        if (session.hasExceptionalSurcharge && session.exceptionalSurchargePercent > 0) {
            let isExceptional = true;
            if (session.exceptionalSurchargeStart && session.exceptionalSurchargeEnd) {
                const excStartStr = session.exceptionalSurchargeStart;
                const excEndStr = session.exceptionalSurchargeEnd;
                let excStart = new Date(`${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,'0')}-${String(cur.getDate()).padStart(2,'0')}T${excStartStr}`);
                let excEnd = new Date(`${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,'0')}-${String(cur.getDate()).padStart(2,'0')}T${excEndStr}`);
                
                if (excEnd < excStart) {
                    isExceptional = (cur >= excStart || cur < excEnd);
                } else {
                    isExceptional = (cur >= excStart && cur < excEnd);
                }
            }
            if (isExceptional) {
                minutePercent += session.exceptionalSurchargePercent;
            }
        }

        const minuteRate = baseRate * (1 + minutePercent / 100);

        if (isNight) {
            exactNightHours += 1 / 60;
            exactNightEarnings += minuteRate / 60;
        } else {
            exactNormalHours += 1 / 60;
            exactNormalEarnings += minuteRate / 60;
        }
        cur.setMinutes(cur.getMinutes() + 1);
    }

    let paidHours = session.paidHours !== undefined
        ? session.paidHours
        : (exactTotalHours > 0 ? Math.ceil(exactTotalHours) : 0);

    let paidNormalHours = exactNormalHours;
    let paidNightHours = exactNightHours;
    let normalEarnings = exactNormalEarnings;
    let nightEarnings = exactNightEarnings;

    if (exactTotalHours > 0) {
        const ratio = paidHours / exactTotalHours;
        paidNormalHours = exactNormalHours * ratio;
        paidNightHours = exactNightHours * ratio;
        normalEarnings = exactNormalEarnings * ratio;
        nightEarnings = exactNightEarnings * ratio;
    }

    const kmEarnings = (session.km || 0) * settings.kmRate;
    const bonus = session.bonus || 0;
    const earningsBrut = normalEarnings + nightEarnings + kmEarnings + bonus;
    const earningsNet = earningsBrut * (settings.brutToNetRatio || 0.7812);

    return {
        totalHours: paidHours, exactTotalHours, normalHours: paidNormalHours,
        nightHours: paidNightHours, normalEarnings, nightEarnings, kmEarnings, bonus,
        earnings: earningsBrut, earningsBrut, earningsNet,
        baseRate, effectiveRate, isSunday, isHoliday, surchargePercent: baseSurchargePercent
    };
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function updateDashboard() {
    renderSessions();
    renderTemplates();
    updateTotals();
}

function renderSessions() {
    sessionList.innerHTML = '';
    if (sessions.length === 0) {
        sessionList.innerHTML = '<div class="empty-state">Aucune garde ce mois-ci. Cliquez sur + pour en ajouter une.</div>';
        return;
    }
    sessions.forEach(session => {
        const stats = calculateSessionEarnings(session);
        const dateObj = new Date(session.date);
        const dateStr = dateObj.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });

        const details = [];
        if (stats.normalHours > 0) details.push(`${formatHours(stats.normalHours)} std`);
        if (stats.nightHours > 0) details.push(`${formatHours(stats.nightHours)} nuit`);
        if (session.km > 0) details.push(`${session.km}km`);
        if (session.bonus > 0) details.push(`+${session.bonus}€ bonus`);

        let badges = '';
        if (session.multiChildren) badges += '<span class="session-multi-child-badge">👶 4+ enfants</span> ';
        if (stats.isSunday) badges += '<span class="session-multi-child-badge" style="background:#DBEAFE;color:#1E40AF;">📅 Dim +' + stats.surchargePercent + '%</span> ';
        if (stats.isHoliday) badges += '<span class="session-multi-child-badge" style="background:#FCE7F3;color:#9D174D;">🎉 Férié +' + stats.surchargePercent + '%</span> ';
        if (session.notes) badges += '<span class="session-notes-badge">📝 Note</span>';

        let checkboxHtml = '';
        if (isSelectionMode) {
            const isChecked = selectedSessionIds.has(session.id) ? 'checked' : '';
            checkboxHtml = `<input type="checkbox" class="session-checkbox" ${isChecked} onchange="toggleSessionSelection('${session.id}')">`;
        }

        const childColorLight = getColorForChild(session.name, 94);
        const childColorDark = getColorForChild(session.name, 50);

        const li = document.createElement('li');
        li.className = 'session-item';
        li.style.backgroundColor = childColorLight;
        li.style.borderLeft = `4px solid ${childColorDark}`;
        li.innerHTML = `
            ${checkboxHtml}
            <div class="session-info" ${isSelectionMode ? 'style="pointer-events:none;"' : ''}>
                <span class="session-name" style="color: ${childColorDark}">${session.name}</span>
                <span class="session-date">${dateStr}</span>
                <div style="font-size:0.75rem;color:var(--text-muted);margin-top:4px;">${details.join(' • ')}</div>
                ${badges ? '<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">' + badges + '</div>' : ''}
            </div>
            <div class="session-time" ${isSelectionMode ? 'style="pointer-events:none;"' : ''}>
                <span class="session-hours">${session.startTime} – ${session.endTime}</span>
                <span class="session-duration">${formatHours(stats.totalHours)}</span>
            </div>
            <div class="session-earnings" ${isSelectionMode ? 'style="pointer-events:none;"' : ''}>
                <span class="session-cost">${stats.earningsBrut.toFixed(2)}€</span>
                <span style="font-size:0.7rem;color:var(--text-muted);display:block;text-align:right;">net: ${stats.earningsNet.toFixed(2)}€</span>
                <button class="btn-text" onclick="editSession('${session.id}')" style="font-size:0.8rem;margin-top:2px;display:block;text-align:right;">✏️</button>
            </div>`;
        sessionList.appendChild(li);
    });
}

function updateTotals() {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();

    // Utilise le mois sélectionné (pas forcément le mois actuel)
    const { year: selYear, month: selMonth } = selectedMonth;

    const monthSessions = sessions.filter(s => {
        const d = new Date(s.date);
        return d.getMonth() === selMonth && d.getFullYear() === selYear;
    });

    let totalBrut = 0, totalNet = 0, totalHours = 0, totalKm = 0;
    let sumNormal = 0, sumNight = 0, sumKm = 0, sumBonus = 0;

    monthSessions.forEach(s => {
        const st = calculateSessionEarnings(s);
        totalBrut += st.earningsBrut;
        totalNet += st.earningsNet;
        totalHours += st.totalHours;
        totalKm += s.km || 0;
        sumNormal += st.normalEarnings;
        sumNight += st.nightEarnings;
        sumKm += st.kmEarnings;
        sumBonus += st.bonus;
    });

    // Nom du mois sélectionné
    const selDate = new Date(selYear, selMonth, 1);
    const monthName = selDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const monthNameCap = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    // Badge contextuel
    let badgeHtml = '';
    if (selYear === curYear && selMonth === curMonth) {
        badgeHtml = '<span class="month-nav-badge month-nav-badge--current">Actuel</span>';
        salaryMonthTitle.textContent = `Salaire net du mois`;
    } else if (selYear > curYear || (selYear === curYear && selMonth > curMonth)) {
        badgeHtml = '<span class="month-nav-badge month-nav-badge--future">Prévu</span>';
        salaryMonthTitle.textContent = `Salaire net prévu`;
    } else {
        salaryMonthTitle.textContent = `Salaire net de ${monthNameCap}`;
    }

    // Mise à jour du label du navigateur
    const labelEl = document.getElementById('salary-selected-month-label');
    if (labelEl) labelEl.innerHTML = monthNameCap + badgeHtml;

    totalSalaryEl.textContent = totalNet.toFixed(2);
    totalHoursEl.textContent = formatHours(totalHours);
    totalKmEl.textContent = `${totalKm} km`;

    const parts = [];
    parts.push(`Brut: ${totalBrut.toFixed(2)}€`);
    parts.push(`Net: ${totalNet.toFixed(2)}€`);
    if (sumKm > 0) parts.push(`Km: ${sumKm.toFixed(2)}€`);
    totalBreakdownEl.innerHTML = parts.join(' &nbsp;|&nbsp; ');
}

// ─── Salary Month Navigation ──────────────────────────────────────────────────
function navigateSalaryMonth(direction) {
    let { year, month } = selectedMonth;
    month += direction;
    if (month > 11) { month = 0; year++; }
    if (month < 0)  { month = 11; year--; }
    selectedMonth = { year, month };
    updateTotals();
}


// ─── Settings ─────────────────────────────────────────────────────────────────
function populateSettingsForm() {
    document.getElementById('base-rate').value = settings.baseRate;
    document.getElementById('multi-child-rate').value = settings.multiChildRate || 13.35;
    document.getElementById('night-start-hour').value = settings.nightStartHour || 22;
    document.getElementById('night-end-hour').value = settings.nightEndHour || 7;
    document.getElementById('sunday-surcharge').value = settings.sundaySurcharge || 50;
    document.getElementById('holiday-surcharge').value = settings.holidaySurcharge || 100;
    document.getElementById('km-rate').value = settings.kmRate;
    document.getElementById('brut-to-net-ratio').value = settings.brutToNetRatio || 0.7812;
}

function handleSettingsSubmit(e) {
    e.preventDefault();
    settings.baseRate = parseFloat(document.getElementById('base-rate').value) || 12.14;
    settings.multiChildRate = parseFloat(document.getElementById('multi-child-rate').value) || 13.35;
    settings.nightStartHour = parseInt(document.getElementById('night-start-hour').value) || 22;
    settings.nightEndHour = parseInt(document.getElementById('night-end-hour').value) || 7;
    settings.sundaySurcharge = parseFloat(document.getElementById('sunday-surcharge').value) || 50;
    settings.holidaySurcharge = parseFloat(document.getElementById('holiday-surcharge').value) || 100;
    settings.kmRate = parseFloat(document.getElementById('km-rate').value) || 0.45;
    settings.brutToNetRatio = parseFloat(document.getElementById('brut-to-net-ratio').value) || 0.7812;
    saveData();
    switchView(lastMainView);
    updateDashboard();
}

// ─── Calendar ─────────────────────────────────────────────────────────────────
function toggleCalendarView() {
    if (calendarMode === 'day') {
        calendarMode = 'month';
        btnToggleCalendarView.innerHTML = '<span class="btn-pill-icon">📅</span> Vue jour';
        calendarMonthControls.classList.remove('hidden');
        calendarMonthView.classList.remove('hidden');
        calendarDayControls.classList.add('hidden');
        calendarDayView.classList.add('hidden');
    } else {
        calendarMode = 'day';
        btnToggleCalendarView.innerHTML = '<span class="btn-pill-icon">📊</span> Vue d\'ensemble';
        calendarMonthControls.classList.add('hidden');
        calendarMonthView.classList.add('hidden');
        calendarDayControls.classList.remove('hidden');
        calendarDayView.classList.remove('hidden');
    }
    renderCalendar();
}

function renderCalendar() {
    if (calendarMode === 'day') {
        renderDayView();
    } else {
        renderMonthView();
    }
}

function renderDayView() {
    const year = calendarDayCurrent.getFullYear();
    const month = String(calendarDayCurrent.getMonth() + 1).padStart(2, '0');
    const day = String(calendarDayCurrent.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    const formattedDate = calendarDayCurrent.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    calendarDayTitle.textContent = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);

    const daySessions = sessions.filter(s => s.date === dateStr);
    daySessions.sort((a, b) => a.startTime.localeCompare(b.startTime));
    calendarDaySessions.innerHTML = '';

    if (daySessions.length === 0) {
        calendarDaySessions.innerHTML = '<div class="empty-state">Aucune garde ce jour-là.</div>';
    } else {
        daySessions.forEach(session => {
            const stats = calculateSessionEarnings(session);
            const childColor = getColorForChild(session.name);
            const li = document.createElement('li');
            li.className = 'session-item timeline-item';
            li.style.setProperty('--child-color', childColor);
            li.innerHTML = `
                <div class="session-info">
                    <span class="session-name">${session.name}</span>
                    <span class="session-hours" style="font-size:0.8rem;">${session.startTime} – ${session.endTime}</span>
                </div>
                <div class="session-earnings" style="display:flex; align-items:center; gap:8px;">
                    <span class="session-cost" style="font-size:0.9rem;">${stats.earnings.toFixed(2)}€</span>
                    <button class="btn-text" onclick="editSession('${session.id}')">✏️</button>
                </div>`;
            calendarDaySessions.appendChild(li);
        });
    }
}

function renderMonthView() {
    calendarGrid.innerHTML = '';
    const year = calendarCurrent.getFullYear();
    const month = calendarCurrent.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0).getDate();

    const mName = firstDay.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    calendarMonthTitle.textContent = mName.charAt(0).toUpperCase() + mName.slice(1);

    // Blank cells before day 1 (Sunday = 0 → offset 0)
    const offset = firstDay.getDay();
    for (let i = 0; i < offset; i++) {
        const blank = document.createElement('div');
        blank.className = 'calendar-day empty';
        calendarGrid.appendChild(blank);
    }

    const today = new Date();
    for (let d = 1; d <= lastDay; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const cell = document.createElement('div');
        cell.className = 'calendar-day';
        cell.dataset.date = dateStr;

        const numSpan = document.createElement('span');
        numSpan.className = 'day-number';
        numSpan.textContent = d;
        cell.appendChild(numSpan);

        if (today.getFullYear() === year && today.getMonth() === month && today.getDate() === d) {
            cell.classList.add('today');
        }

        // Find sessions for this day
        const daySessions = sessions.filter(s => s.date === dateStr);
        if (daySessions.length > 0) {
            cell.classList.add('has-session');
            daySessions.forEach(s => {
                const badge = document.createElement('div');
                badge.className = 'session-badge';
                badge.textContent = `${s.startTime}–${s.endTime}`;
                cell.appendChild(badge);
            });
        }

        cell.addEventListener('click', () => {
            // When clicking a day in month view, switch to day view for that day
            calendarDayCurrent = new Date(year, month, d);
            calendarMode = 'day';
            btnToggleCalendarView.innerHTML = '<span class="btn-pill-icon">📊</span> Vue d\'ensemble';
            calendarMonthControls.classList.add('hidden');
            calendarMonthView.classList.add('hidden');
            calendarDayControls.classList.remove('hidden');
            calendarDayView.classList.remove('hidden');
            renderCalendar();
        });
        calendarGrid.appendChild(cell);
    }
}

// ─── Templates ────────────────────────────────────────────────────────────────
function openTemplateModal(template = null) {
    templateForm.reset();
    isTemplateManualOverride = false;

    const multiChildCheckbox = document.getElementById('template-multi-children');
    const multiChildHint = document.getElementById('template-multi-child-hint');
    const notesField = document.getElementById('template-notes');

    const surchargeCheckbox = document.getElementById('template-has-surcharge');
    const surchargeGroup = document.getElementById('template-group-exceptional-surcharge');
    const surchargePercentField = document.getElementById('template-surcharge-percent');
    const surchargeStartField = document.getElementById('template-surcharge-start');
    const surchargeEndField = document.getElementById('template-surcharge-end');

    if (template) {
        document.getElementById('template-id').value = template.id;
        document.getElementById('template-name').value = template.name;
        elTemplateStart.value = template.startTime;
        elTemplateEnd.value = template.endTime;
        document.querySelectorAll('input[name="template-days"]').forEach(cb => {
            cb.checked = template.days.includes(parseInt(cb.value));
        });

        document.getElementById('template-km').value = template.km || '';
        document.getElementById('template-bonus').value = template.bonus || '';
        if (multiChildCheckbox) multiChildCheckbox.checked = template.multiChildren || false;
        if (multiChildHint) multiChildHint.style.display = template.multiChildren ? 'block' : 'none';
        if (notesField) notesField.value = template.notes || '';

        if (surchargeCheckbox) {
            surchargeCheckbox.checked = template.hasExceptionalSurcharge || false;
            if (template.hasExceptionalSurcharge) surchargeGroup.classList.remove('hidden');
            else surchargeGroup.classList.add('hidden');
        }
        if (surchargePercentField) surchargePercentField.value = template.exceptionalSurchargePercent || '';
        if (surchargeStartField) surchargeStartField.value = template.exceptionalSurchargeStart || '';
        if (surchargeEndField) surchargeEndField.value = template.exceptionalSurchargeEnd || '';

        isTemplateManualOverride = template.isManualOverride || false;
        updateTemplateCalculatedHoursUI();
        if (template.paidHours !== undefined) elTemplatePaidHours.value = template.paidHours;

        document.getElementById('template-modal-title').textContent = 'Modifier modèle';
        btnDeleteTemplate.classList.remove('hidden');
    } else {
        document.getElementById('template-id').value = '';
        if (multiChildCheckbox) multiChildCheckbox.checked = false;
        if (multiChildHint) multiChildHint.style.display = 'none';
        if (notesField) notesField.value = '';

        if (surchargeCheckbox) {
            surchargeCheckbox.checked = false;
            surchargeGroup.classList.add('hidden');
        }
        if (surchargePercentField) surchargePercentField.value = '';
        if (surchargeStartField) surchargeStartField.value = '';
        if (surchargeEndField) surchargeEndField.value = '';

        updateTemplateCalculatedHoursUI();
        document.getElementById('template-modal-title').textContent = 'Nouveau modèle';
        btnDeleteTemplate.classList.add('hidden');
    }
    templateModal.classList.remove('hidden');
}

function closeTemplateModal() {
    templateModal.classList.add('hidden');
}

function handleTemplateSubmit(e) {
    e.preventDefault();
    const days = Array.from(document.querySelectorAll('input[name="template-days"]:checked'))
        .map(cb => parseInt(cb.value));
    if (days.length === 0) { alert('Veuillez sélectionner au moins un jour.'); return; }

    const id = document.getElementById('template-id').value;
    const multiChildCheckbox = document.getElementById('template-multi-children');
    const notesField = document.getElementById('template-notes');
    const surchargeCheckbox = document.getElementById('template-has-surcharge');
    const hasExceptionalSurcharge = surchargeCheckbox ? surchargeCheckbox.checked : false;

    const data = {
        id: id || Date.now().toString(),
        name: document.getElementById('template-name').value,
        days,
        startTime: elTemplateStart.value,
        endTime: elTemplateEnd.value,
        paidHours: parseInt(elTemplatePaidHours.value) || 0,
        isManualOverride: isTemplateManualOverride,
        km: parseFloat(document.getElementById('template-km').value) || 0,
        bonus: parseFloat(document.getElementById('template-bonus').value) || 0,
        multiChildren: multiChildCheckbox ? multiChildCheckbox.checked : false,
        notes: notesField ? notesField.value.trim() : '',
        hasExceptionalSurcharge: hasExceptionalSurcharge,
        exceptionalSurchargePercent: hasExceptionalSurcharge ? (parseFloat(document.getElementById('template-surcharge-percent').value) || 0) : 0,
        exceptionalSurchargeStart: hasExceptionalSurcharge ? document.getElementById('template-surcharge-start').value : '',
        exceptionalSurchargeEnd: hasExceptionalSurcharge ? document.getElementById('template-surcharge-end').value : ''
    };

    if (id) {
        const idx = templates.findIndex(t => t.id === id);
        if (idx !== -1) templates[idx] = data;
    } else {
        templates.push(data);
    }
    saveData();
    closeTemplateModal();
    updateDashboard();
}

function deleteTemplate() {
    const id = document.getElementById('template-id').value;
    if (id && confirm('Supprimer ce modèle ?')) {
        templates = templates.filter(t => t.id !== id);
        saveData();
        closeTemplateModal();
        updateDashboard();
    }
}

function renderTemplates() {
    templateList.innerHTML = '';
    if (templates.length === 0) {
        templateList.innerHTML = '<div class="empty-state">Aucun modèle. Créez-en un pour générer des gardes rapidement.</div>';
        return;
    }
    const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    templates.forEach(t => {
        let badges = '';
        if (t.multiChildren) badges += '<span class="session-multi-child-badge">👶 4+ enfants</span> ';
        if (t.hasExceptionalSurcharge) badges += `<span class="session-multi-child-badge" style="background:#EDE9FE;color:#6D28D9;">✨ Exceptionnel +${t.exceptionalSurchargePercent}%</span> `;
        if (t.km) badges += `<span class="session-multi-child-badge" style="background:#E0F2FE;color:#0369A1;">🚗 ${t.km} km</span> `;
        if (t.bonus) badges += `<span class="session-multi-child-badge" style="background:#DCFCE7;color:#15803D;">🎁 ${t.bonus} €</span> `;
        if (t.notes) badges += '<span class="session-notes-badge">📝 Note</span>';

        const li = document.createElement('li');
        li.className = 'template-item';
        li.innerHTML = `
            <div class="session-info">
                <span class="session-name">${t.name}</span>
                <span class="session-date">${t.days.map(d => dayNames[d]).join(', ')}</span>
                <span class="session-hours" style="font-size:0.8rem;">${t.startTime} – ${t.endTime} ${t.paidHours ? `(${t.paidHours}h payées)` : ''}</span>
                ${badges ? '<div style="margin-top:4px;display:flex;gap:4px;flex-wrap:wrap;">' + badges + '</div>' : ''}
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
                <button class="btn-text" style="color:var(--primary);" onclick="generateFromTemplate('${t.id}')">Générer</button>
                <button class="btn-text" onclick="editTemplate('${t.id}')">✏️</button>
                <button class="btn-text" style="color:var(--danger);" onclick="purgeTemplateSessions('${t.id}')">🗑️</button>
            </div>`;
        templateList.appendChild(li);
    });
}

// ─── Template Generation ──────────────────────────────────────────────────────
window.generateFromTemplate = function (templateId) {
    const t = templates.find(tp => tp.id === templateId);
    if (!t) return;
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    let added = 0;

    for (let d = 1; d <= days; d++) {
        const date = new Date(year, month, d);
        if (!t.days.includes(date.getDay())) continue;
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        const exists = sessions.some(s => s.name === t.name && s.date === dateStr && s.startTime === t.startTime);
        if (exists) continue;
        const exact = getExactCalculatedHours(t.startTime, t.endTime);
        sessions.push({
            id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
            name: t.name, date: dateStr,
            startTime: t.startTime, endTime: t.endTime,
            paidHours: t.paidHours !== undefined ? t.paidHours : (exact > 0 ? Math.ceil(exact) : 0),
            isManualOverride: t.isManualOverride || false,
            km: t.km || 0,
            bonus: t.bonus || 0,
            multiChildren: t.multiChildren || false,
            notes: t.notes || '',
            hasExceptionalSurcharge: t.hasExceptionalSurcharge || false,
            exceptionalSurchargePercent: t.exceptionalSurchargePercent || 0,
            exceptionalSurchargeStart: t.exceptionalSurchargeStart || '',
            exceptionalSurchargeEnd: t.exceptionalSurchargeEnd || ''
        });
        added++;
    }
    if (added > 0) {
        sessions.sort((a, b) => new Date(b.date) - new Date(a.date));
        saveData();
        updateDashboard();
        renderCalendar();
        alert(`${added} garde(s) générée(s) pour ce mois !`);
        switchView(lastMainView);
    } else {
        alert('Aucune nouvelle garde à générer (déjà existantes ou aucun jour correspondant).');
    }
};

window.purgeTemplateSessions = function (templateId) {
    const t = templates.find(tp => tp.id === templateId);
    if (!t) return;

    if (!confirm('Voulez-vous vraiment supprimer toutes les gardes (passées et futures) correspondant à ce modèle ?')) return;

    const countBefore = sessions.length;
    sessions = sessions.filter(s => !(s.name === t.name && s.startTime === t.startTime && s.endTime === t.endTime));
    const deletedCount = countBefore - sessions.length;

    if (deletedCount > 0) {
        alert(`${deletedCount} garde(s) liée(s) à ce modèle ont été supprimées.`);
        saveData();
        updateDashboard();
        renderCalendar();
    } else {
        alert('Aucune garde correspondante trouvée.');
    }
};

// ─── Global edit helpers (called from inline onclick) ─────────────────────────
window.editSession = id => { const s = sessions.find(s => s.id === id); if (s) openModal(s); };
window.editTemplate = id => { const t = templates.find(t => t.id === id); if (t) openTemplateModal(t); };

// ─── Payslip ──────────────────────────────────────────────────────────────────
function renderPayslip() {
    payslipContent.innerHTML = '';
    const { year: selYear, month: selMonth } = selectedMonth;

    const monthSessions = sessions.filter(s => {
        const d = new Date(s.date);
        return d.getMonth() === selMonth && d.getFullYear() === selYear;
    });

    const selDate = new Date(selYear, selMonth, 1);
    const monthName = selDate.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const monthNameCap = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    if (monthSessions.length === 0) {
        payslipContent.innerHTML = `<div class="empty-state">Aucune donnée pour ${monthNameCap}.</div>`;
        return;
    }

    // Sort chronologically for the details view
    monthSessions.sort((a, b) => new Date(a.date) - new Date(b.date) || a.startTime.localeCompare(b.startTime));

    let tNormal = 0, tNight = 0, tKm = 0, tBonus = 0;
    let earnNormal = 0, earnNight = 0, earnKm = 0, earnTotalBrut = 0, earnTotalNet = 0;

    const detailsHTML = monthSessions.map(s => {
        const stats = calculateSessionEarnings(s);
        tNormal += stats.normalHours;
        tNight += stats.nightHours;
        tKm += s.km || 0;
        tBonus += s.bonus || 0;
        earnNormal += stats.normalEarnings;
        earnNight += stats.nightEarnings;
        earnKm += stats.kmEarnings;
        earnTotalBrut += stats.earningsBrut;
        earnTotalNet += stats.earningsNet;

        const dateObj = new Date(s.date);
        const dateStr = dateObj.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' });

        let tagHtml = '';
        if (s.multiChildren) tagHtml += '<span style="font-size:0.7rem;background:#FEF3C7;color:#92400E;padding:1px 6px;border-radius:8px;margin-left:4px;">4+</span>';
        if (stats.isSunday) tagHtml += '<span style="font-size:0.7rem;background:#DBEAFE;color:#1E40AF;padding:1px 6px;border-radius:8px;margin-left:4px;">Dim</span>';
        if (stats.isHoliday) tagHtml += '<span style="font-size:0.7rem;background:#FCE7F3;color:#9D174D;padding:1px 6px;border-radius:8px;margin-left:4px;">Férié</span>';

        return `
        <div style="border-bottom: 1px solid var(--border-color); padding: 12px 0; display:flex; justify-content:space-between; align-items: center;">
            <div>
                <strong style="color: var(--primary-dark);">${dateStr} - ${s.name}</strong>${tagHtml}<br>
                <span style="font-size:0.85rem;color:var(--text-muted);">${s.startTime}–${s.endTime} (${formatHours(stats.totalHours)}) — ${stats.baseRate.toFixed(2)}€/h${stats.surchargePercent > 0 ? ' +' + stats.surchargePercent + '%' : ''}</span>
            </div>
            <div style="text-align:right;">
                <div style="font-weight:600; font-size: 1.05rem;">${stats.earningsBrut.toFixed(2)}€</div>
                <div style="font-size:0.75rem;color:var(--text-muted);">net: ${stats.earningsNet.toFixed(2)}€</div>
            </div>
        </div>`;
    }).join('');

    payslipContent.innerHTML = `
        <h4 style="margin-bottom:16px; color:var(--primary-dark); text-transform:uppercase; letter-spacing:1px; font-size:0.85rem;">Récapitulatif — ${monthNameCap}</h4>
        
        <div style="display:grid; grid-template-columns: 1fr auto auto; gap: 8px 16px; margin-bottom: 32px; font-size: 0.95rem;">
            <div style="color:var(--text-muted);">Heures Normales</div>
            <div style="text-align:right; color:var(--text-muted);">${formatHours(tNormal)}</div>
            <div style="text-align:right;font-weight:600;">${earnNormal.toFixed(2)}€</div>
            
            <div style="color:var(--text-muted);">Heures de Nuit (${settings.nightStartHour}h-${settings.nightEndHour}h)</div>
            <div style="text-align:right; color:var(--text-muted);">${formatHours(tNight)}</div>
            <div style="text-align:right;font-weight:600;">${earnNight.toFixed(2)}€</div>
            
            <div style="color:var(--text-muted);">Indemnités Km</div>
            <div style="text-align:right; color:var(--text-muted);">${tKm}km x ${settings.kmRate}€</div>
            <div style="text-align:right;font-weight:600;">${earnKm.toFixed(2)}€</div>
            
            <div style="color:var(--text-muted);">Bonus cumulés</div>
            <div></div>
            <div style="text-align:right;font-weight:600;">${tBonus.toFixed(2)}€</div>
            
            <div style="grid-column: 1 / -1; height: 1px; background: var(--border-color); margin: 8px 0;"></div>
            
            <div style="font-weight:700; font-size:1.15rem; color:var(--text-main);">TOTAL BRUT</div>
            <div></div>
            <div style="text-align:right; font-weight:800; font-size:1.25rem; color:var(--secondary);">${earnTotalBrut.toFixed(2)}€</div>
            
            <div style="font-weight:700; font-size:1.15rem; color:var(--text-main);">TOTAL NET</div>
            <div style="text-align:right; color:var(--text-muted); font-size:0.8rem;">x ${settings.brutToNetRatio}</div>
            <div style="text-align:right; font-weight:800; font-size:1.25rem; color:var(--primary);">${earnTotalNet.toFixed(2)}€</div>
        </div>

        <h4 style="margin-bottom:12px; color:var(--primary-dark); text-transform:uppercase; letter-spacing:1px; font-size:0.85rem;">Détail par garde</h4>
        <div style="font-size: 0.9rem; background: var(--bg-color); border-radius: var(--radius-md); padding: 0 12px;">
            ${detailsHTML}
        </div>
    `;
}

// ─── Data Export & Import ─────────────────────────────────────────────────────
function exportData() {
    const dataObj = {
        sessions: sessions,
        settings: settings,
        templates: templates,
        exportDate: new Date().toISOString()
    };
    const dataStr = JSON.stringify(dataObj, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `babycalc_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();

    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function importData(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (event) {
        try {
            const importedData = JSON.parse(event.target.result);

            if (importedData.sessions && Array.isArray(importedData.sessions)) {
                if (confirm('Attention : Cette action remplacera toutes vos données actuelles. Voulez-vous continuer ?')) {
                    sessions = importedData.sessions;
                    if (importedData.settings) settings = importedData.settings;
                    if (importedData.templates && Array.isArray(importedData.templates)) templates = importedData.templates;

                    saveData();
                    updateDashboard();
                    renderCalendar();
                    switchView(lastMainView);
                    alert('Données restaurées avec succès !');
                }
            } else {
                alert('Le fichier sélectionné ne semble pas être une sauvegarde valide.');
            }
        } catch (error) {
            alert('Erreur lors de la lecture du fichier. Assurez-vous agit bien d un fichier JSON.');
            console.error(error);
        }
        e.target.value = '';
    };
    reader.readAsText(file);
}

// ─── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);
