        import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
        import { initializeAuth, signInAnonymously, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
        import { getFirestore, doc, runTransaction, updateDoc, deleteDoc, collection, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
    import { initializeApp } from "firebase/app";
    import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyBhUfQbXroYXMdWlkBygnq2Uk-9ssI0OkE",
  authDomain: "ibsu-music.firebaseapp.com",
  projectId: "ibsu-music",
  storageBucket: "ibsu-music.firebasestorage.app",
  messagingSenderId: "1065268928291",
  appId: "1:1065268928291:web:e5fd22d47129ef38a1b696",
  measurementId: "G-941LG4P0S6"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
        // Saved on this device
        function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
        function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
        const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

        // Global State
        const HOURS = [13, 14, 15, 16, 17, 18, 19, 20, 21]; // 13:00-14:00 ... 21:00-22:00
        const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const ADMIN_PIN = '171911';
        const VISIBLE_DAYS = 30;

        function getTodayMidnight() {
            const now = new Date();
            return new Date(now.getFullYear(), now.getMonth(), now.getDate());
        }

        let startDateOffsetDays = 0; // 0 = rolling window starts at TODAY
        let selectedMobileDateKey = '';

        let bookingsMap = {}; // keyed by "YYYY-MM-DD_HH"
        let isAdminUnlocked = load('ibsu_admin') === '1';
        let currentAdminTab = 'pending';
        let initialSnapshotLoaded = false;

        let db = null;
        let auth = null;
        let currentUser = null;
        let bookingsCollectionRef = null;

        // Formatting helpers
        function pad(n) { return String(n).padStart(2, '0'); }
        function formatDateKey(y, m, d) { return `${y}-${pad(m + 1)}-${pad(d)}`; }
        function formatDateObjKey(dateObj) { return formatDateKey(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()); }
        function formatSlotKey(dateKey, hour) { return `${dateKey}_${pad(hour)}`; }
        function formatHourRange(hour) { return `${pad(hour)}:00–${pad(hour + 1)}:00`; }
        function getTodayKey() { return formatDateObjKey(getTodayMidnight()); }
        const HUES = [0, 28, 50, 85, 140, 172, 195, 215, 240, 270, 300, 330];
        function personClass(b) {
            const key = String(b.contact || '').replace(/\D/g, '').slice(-9) || String(b.name || '').toLowerCase();
            let n = 0;
            for (const ch of key) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
            return `person h${HUES[n % HUES.length]} ${b.status === 'pending' ? 'border-dashed' : ''}`;
        }
        function isPast(dateKey, hour) { return new Date(`${dateKey}T${pad(hour)}:00:00`) <= new Date(); }
        const MEMBER_PROFILE_KEY = 'ibsu_member_profile';

        function saveMemberProfile(name, contact) {
            try {
                localStorage.setItem(MEMBER_PROFILE_KEY, JSON.stringify({
                    name: (name || '').trim(),
                    contact: (contact || '').trim()
                }));
            } catch (e) {}
        }

        function getMemberProfile() {
            try {
                const raw = localStorage.getItem(MEMBER_PROFILE_KEY);
                return raw ? JSON.parse(raw) : null;
            } catch (e) {
                return null;
            }
        }


        function getRollingDates() {
            const base = getTodayMidnight();
            base.setDate(base.getDate() + startDateOffsetDays);
            const dates = [];
            for (let i = 0; i < VISIBLE_DAYS; i++) {
                const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
                dates.push(d);
            }
            return dates;
        }

        // Initialize Firebase & Auth
        async function initFirebase() {
            const syncDot = document.getElementById('sync-dot');
            const syncStatus = document.getElementById('sync-status');
            if (!isConfigured) bookingsMap = JSON.parse(load('ibsu_demo') || '{}');
            renderAll();

            try {
                if (!isConfigured) {
                    syncStatus.textContent = 'Demo mode: saved on this device only';
                    renderAll();
                    return;
                }
                const app = initializeApp(firebaseConfig);
                db = getFirestore(app);
                // fallbacks for in-app browsers such as Instagram
                auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence] });
                currentUser = (await signInAnonymously(auth)).user;

                // Rule 1 Strict Path for public collaborative schedule
                bookingsCollectionRef = collection(db, 'artifacts', appId, 'public', 'data', 'rehearsal_bookings');

                syncDot.className = 'w-2 h-2 rounded-full bg-emerald-400 inline-block';
                syncStatus.textContent = 'Live Studio Sync';

                // Subscribe to real-time updates
                onSnapshot(bookingsCollectionRef, (snapshot) => {
                    const newMap = {};
                    let addedPending = [];

                    snapshot.docChanges().forEach((change) => {
                        const data = change.doc.data();
                        if (initialSnapshotLoaded && change.type === 'added' && data.status === 'pending') {
                            addedPending.push({ id: change.doc.id, ...data });
                        }
                    });

                    snapshot.forEach((docSnap) => {
                        newMap[docSnap.id] = { id: docSnap.id, ...docSnap.data() };
                    });

                    bookingsMap = newMap;
                    renderAll();

                    if (initialSnapshotLoaded && addedPending.length > 0) {
                        addedPending.forEach((req) => {
                            showToast(`New request: ${req.name} (${req.date} ${pad(req.hour)}:00)`, 'amber');
                            triggerBrowserNotification(req);
                        });
                    }
                    initialSnapshotLoaded = true;
                }, (error) => {
                    console.error("Firestore subscription error:", error);
                    syncDot.className = 'w-2 h-2 rounded-full bg-rose-400 inline-block';
                    syncStatus.textContent = 'Sync error — retry later';
                });

            } catch (err) {
                console.error(err);
                syncDot.className = 'w-2 h-2 rounded-full bg-rose-400 inline-block';
                syncStatus.textContent = 'Offline: reload to retry';
            }
        }

        const alertsOn = () => load('ibsu_alerts') === '1' && 'Notification' in window && Notification.permission === 'granted';
        const swReady = 'serviceWorker' in navigator ? navigator.serviceWorker.register('./sw.js').catch(() => null) : Promise.resolve(null);

        async function triggerBrowserNotification(req) {
            if (!isAdminUnlocked || !alertsOn()) return;
            const title = 'IBSU Music Club: new request';
            const options = { body: `${req.name} requested ${req.date} at ${formatHourRange(req.hour)}` };
            try {
                const reg = await swReady;
                if (reg) await reg.showNotification(title, options); // required on Android
                else new Notification(title, options);
            } catch (e) { console.warn(e); }
        }

        function updateAlertLabel() {
            document.getElementById('notify-label').textContent = alertsOn() ? 'Alerts On' : 'Alerts Off';
        }

        window.toggleAlerts = async function() {
            if (!('Notification' in window)) {
                showToast('This browser can’t show alerts. Open the site in Chrome or Safari.', 'rose');
                return;
            }
            if (alertsOn()) save('ibsu_alerts', '0');
            else if (await Notification.requestPermission() === 'granted') save('ibsu_alerts', '1');
            else showToast('Notifications are blocked in browser settings.', 'amber');
            updateAlertLabel();
        };

        window.toggleTheme = function() {
            const light = !document.documentElement.classList.contains('light');
            document.documentElement.className = light ? 'light' : 'dark';
            save('ibsu_theme', light ? 'light' : 'dark');
            updateThemeIcon();
        };
        function updateThemeIcon() {
            document.getElementById('theme-icon').src = document.documentElement.classList.contains('light') ? './moon.png' : './sun.png';
        }

        // Toast Helper
        function showToast(message, color = 'emerald') {
            const container = document.getElementById('toast-container');
            const colors = {
                emerald: 'bg-studio-900 border-emerald-500/50 text-emerald-200',
                amber: 'bg-studio-900 border-amber-500/50 text-amber-200',
                rose: 'bg-studio-900 border-rose-500/50 text-rose-200',
            };
            const el = document.createElement('div');
            el.className = `pointer-events-auto px-4 py-3 rounded-xl border shadow-xl text-xs font-medium flex items-center gap-2 transition-all duration-300 ${colors[color] || colors.emerald}`;
            el.textContent = message;
            container.appendChild(el);
            setTimeout(() => {
                el.style.opacity = '0';
                setTimeout(() => el.remove(), 300);
            }, 4000);
        }

        // Render Everything
        function renderAll() {
            const dates = getRollingDates();
            const first = dates[0];
            const last = dates[dates.length - 1];
            const rangeLabel = document.getElementById('current-range-label');
            if (rangeLabel) {
                const sameYear = first.getFullYear() === last.getFullYear();
                const startStr = `${MONTH_SHORT[first.getMonth()]} ${first.getDate()}${sameYear ? '' : ' ' + first.getFullYear()}`;
                const endStr = `${MONTH_SHORT[last.getMonth()]} ${last.getDate()}, ${last.getFullYear()}`;
                rangeLabel.textContent = `${startStr} – ${endStr}`;
            }

            const dateKeys = dates.map(formatDateObjKey);
            if (!selectedMobileDateKey || !dateKeys.includes(selectedMobileDateKey)) {
                selectedMobileDateKey = dateKeys[0];
            }

            if (!isConfigured && Object.keys(bookingsMap).length + (load('ibsu_demo') ? 1 : 0)) save('ibsu_demo', JSON.stringify(bookingsMap));
            renderDesktopGrid(dates);
            renderMobileView(dates);
            updatePendingBadges();
            if (isAdminUnlocked) renderAdminList();
        }

        // Desktop Rolling 30-Day Grid
        function renderDesktopGrid(dates) {
            const headerRow = document.getElementById('grid-header-row');
            const tbody = document.getElementById('grid-body');
            if (!headerRow || !tbody) return;

            // Build Hour Headers once
            if (headerRow.children.length === 1) {
                HOURS.forEach((h) => {
                    const th = document.createElement('th');
                    th.className = 'px-2 py-3 text-center text-[11px] font-semibold text-zinc-400 border-l border-zinc-800/70 min-w-[100px]';
                    th.textContent = formatHourRange(h);
                    headerRow.appendChild(th);
                });
            }

            tbody.innerHTML = '';
            const todayKey = getTodayKey();

            dates.forEach((dateObj) => {
                const dateKey = formatDateObjKey(dateObj);
                const dayName = DAY_NAMES[dateObj.getDay()];
                const monthShort = MONTH_SHORT[dateObj.getMonth()];
                const d = dateObj.getDate();
                const isToday = dateKey === todayKey;

                const tr = document.createElement('tr');
                tr.className = isToday ? 'bg-emerald-500/5' : 'hover:bg-studio-850/60 transition-colors';

                // Sticky Date Cell
                const tdDate = document.createElement('td');
                tdDate.className = `sticky left-0 z-10 px-4 py-2.5 border-r border-zinc-800 whitespace-nowrap ${isToday ? 'bg-studio-900 border-l-4 border-l-emerald-500' : 'bg-studio-900'}`;
                tdDate.innerHTML = `
                    <div class="flex items-center justify-between gap-2">
                        <div>
                            <span class="text-xs font-medium text-zinc-400">${dayName},</span>
                            <span class="text-sm font-bold ${isToday ? 'text-emerald-400' : 'text-zinc-50'} ml-1">${monthShort} ${pad(d)}</span>
                        </div>
                        ${isToday ? '<span class="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400">Today</span>' : ''}
                    </div>
                `;
                tr.appendChild(tdDate);

                // Hourly Slot Cells
                HOURS.forEach((h) => {
                    const slotKey = formatSlotKey(dateKey, h);
                    const booking = bookingsMap[slotKey];
                    const td = document.createElement('td');
                    td.className = 'p-1.5 border-l border-zinc-800/50';

                    const btn = document.createElement('button');
                    btn.className = 'w-full h-11 rounded-lg text-[11px] font-semibold px-1.5 flex flex-col items-center justify-center transition cursor-pointer border ';

                                       if (!booking) {
                        btn.className += 'bg-emerald-500/10 hover:bg-emerald-500/25 text-emerald-400 border-emerald-500/25 hover:border-emerald-400/60';
                        btn.innerHTML = `<span>Open</span>`;
                        btn.onclick = () => openBookingModal(dateKey, h);
                        if (isPast(dateKey, h)) { btn.disabled = true; btn.style.opacity = .35; btn.innerHTML = `<span>${formatHourRange(h)} past</span>`; }
                    } else if (booking.status === 'pending') {
                        btn.className += personClass(booking);
                        btn.innerHTML = `<span class="truncate max-w-full">${esc(booking.name)}</span><span class="text-[9px] opacity-80">Pending Approval</span>`;
                        btn.onclick = () => openSlotInfo(booking);
                    } else {
                        btn.className += personClass(booking);
                        btn.innerHTML = `<span class="truncate max-w-full font-bold">${esc(booking.name)}</span><span class="text-[9px] opacity-80">Booked</span>`;
                        btn.onclick = () => openSlotInfo(booking);
                    }


                    td.appendChild(btn);
                    tr.appendChild(td);
                });

                tbody.appendChild(tr);
            });
        }

        // Mobile Day-Picker & Slot View
        function renderMobileView(dates) {
            const strip = document.getElementById('mobile-day-strip');
            const slotsContainer = document.getElementById('mobile-slots-container');
            const label = document.getElementById('mobile-selected-date-label');
            if (!strip || !slotsContainer) return;

            const scroll = strip.scrollLeft;
            strip.innerHTML = '';
            const todayKey = getTodayKey();

            dates.forEach((dateObj) => {
                const dateKey = formatDateObjKey(dateObj);
                const d = dateObj.getDate();
                const monthShort = MONTH_SHORT[dateObj.getMonth()];
                const isSelected = dateKey === selectedMobileDateKey;
                const isToday = dateKey === todayKey;

                const btn = document.createElement('button');
                btn.className = `snap-start shrink-0 w-16 py-2 rounded-xl border text-center transition cursor-pointer ${
                    isSelected
                        ? 'bg-emerald-500 text-emerald-950 border-emerald-400 font-bold shadow-lg shadow-emerald-950/50'
                        : isToday
                            ? 'bg-studio-800 text-emerald-400 border-emerald-500/50'
                            : 'bg-studio-900 text-zinc-300 border-zinc-800'
                }`;
                btn.innerHTML = `<div class="text-[10px] uppercase opacity-80">${DAY_NAMES[dateObj.getDay()]}</div><div class="text-sm font-bold">${monthShort} ${pad(d)}</div>`;
                btn.onclick = () => {
                    selectedMobileDateKey = dateKey;
                    renderMobileView(dates);
                };
                strip.appendChild(btn);
            });

            strip.scrollLeft = scroll;
            const selDateKey = selectedMobileDateKey;
            label.textContent = selDateKey + (selDateKey === todayKey ? ' (Today)' : '');

            slotsContainer.innerHTML = '';
            HOURS.forEach((h) => {
                const slotKey = formatSlotKey(selDateKey, h);
                const booking = bookingsMap[slotKey];

                const btn = document.createElement('button');
                btn.className = 'w-full px-4 py-3.5 rounded-xl border flex items-center justify-between transition cursor-pointer ';

                                if (!booking) {
                    btn.className += 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20';
                    btn.innerHTML = `<span class="font-semibold text-sm">${formatHourRange(h)}</span><span class="text-xs font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/20">Open • Book</span>`;
                    btn.onclick = () => openBookingModal(selDateKey, h);
                        if (isPast(selDateKey, h)) { btn.disabled = true; btn.style.opacity = .35; btn.innerHTML = `<span>${formatHourRange(h)} past</span>`; }
                } else if (booking.status === 'pending') {
                    btn.className += personClass(booking);
                    btn.innerHTML = `<div><div class="font-semibold text-sm text-left">${formatHourRange(h)}</div><div class="text-xs opacity-80 text-left">${esc(booking.name)}</div></div><span class="text-xs font-bold uppercase px-2 py-0.5 rounded bg-amber-500/25">Pending Approval</span>`;
                    btn.onclick = () => openSlotInfo(booking);
                } else {
                    btn.className += personClass(booking);

                    btn.innerHTML = `<div><div class="font-semibold text-sm text-left">${formatHourRange(h)}</div><div class="text-xs opacity-90 text-left font-semibold">${esc(booking.name)}</div></div><span class="text-xs font-bold uppercase px-2 py-0.5 rounded bg-black/25">Booked</span>`;
                    btn.onclick = () => openSlotInfo(booking);
                }


                slotsContainer.appendChild(btn);
            });
        }

        // Rolling Calendar Navigation
        window.shiftDays = function(delta) {
            startDateOffsetDays += delta;
            renderAll();
        };

        window.jumpToToday = function() {
            startDateOffsetDays = 0;
            selectedMobileDateKey = getTodayKey();
            renderAll();
        };

        // Booking Modal
               window.openBookingModal = function(dateKey, hour) {
            document.getElementById('booking-date').value = dateKey;
            document.getElementById('booking-hour').value = hour;
            document.getElementById('modal-slot-subtitle').textContent = `${dateKey} • ${formatHourRange(hour)}`;
            document.getElementById('booking-form').reset();

            const savedProfile = getMemberProfile();
            if (savedProfile && savedProfile.name) {
                document.getElementById('req-name').value = savedProfile.name;
                if (savedProfile.contact) {
                    document.getElementById('req-contact').value = savedProfile.contact;
                }
            }

            document.getElementById('booking-modal').classList.remove('hidden');
        };


        window.closeBookingModal = function() {
            document.getElementById('booking-modal').classList.add('hidden');
        };

        window.submitBooking = async function(e) {
            e.preventDefault();
            const submitBtn = document.getElementById('btn-submit-booking');
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting…';

                       const date = document.getElementById('booking-date').value;
            const hour = Number(document.getElementById('booking-hour').value);
            const name = document.getElementById('req-name').value.trim();
            const contact = document.getElementById('req-contact').value.trim();
                        saveMemberProfile(name, contact);


            const slotKey = formatSlotKey(date, hour);

            const payload = {
                slotKey,
                date,
                hour,
                name,
                contact,
                status: 'pending',
                createdAt: new Date().toISOString()
            };

            try {
                if (contact.replace(/\D/g, '').length < 9) throw new Error('Enter a full phone number.');
                if (!name) throw new Error('Enter your name.');
                if (isPast(date, hour)) throw new Error('That hour has already started.');
                if (db && currentUser) {
                    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'rehearsal_bookings', slotKey);
                    await runTransaction(db, async (tx) => {
                        if ((await tx.get(docRef)).exists()) throw new Error('Someone just took that slot.');
                        tx.set(docRef, { ...payload, serverCreatedAt: serverTimestamp() });
                    });
                } else if (!isConfigured) {
                    if (bookingsMap[slotKey]) throw new Error('Someone just took that slot.');
                    bookingsMap[slotKey] = { id: slotKey, ...payload };
                    renderAll();
                    triggerBrowserNotification(payload);
                } else {
                    throw new Error('Not connected. Reload and try again.');
                }
                closeBookingModal();
                showToast('Request submitted! Waiting for president approval.', 'amber');
            } catch (err) {
                console.error("Failed to save booking:", err);
                showToast(err.message || 'Request failed.', 'rose');
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Send Request';
            }
        };

        // Slot Info Modal
               window.openSlotInfo = function(booking) {
            const badge = document.getElementById('info-status-badge');
            if (booking.status === 'pending') {
                badge.className = 'inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide mb-2 bg-amber-500/20 text-amber-300 border border-amber-500/40';
                badge.textContent = 'Pending Approval';
            } else {
                badge.className = `inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide mb-2 border ${personClass(booking)}`;
                badge.textContent = 'Approved & Locked';
            }

            document.getElementById('info-title').textContent = booking.name;
            document.getElementById('info-time').textContent = `${booking.date} • ${formatHourRange(booking.hour)}`;
            document.getElementById('info-details').innerHTML = `
                <div><span class="text-zinc-500">Name / Band:</span> <span class="font-medium text-zinc-50">${esc(booking.name)}</span></div>
                ${isAdminUnlocked ? `<div><span class="text-zinc-500">Phone Number:</span> <span class="font-medium text-emerald-400">${esc(booking.contact)}</span></div>` : ''}
            `;
            document.getElementById('slot-info-modal').classList.remove('hidden');
        };


        window.closeSlotInfo = function() {
            document.getElementById('slot-info-modal').classList.add('hidden');
        };

        // Admin Panel
        window.openAdminModal = function() {
            document.getElementById('admin-overlay').classList.remove('hidden');
            if (isAdminUnlocked) {
                document.getElementById('admin-pin-screen').classList.add('hidden');
                document.getElementById('admin-content').classList.remove('hidden');
                renderAdminList();
            } else {
                document.getElementById('admin-pin-screen').classList.remove('hidden');
                document.getElementById('admin-content').classList.add('hidden');
                document.getElementById('admin-pin-input').value = '';
                document.getElementById('admin-pin-error').classList.add('hidden');
            }
        };

        window.closeAdminModal = function() {
            document.getElementById('admin-overlay').classList.add('hidden');
        };

        window.verifyAdminPin = function(e) {
            e.preventDefault();
            const val = document.getElementById('admin-pin-input').value.trim();
            if (val === ADMIN_PIN) {
                isAdminUnlocked = true;
                save('ibsu_admin', '1');
                document.getElementById('admin-pin-screen').classList.add('hidden');
                document.getElementById('admin-content').classList.remove('hidden');
                renderAdminList();
            } else {
                document.getElementById('admin-pin-error').classList.remove('hidden');
            }
        };

        window.lockAdmin = function() {
            isAdminUnlocked = false;
            save('ibsu_admin', '0');
            closeAdminModal();
        };

        window.setAdminTab = function(tab) {
            currentAdminTab = tab;
            const tabPending = document.getElementById('tab-pending');
            const tabApproved = document.getElementById('tab-approved');
            if (tab === 'pending') {
                tabPending.className = 'flex-1 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-pointer';
                tabApproved.className = 'flex-1 py-1.5 rounded-lg text-xs font-semibold bg-studio-800 text-zinc-400 border border-zinc-700 hover:text-zinc-200 cursor-pointer';
            } else {
                tabApproved.className = 'flex-1 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 cursor-pointer';
                tabPending.className = 'flex-1 py-1.5 rounded-lg text-xs font-semibold bg-studio-800 text-zinc-400 border border-zinc-700 hover:text-zinc-200 cursor-pointer';
            }
            renderAdminList();
        };

        function updatePendingBadges() {
            const all = Object.values(bookingsMap);
            const pendingCount = all.filter(b => b.status === 'pending').length;
            const approvedCount = all.filter(b => b.status === 'approved').length;

            const badge = document.getElementById('pending-badge');
            badge.textContent = pendingCount;
            if (pendingCount > 0) {
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }

            const tabP = document.getElementById('count-pending-tab');
            const tabA = document.getElementById('count-approved-tab');
            if (tabP) tabP.textContent = pendingCount;
            if (tabA) tabA.textContent = approvedCount;
        }

        function renderAdminList() {
            const list = document.getElementById('admin-requests-list');
            if (!list) return;

            const items = Object.values(bookingsMap)
                .filter(b => b.status === currentAdminTab)
                .sort((a, b) => (a.date + pad(a.hour)).localeCompare(b.date + pad(b.hour)));

            if (items.length === 0) {
                list.innerHTML = `<div class="text-center py-12 text-xs text-zinc-500">No ${currentAdminTab} bookings right now.</div>`;
                return;
            }

            list.innerHTML = '';
            items.forEach((b) => {
                const card = document.createElement('div');
                card.className = `p-4 rounded-xl border space-y-2.5 ${personClass(b)}`;
                                card.innerHTML = `
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <div class="text-sm font-bold text-zinc-50">${esc(b.name)}</div>
                            <div class="text-xs font-semibold text-emerald-400">${b.date} • ${formatHourRange(b.hour)}</div>
                        </div>
                        <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${b.status === 'pending' ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300'}">${b.status}</span>
                    </div>
                    <div class="text-xs text-zinc-300 space-y-1">
                        <div><span class="text-zinc-500">Phone:</span> ${esc(b.contact)}</div>
                    </div>
                    <div class="pt-1 flex items-center gap-2">
                        ${b.status === 'pending' ? `
                            <button onclick="approveBooking('${b.slotKey || b.id}')" class="flex-1 py-2 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-emerald-950 transition cursor-pointer">
                                Approve
                            </button>
                        ` : ''}
                        <button onclick="rejectOrCancelBooking('${b.slotKey || b.id}')" class="flex-1 py-2 rounded-lg text-xs font-bold bg-studio-800 hover:bg-rose-500/20 text-rose-400 border border-zinc-700 hover:border-rose-500/50 transition cursor-pointer">
                            ${b.status === 'pending' ? 'Reject' : 'Cancel Slot'}
                        </button>
                    </div>
                `;

                list.appendChild(card);
            });
        }

        window.approveBooking = async function(slotKey) {
            try {
                if (db && currentUser) {
                    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'rehearsal_bookings', slotKey);
                    await updateDoc(docRef, { status: 'approved' });
                } else if (bookingsMap[slotKey]) {
                    bookingsMap[slotKey].status = 'approved';
                    renderAll();
                }
                showToast('Booking approved & locked!', 'emerald');
            } catch (err) {
                console.error("Approve failed:", err);
                showToast('Failed to approve booking.', 'rose');
            }
        };

        window.rejectOrCancelBooking = async function(slotKey) {
            if (!confirm('Remove this booking and reopen the slot?')) return;
            try {
                if (db && currentUser) {
                    const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'rehearsal_bookings', slotKey);
                    await deleteDoc(docRef);
                } else {
                    delete bookingsMap[slotKey];
                    renderAll();
                }
                showToast('Slot reopened for members.', 'amber');
            } catch (err) {
                console.error("Delete failed:", err);
                showToast('Failed to update slot.', 'rose');
            }
        };

        // Start App
        updateThemeIcon();
        updateAlertLabel();
        initFirebase();
        setInterval(renderAll, 60000); // closes past hours, rolls over at midnight
    