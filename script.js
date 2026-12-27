        import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
        import { initializeAuth, signInAnonymously, indexedDBLocalPersistence, browserLocalPersistence, inMemoryPersistence } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
        import { getFirestore, doc, runTransaction, updateDoc, deleteDoc, collection, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
const firebaseConfig = {
  apiKey: "AIzaSyBhUfQbXroYXMdWlkBygnq2Uk-9ssI0OkE",
  authDomain: "ibsu-music.firebaseapp.com",
  projectId: "ibsu-music",
  storageBucket: "ibsu-music.firebasestorage.app",
  messagingSenderId: "1065268928291",
  appId: "1:1065268928291:web:e5fd22d47129ef38a1b696",
  measurementId: "G-941LG4P0S6"
};

        const PUSH_URL = 'https://ibsu-push.ilovebatsxx.workers.dev';
        const appId = 'ibsu-music-club';
const isConfigured = true;

        // Saved on this device
        function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
        function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
        const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

        // Global State
        const wideScreen = window.matchMedia('(min-width: 768px)');
        const HOURS = [13, 14, 15, 16, 17, 18, 19, 20, 21]; // 13:00-14:00 ... 21:00-22:00
        const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const WEEKS = 3;
        const isGone = () => false; // started hours stay on the calendar as Closed
        const notOver = (b) => !hasStarted(b.date, b.hour + 1);
        function weekTitle(dates, first) {
            const week = dates.filter(d => d >= first).slice(0, 7 - (first.getDay() + 6) % 7);
            const n = Math.floor(Math.round((week[0] - getTodayMidnight()) / 86400000 + (getTodayMidnight().getDay() + 6) % 7) / 7);
            const fmt = (d) => `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
            return `${['This week', 'Next week', 'Week 3', 'Week 4'][n]} · ${fmt(week[0])} – ${fmt(week[week.length - 1])}`;
        }
        const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const ADMIN_PIN = '171911';

        function getTodayMidnight() {
            const now = new Date();
            return new Date(now.getFullYear(), now.getMonth(), now.getDate());
        }

        let startDateOffsetDays = 0; // 0 = rolling window starts at TODAY
        let selectedMobileDateKey = '';

        let bookingsMap = {}; // keyed by "YYYY-MM-DD_HH"
        let isAdminUnlocked = load('ibsu_admin') === '1';
        let currentAdminTab = 'active';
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
        // Slot times are Tbilisi time (UTC+4), whatever the device's time zone
        function hasStarted(dateKey, hour) { return Date.now() >= Date.parse(`${dateKey}T${pad(hour)}:00:00+04:00`); }
        function closeSlot(btn, label) {
            btn.className = btn.className.replace('cursor-pointer', 'cursor-default') + 'closed-slot';
            btn.disabled = true;
            btn.innerHTML = label;
        }
        function personClass(b) {
            const key = String(b.contact || '').replace(/\D/g, '').slice(-9) || String(b.name || '').toLowerCase();
            let n = 0;
            for (const ch of key) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
            return `person h${HUES[n % HUES.length]} ${b.status === 'pending' ? 'border-dashed' : ''}`;
        }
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
            const total = WEEKS * 7 - (base.getDay() + 6) % 7;
            for (let i = 0; i < total; i++) {
                const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
                dates.push(d);
            }
            return dates;
        }

        // Initialize Firebase & Auth
        function setStatus(state) {
            const offline = state === 'offline';
            const color = { connecting: 'amber', online: 'emerald', offline: 'rose' }[state];
            document.getElementById('sync-dot').className = `w-2 h-2 rounded-full bg-${color}-400 inline-block`;
            document.getElementById('sync-status').textContent = state[0].toUpperCase() + state.slice(1);
            document.documentElement.classList.toggle('is-offline', offline);
        }
        window.addEventListener('offline', () => setStatus('offline'));
        window.addEventListener('online', () => {
            if (!bookingsCollectionRef) return location.reload();
            setStatus('connecting'); // the next server answer switches it to Online
        });

        async function initFirebase() {
            if (!isConfigured) bookingsMap = JSON.parse(load('ibsu_demo') || '{}');
            else try { bookingsMap = JSON.parse(load('ibsu_cache') || '{}'); } catch (e) {}
            renderAll();

            try {
                if (!isConfigured) {
                    setStatus(navigator.onLine ? 'online' : 'offline');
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


                // Subscribe to real-time updates
                onSnapshot(bookingsCollectionRef, { includeMetadataChanges: true }, (snapshot) => {
                    if (snapshot.metadata.fromCache) setStatus(navigator.onLine ? 'connecting' : 'offline');
                    else {
                        setStatus('online');
                    }
                    if (snapshot.metadata.fromCache && snapshot.empty) return; // keep the saved copy
                    const newMap = {};
                    let note = '';
                    let addedPending = [];

                    snapshot.docChanges().forEach((change) => {
                        const data = change.doc.data();
                        if (initialSnapshotLoaded && change.type === 'added' && data.status !== 'blocked' && !isMine({ ...data })) {
                            addedPending.push({ id: change.doc.id, ...data });
                        }
                    });

                    snapshot.forEach((docSnap) => {
                        const data = docSnap.data();
                        if (docSnap.id === 'announcement') { note = data.text || ''; return; }
                        // requests left over from the old approval system count as bookings
                        if (data.status === 'pending' && !hasStarted(data.date, data.hour)) data.status = 'approved';
                        newMap[docSnap.id] = { id: docSnap.id, ...data };
                    });

                    bookingsMap = newMap;
                    showAnnouncement(note);
                    if (!snapshot.metadata.fromCache) save('ibsu_announce', note);
                    if (!snapshot.metadata.fromCache) save('ibsu_cache', JSON.stringify(newMap));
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
                    setStatus('offline');
                });

            } catch (err) {
                console.error(err);
                setStatus('offline');
            }
        }

        const alertsOn = () => load('ibsu_alerts') === '1' && 'Notification' in window && Notification.permission === 'granted';
        const swReady = 'serviceWorker' in navigator ? navigator.serviceWorker.register('./sw.js').catch(() => null) : Promise.resolve(null);

        async function triggerBrowserNotification(req) {
            if (PUSH_URL || !isAdminUnlocked || !alertsOn()) return; // push covers it
            const title = 'IBSU Music Club: new request';
            const options = { body: `${req.name} requested ${req.date} at ${formatHourRange(req.hour)}` };
            try {
                const reg = await swReady;
                if (reg) await reg.showNotification(title, options); // required on Android
                else new Notification(title, options);
            } catch (e) { console.warn(e); }
        }

        function updateAlertLabel() {
            document.getElementById('notify-icon').src = alertsOn() ? './bell-on.png' : './bell.png';
        }

        async function subscribePush() {
            const reg = await swReady;
            await navigator.serviceWorker.ready;
            const key = await (await fetch(PUSH_URL + '/key')).json();
            const applicationServerKey = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
            return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey });
        }
        const canPush = () => !!PUSH_URL && 'Notification' in window && 'PushManager' in window;
        let pushReady = null;
        // Stores this phone's push address on the booking, so a cancellation can reach it
        async function attachPush(items) {
            const sub = await pushReady;
            if (!sub || !db) return;
            await Promise.all(items.map(x => updateDoc(slotRef(x.slotKey), { push: sub.toJSON() }))).catch(console.warn);
        }
        function tellBooker(booking, type) {
            if (!PUSH_URL || !booking?.push || isMine(booking)) return;
            const d = new Date(`${booking.date}T00:00:00`);
            const when = `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${rangeOf(booking)}`;
            return { push: booking.push, type, when };
        }
        function sendAnswer(msg) {
            if (!msg) return;
            fetch(PUSH_URL + '/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: ADMIN_PIN, ...msg }) }).catch(console.warn);
        }
        // Registers this admin phone with the Worker so alerts arrive with the site closed
        async function registerPush() {
            const sub = await subscribePush();
            const res = await fetch(PUSH_URL + '/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pin: ADMIN_PIN, endpoint: sub.endpoint })
            });
            if (!res.ok) throw new Error('Worker refused: ' + res.status);
        }

        window.toggleAlerts = async function() {
            if (!('Notification' in window)) {
                showToast('This browser can’t show alerts. Use Chrome, or on iPhone add the site to the Home Screen.', 'rose');
                return;
            }
            try {
                if (alertsOn()) {
                    save('ibsu_alerts', '0');
                    const sub = await (await swReady)?.pushManager?.getSubscription();
                    await sub?.unsubscribe();
                } else if (!isAdminUnlocked) {
                    showToast('Log in as admin first.', 'amber');
                } else if (await Notification.requestPermission() === 'granted') {
                    if (PUSH_URL) await registerPush();
                    save('ibsu_alerts', '1');
                    showToast('Alerts on.', 'emerald');
                } else {
                    showToast('Notifications are blocked in browser settings.', 'amber');
                }
            } catch (e) {
                showToast('Alerts failed: ' + e.message, 'rose');
            }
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
            let dates = getRollingDates();
            const first = dates[0];
            const last = dates[dates.length - 1];
            const rangeLabel = document.getElementById('current-range-label');
            if (rangeLabel) {
                const sameYear = first.getFullYear() === last.getFullYear();
                const startStr = `${MONTH_SHORT[first.getMonth()]} ${first.getDate()}${sameYear ? '' : ' ' + first.getFullYear()}`;
                const endStr = `${MONTH_SHORT[last.getMonth()]} ${last.getDate()}, ${last.getFullYear()}`;
                rangeLabel.textContent = `${startStr} – ${endStr}`;
            }

            dates = dates.filter(d => HOURS.some(x => !isGone(formatDateObjKey(d), x)));
            const dateKeys = dates.map(formatDateObjKey);
            if (!selectedMobileDateKey || !dateKeys.includes(selectedMobileDateKey)) {
                selectedMobileDateKey = dateKeys[0];
            }

            if (!isConfigured && Object.keys(bookingsMap).length + (load('ibsu_demo') ? 1 : 0)) save('ibsu_demo', JSON.stringify(bookingsMap));
            if (wideScreen.matches) renderDesktopGrid(dates);
            renderMine();
            if (!wideScreen.matches) renderMobileView(dates);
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
                const monthShort = MONTH_SHORT[dateObj.getMonth()];
                const d = dateObj.getDate();

                if (dateObj === dates[0] || dateObj.getDay() === 1) {
                    const gap = document.createElement('tr');
                    gap.innerHTML = `<td colspan="${HOURS.length + 1}" class="bg-studio-950 ${dateObj === dates[0] ? 'py-2' : 'pt-7 pb-2'}"><span class="sticky left-0 px-4 text-xs font-bold uppercase tracking-wider text-zinc-300">${weekTitle(dates, dateObj)}</span></td>`;
                    tbody.appendChild(gap);
                }

                const tr = document.createElement('tr');
                tr.className = 'hover:bg-studio-850/60 transition-colors';

                // Sticky Date Cell
                const tdDate = document.createElement('td');
                tdDate.className = `sticky left-0 z-10 px-4 py-2.5 border-r border-zinc-800 whitespace-nowrap bg-studio-900`;
                tdDate.innerHTML = `<div class="flex items-center tabular-nums"><span class="inline-block w-16 text-sm font-medium text-zinc-400">${monthShort} ${d},</span><span class="text-sm font-bold text-zinc-50">${WEEKDAYS[dateObj.getDay()]}</span></div>`;
                tr.appendChild(tdDate);

                // Hourly Slot Cells
                HOURS.forEach((h) => {
                    const slotKey = formatSlotKey(dateKey, h);
                    const booking = bookingsMap[slotKey];
                    const td = document.createElement('td');
                    td.className = 'p-1.5 border-l border-zinc-800/50';
                    if (isGone(dateKey, h)) { tr.appendChild(td); return; }
                    if (continuesBlock(dateKey, h)) return;
                    if (bookingsMap[formatSlotKey(dateKey, h)]?.status === 'blocked') td.colSpan = blockLength(dateKey, h);

                    const btn = document.createElement('button');
                    btn.className = 'w-full h-11 rounded-lg text-[11px] font-semibold px-1.5 flex flex-col items-center justify-center transition cursor-pointer disabled:cursor-default border ';

                                       if (!booking && hasStarted(dateKey, h)) {
                        closeSlot(btn, '<span>Closed</span>');
                    } else if (!booking) {
                        btn.className += 'open-slot';
                        btn.innerHTML = `<span>Open</span>`;
                        btn.onclick = () => openBookingModal(dateKey, h);
                    } else if (booking.status === 'blocked') {
                        blockedSlot(btn, `<span class="text-center">${esc(booking.name)}</span>`, booking);
                    } else if (booking.status === 'pending') {
                        btn.className += personClass(booking);
                        btn.innerHTML = `<span class="truncate max-w-full">${esc(booking.name)}</span><span class="text-[9px] opacity-80">Pending Approval</span>`;
                        if (canOpen(booking)) btn.onclick = () => openSlotInfo(booking);
                        else { btn.disabled = true; btn.classList.replace('cursor-pointer', 'cursor-default'); }
                    } else {
                        btn.className += personClass(booking);
                        btn.innerHTML = `<span class="truncate max-w-full font-bold">${esc(booking.name)}</span><span class="text-[9px] opacity-80">Booked</span>`;
                        if (canOpen(booking)) btn.onclick = () => openSlotInfo(booking);
                        else { btn.disabled = true; btn.classList.replace('cursor-pointer', 'cursor-default'); }
                    }


                    td.appendChild(btn);
                    tr.appendChild(td);
                });

                tbody.appendChild(tr);
            });
        }

        // Mobile Day-Picker & Slot View
        // Phone view: every day in one list, with a day bar that follows the scroll
        const stickyOffset = () => 64 + document.getElementById('mobile-day-bar').offsetHeight;

        function setActiveDay(key) {
            const strip = document.getElementById('mobile-day-strip');
            selectedMobileDateKey = key;
            strip.querySelectorAll('button').forEach((chip) => {
                const on = chip.dataset.day === key;
                chip.className = `shrink-0 w-24 py-2 rounded-xl border text-center cursor-pointer ${on ? 'bg-emerald-500 text-white border-emerald-400 font-bold' : 'bg-studio-900 text-zinc-300 border-zinc-800'}`;
                if (on) strip.scrollTo({ left: chip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' });
            });
        }

        window.addEventListener('scroll', () => {
            const sections = [...document.querySelectorAll('#mobile-slots-container section')];
            if (!sections.length || !sections[0].offsetParent) return;
            const current = sections.filter(x => x.getBoundingClientRect().top <= stickyOffset() + 24).pop() || sections[0];
            if (current.dataset.day !== selectedMobileDateKey) setActiveDay(current.dataset.day);
        }, { passive: true });

        function renderMobileView(dates) {
            const strip = document.getElementById('mobile-day-strip');
            const list = document.getElementById('mobile-slots-container');
            if (!strip || !list) return;

            const scroll = strip.scrollLeft;
            strip.innerHTML = '';
            list.innerHTML = '';

            dates.forEach((dateObj, index) => {
                const dateKey = formatDateObjKey(dateObj);
                const date = `${MONTH_SHORT[dateObj.getMonth()]} ${dateObj.getDate()}`;
                const day = WEEKDAYS[dateObj.getDay()];
                const newWeek = index === 0 || dateObj.getDay() === 1;

                const chip = document.createElement('button');
                chip.dataset.day = dateKey;
                chip.innerHTML = `<div class="text-[10px] opacity-80">${date}</div><div class="text-sm font-bold">${day}</div>`;
                if (newWeek && index) chip.style.marginLeft = '1.75rem';
                chip.onclick = () => {
                    const target = list.querySelector(`section[data-day="${dateKey}"]`);
                    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - stickyOffset() - 8, behavior: 'smooth' });
                };
                strip.appendChild(chip);

                if (newWeek) list.insertAdjacentHTML('beforeend', `<h2 class="pt-5 text-xs font-bold uppercase tracking-wider text-zinc-400">${weekTitle(dates, dateObj)}</h2>`);
                const section = document.createElement('section');
                section.dataset.day = dateKey;
                section.className = 'grid grid-cols-1 gap-2.5';
                section.innerHTML = `<h3 class="pt-2 text-base font-bold text-zinc-50">${date}, ${day}</h3>`;

                HOURS.forEach((h) => {
                    if (isGone(dateKey, h) || continuesBlock(dateKey, h)) return;
                    const booking = bookingsMap[formatSlotKey(dateKey, h)];
                    const btn = document.createElement('button');
                    btn.className = 'w-full px-4 py-3.5 rounded-xl border flex items-center justify-between cursor-pointer ';
                    const time = `<div class="font-semibold text-sm text-left">${formatHourRange(h)}</div>`;

                    if (!booking && hasStarted(dateKey, h)) {
                        closeSlot(btn, `${time}<span class="text-sm font-semibold">Closed</span>`);
                    } else if (!booking) {
                        btn.className += 'open-slot';
                        btn.innerHTML = `${time}<span class="text-sm font-semibold">Open</span>`;
                        btn.onclick = () => openBookingModal(dateKey, h);
                    } else if (booking.status === 'blocked') {
                        const n = blockLength(dateKey, h);
                        const whole = n === HOURS.filter(x => !hasStarted(dateKey, x) || bookingsMap[formatSlotKey(dateKey, x)]?.status === 'blocked').length;
                        const span = whole ? 'All day' : `${pad(h)}:00–${pad(h + n)}:00`;
                        blockedSlot(btn, `<div class="font-semibold text-sm">${span}</div><span class="text-sm font-semibold">${esc(booking.name)}</span>`, booking);
                    } else {
                        const pending = booking.status === 'pending';
                        btn.className += personClass(booking);
                        btn.innerHTML = `<div>${time}<div class="text-xs text-left">${esc(booking.name)}</div></div><span class="text-sm font-semibold">${pending ? 'Pending' : 'Booked'}</span>`;
                        if (canOpen(booking)) btn.onclick = () => openSlotInfo(booking);
                        else { btn.disabled = true; btn.classList.replace('cursor-pointer', 'cursor-default'); }
                    }
                    section.appendChild(btn);
                });
                list.appendChild(section);
            });

            strip.scrollLeft = scroll;
            setActiveDay(selectedMobileDateKey);
        }

        // Rolling Calendar Navigation
        // Booking Modal
               window.openBookingModal = function(dateKey, hour) {
            document.getElementById('booking-date').value = dateKey;
            document.getElementById('booking-hour').value = hour;
            document.getElementById('modal-slot-subtitle').textContent = `${dateKey} • ${formatHourRange(hour)}`;
            document.getElementById('booking-form').reset();
            document.getElementById('req-hours').innerHTML = [1, 2, 3].filter(n => HOURS.includes(hour + n - 1)).map((n) => {
                const taken = Array.from({ length: n }, (_, i) => bookingsMap[formatSlotKey(dateKey, hour + i)]).some(Boolean);
                return `<option value="${n}" ${taken ? 'data-taken' : ''}>${n} hour${n > 1 ? 's' : ''} (${pad(hour)}:00–${pad(hour + n)}:00)</option>`;
            }).join('');

            const savedProfile = getMemberProfile();
            if (savedProfile && savedProfile.name) {
                document.getElementById('req-name').value = savedProfile.name;
                if (savedProfile.contact) {
                    document.getElementById('req-contact').value = savedProfile.contact;
                }
            }

            const name = document.getElementById('req-name').value.trim();
            const phone = document.getElementById('req-contact').value.replace(/\D/g, '').slice(-9);
            document.getElementById('req-contact').value = phone;
            const known = !!name && phone.length === 9;
            document.getElementById('booking-as-name').textContent = `${name} · +995 ${phone}`;
            showFields(!known);
            const length = document.getElementById('req-hours');
            if (isAdminUnlocked) length.insertAdjacentHTML('afterbegin', '<option value="day">All day (block this date)</option>');
            length.value = '1';
            const button = document.getElementById('btn-submit-booking');
            const normal = button.dataset.label || (button.dataset.label = button.textContent);
            button.textContent = normal;
            ['req-name', 'req-contact'].forEach(id => document.getElementById(id).required = true);
            const nameInput = document.getElementById('req-name');
            const nameLabel = nameInput.closest('div').querySelector('label');
            const labelHtml = nameLabel.dataset.html || (nameLabel.dataset.html = nameLabel.innerHTML);
            nameLabel.innerHTML = labelHtml;
            const ownName = nameInput.value;
            length.onchange = () => {
                const day = length.value === 'day';
                nameInput.required = true;
                document.getElementById('req-contact').required = !day;
                nameInput.value = day ? '' : ownName;
                if (day) {
                    nameLabel.textContent = 'Name shown on the blocked day';
                    showFields(true);
                    document.getElementById('req-contact').closest('div').classList.add('hidden');
                } else {
                    nameLabel.innerHTML = labelHtml;
                    showFields(!known);
                }
                button.textContent = day ? 'Block whole day' : normal;
            };
            drawLengths();
            document.getElementById('booking-modal').classList.remove('hidden');
        };


        window.closeBookingModal = function() {
            document.getElementById('booking-modal').classList.add('hidden');
        };

        window.submitBooking = async function(e) {
            e.preventDefault();
            if (!navigator.onLine) return showToast('You’re offline. Connect to book.', 'rose');
            if (document.getElementById('req-hours').value === 'day') { await blockDay(); return; }

            const submitBtn = document.getElementById('btn-submit-booking');
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting…';

                       const date = document.getElementById('booking-date').value;
            const hour = Number(document.getElementById('booking-hour').value);
            const name = document.getElementById('req-name').value.trim();
            pushReady = canPush() && Notification.permission !== 'denied'
                ? Notification.requestPermission().then(p => p === 'granted' ? subscribePush() : null).catch(() => null)
                : null;
            const digits = document.getElementById('req-contact').value.replace(/\D/g, '');
            const contact = digits ? `+995 ${digits}` : '';
                        saveMemberProfile(name, contact);


            const slotKey = formatSlotKey(date, hour);

            const payload = {
                slotKey,
                date,
                hour,
                name,
                contact,
                status: 'approved',
                createdAt: new Date().toISOString()
            };
            const count = Number(document.getElementById('req-hours').value) || 1;
            const items = Array.from({ length: count }, (_, i) => ({ ...payload, hour: hour + i, slotKey: formatSlotKey(date, hour + i) }));
            const remember = () => save('ibsu_mine', JSON.stringify({ ...myRequests(), ...Object.fromEntries(items.map(x => [x.slotKey, x.createdAt])) }));

            try {
                if (digits.length !== 9) throw new Error('Enter the 9 digits after +995.');
                if (!name) throw new Error('Enter your name.');
                if (!load('ibsu_rules_ok') && !(await askRules())) return;
                if (hasStarted(date, hour)) { renderAll(); throw new Error('That slot has already started.'); }
                remember();
                if (db && currentUser) {
                    await runTransaction(db, async (tx) => {
                        for (const x of items) if ((await tx.get(slotRef(x.slotKey))).exists()) throw new Error('Someone just took one of those hours.');
                        items.forEach((x) => tx.set(slotRef(x.slotKey), { ...x, serverCreatedAt: serverTimestamp() }));
                    });
                    if (PUSH_URL) fetch(PUSH_URL + '/notify', { method: 'POST', keepalive: true }).catch(console.warn);
                } else if (!isConfigured) {
                    if (items.some(x => bookingsMap[x.slotKey])) throw new Error('Someone just took one of those hours.');
                    items.forEach((x) => { bookingsMap[x.slotKey] = { id: x.slotKey, ...x }; });
                    renderAll();
                    triggerBrowserNotification(payload);
                } else {
                    throw new Error('Not connected. Reload and try again.');
                }
                closeBookingModal();
                showSent();
                attachPush(items);
            } catch (err) {
                console.error("Failed to save booking:", err);
                showToast(err.message || 'Request failed.', 'rose');
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Send Request';
            }
        };

        // First request on this device: show the guidelines from rules.html and ask to agree
        async function askRules() {
            const res = await fetch('./rules.html', { cache: 'no-cache' }).catch(() => null);
            if (!res || !res.ok) throw new Error('Could not load the room rules. Please try again.');
            const page = new DOMParser().parseFromString(await res.text(), 'text/html');
            const lists = [...page.querySelectorAll('main ol')];
            const rules = lists.map((ol) => `<h3 class="font-bold text-zinc-50">${ol.closest('section').previousElementSibling.textContent}</h3><ol class="list-decimal pl-5 space-y-2">${ol.innerHTML}</ol>`).join('');

            return new Promise((resolve) => {
                const box = document.createElement('div');
                box.className = 'fixed inset-0 z-[55] flex items-center justify-center p-4 bg-black/75';
                box.innerHTML = `<div class="bg-studio-900 border border-zinc-700 rounded-2xl max-w-md w-full p-5 space-y-4">
                    <div class="overflow-y-auto space-y-3 text-sm text-zinc-300" style="max-height:55vh">${rules}</div>
                    <label class="flex items-center gap-3 text-sm font-semibold text-zinc-50 cursor-pointer"><input type="checkbox" class="w-5 h-5 shrink-0"> I understand and agree to these rules</label>
                    <div class="flex gap-2">
                        <button type="button" data-no class="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-studio-800 text-zinc-50 cursor-pointer">Cancel</button>
                        <button type="button" data-yes disabled class="flex-1 py-2.5 rounded-xl text-xs font-bold bg-emerald-500 text-white cursor-pointer disabled:opacity-40 disabled:cursor-default">Agree and send</button>
                    </div>
                </div>`;
                const yes = box.querySelector('[data-yes]');
                box.querySelector('input').onchange = (e) => { yes.disabled = !e.target.checked; };
                const done = (ok) => { box.remove(); if (ok) save('ibsu_rules_ok', '1'); resolve(ok); };
                yes.onclick = () => done(true);
                box.querySelector('[data-no]').onclick = () => done(false);
                document.body.appendChild(box);
            });
        }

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
            document.getElementById('info-time').textContent = `${booking.date} • ${rangeOf(booking)}`;
            document.getElementById('info-details').innerHTML = `
                <div><span class="text-zinc-500">Name / Band:</span> <span class="font-medium text-zinc-50">${esc(booking.name)}</span></div>
                ${isAdminUnlocked ? `<div><span class="text-zinc-500">Phone Number:</span> <span class="font-medium text-emerald-400">${esc(booking.contact)}</span></div>` : ''}
            `;
            const cancel = document.getElementById('info-cancel');
            cancel.classList.toggle('hidden', !isMine(booking));
            cancel.onclick = () => cancelMyRequest(booking);
            const admin = isAdminUnlocked;
            if (admin) cancel.classList.add('hidden');
            document.getElementById('info-admin').classList.toggle('hidden', !admin);
            document.getElementById('info-approve').onclick = async () => { await approveBooking(booking.slotKey); closeSlotInfo(); };
            document.getElementById('info-reject').onclick = async () => { await rejectOrCancelBooking(booking.slotKey); closeSlotInfo(); };
            document.getElementById('slot-info-modal').classList.remove('hidden');
        };


        window.closeSlotInfo = function() {
            document.getElementById('slot-info-modal').classList.add('hidden');
        };

        function groupOf(b) {
            return Object.values(bookingsMap).filter(x => x.date === b.date && x.createdAt === b.createdAt).sort((a, c) => a.hour - c.hour);
        }
        function rangeOf(b) {
            const g = groupOf(b);
            return g.length ? `${pad(g[0].hour)}:00–${pad(g[g.length - 1].hour + 1)}:00` : formatHourRange(b.hour);
        }
        const isFirst = (b) => groupOf(b)[0]?.slotKey === b.slotKey;
        const slotRef = (key) => doc(db, 'artifacts', appId, 'public', 'data', 'rehearsal_bookings', key);

        // Applies one change to every hour of a request: a patch, or null to delete
        async function changeGroup(booking, patch) {
            const keys = groupOf(booking).map(x => x.slotKey);
            if (!keys.length) throw new Error('This booking no longer exists.');
            if (db) {
                await runTransaction(db, async (tx) => {
                    const snaps = [];
                    for (const k of keys) snaps.push(await tx.get(slotRef(k)));
                    snaps.forEach((snap) => {
                        if (!snap.exists() || snap.data().createdAt !== booking.createdAt) throw new Error('This booking has changed. Try again.');
                        patch ? tx.update(snap.ref, patch) : tx.delete(snap.ref);
                    });
                });
            } else {
                keys.forEach((k) => { if (patch) Object.assign(bookingsMap[k], patch); else delete bookingsMap[k]; });
                save('ibsu_demo', JSON.stringify(bookingsMap));
                renderAll();
            }
        }

        function renderMine() {
            const list = document.getElementById('mine-list');
            if (!list) return;
            const items = Object.values(bookingsMap)
                .filter(b => isMine(b) && isFirst(b) && !hasStarted(b.date, b.hour))
                .sort((a, b) => a.slotKey.localeCompare(b.slotKey));
            list.innerHTML = items.length ? '' : '<p class="text-sm text-zinc-400">No upcoming bookings from this device.</p>';
            items.forEach((b) => {
                const d = new Date(`${b.date}T00:00:00`);
                const row = document.createElement('div');
                row.className = 'flex items-center justify-between gap-3 p-3 rounded-xl bg-studio-950 border border-zinc-800';
                row.innerHTML = `<div><div class="text-sm font-bold text-zinc-50">${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${WEEKDAYS[d.getDay()]}</div><div class="text-xs text-zinc-400">${rangeOf(b)} · Booked</div></div><div class="flex flex-col gap-1.5 shrink-0">
                    <button data-again class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-white cursor-pointer">Book again</button>
                    <button data-cal class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-studio-800 text-zinc-50 cursor-pointer">Add to calendar</button>
                    <button data-cancel class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white cursor-pointer">Cancel</button></div>`;
                row.querySelector('[data-cancel]').onclick = () => cancelMyRequest(b);
                row.querySelector('[data-again]').onclick = () => bookAgain(b);
                row.querySelector('[data-cal]').onclick = () => addToCalendar(b);
                list.appendChild(row);
            });
        }
        function showSent() {
            const box = document.createElement('div');
            box.className = 'fixed inset-0 z-[55] flex items-center justify-center p-4 bg-black/75';
            box.innerHTML = `<div class="bg-studio-900 border border-zinc-700 rounded-2xl max-w-sm w-full p-6 space-y-3 text-center">
                <h3 class="text-lg font-bold text-zinc-50">Booked!</h3>
                <p class="text-sm text-zinc-400">Your time is reserved.</p>
                <button data-mine class="w-full py-2.5 rounded-xl text-sm font-bold bg-emerald-500 text-white cursor-pointer">View my bookings</button>
                <button data-ok class="w-full py-2.5 rounded-xl text-sm font-semibold bg-studio-800 text-zinc-50 cursor-pointer">OK</button>
            </div>`;
            box.querySelector('[data-ok]').onclick = () => box.remove();
            box.querySelector('[data-mine]').onclick = () => { box.remove(); openMine(); };
            document.body.appendChild(box);
        }
        // Returning members see one line instead of the two fields
        function showFields(show) {
            ['req-name', 'req-contact'].forEach(id => document.getElementById(id).closest('div').classList.toggle('hidden', !show));
            document.getElementById('booking-as').classList.toggle('hidden', show);
        }
        window.blockDay = async function() {
            const date = document.getElementById('booking-date').value;
            const free = HOURS.filter(x => !bookingsMap[formatSlotKey(date, x)] && !hasStarted(date, x));
            const taken = HOURS.filter(x => bookingsMap[formatSlotKey(date, x)] && !hasStarted(date, x)).length;
            if (!confirm(`Block the whole day, ${date}?${taken ? ` ${taken} booked hour(s) stay as they are.` : ''}`)) return;
            const createdAt = new Date().toISOString();
            const name = document.getElementById('req-name').value.trim() || 'Blocked';
            const items = free.map(x => ({ slotKey: formatSlotKey(date, x), date, hour: x, name, contact: '', status: 'blocked', createdAt }));
            try {
                if (db) {
                    await runTransaction(db, async (tx) => {
                        for (const x of items) if ((await tx.get(slotRef(x.slotKey))).exists()) throw new Error('A slot was just taken. Try again.');
                        items.forEach(x => tx.set(slotRef(x.slotKey), x));
                    });
                } else {
                    items.forEach(x => { bookingsMap[x.slotKey] = { ...x, status: 'blocked' }; });
                    save('ibsu_demo', JSON.stringify(bookingsMap));
                    renderAll();
                }
                closeBookingModal();
                showToast('Day blocked.', 'emerald');
            } catch (e) {
                showToast(e.message, 'rose');
            }
        };
        // Consecutive blocked hours are drawn as one slot
        const sameBlock = (dateKey, a, b) => {
            const x = bookingsMap[formatSlotKey(dateKey, a)], y = bookingsMap[formatSlotKey(dateKey, b)];
            return x?.status === 'blocked' && y?.status === 'blocked' && x.createdAt === y.createdAt;
        };
        const continuesBlock = (dateKey, h) => sameBlock(dateKey, h - 1, h) && !isGone(dateKey, h - 1);
        const blockLength = (dateKey, h) => { let n = 1; while (sameBlock(dateKey, h, h + n)) n++; return n; };
        function blockedSlot(btn, label, booking) {
            closeSlot(btn, label);
            if (!isAdminUnlocked) return;
            btn.disabled = false;
            btn.classList.replace('cursor-default', 'cursor-pointer');
            btn.onclick = async () => {
                if (!confirm('Unblock these hours?')) return;
                try { await changeGroup(booking, null); } catch (e) { showToast(e.message, 'rose'); }
            };
        }
        // Collapsible "How long?" list (a native list can't explain why a choice is grey)
        function drawLengths() {
            const select = document.getElementById('req-hours');
            let ui = document.getElementById('len-ui');
            if (!ui) {
                ui = document.createElement('div');
                ui.id = 'len-ui';
                select.closest('label').after(ui);
                select.classList.add('hidden');
            }
            const row = 'w-full px-3 py-2.5 text-left text-sm cursor-pointer';
            ui.innerHTML = `<button type="button" class="${row} rounded-xl bg-studio-950 border border-zinc-700 text-zinc-50 flex justify-between"><span>${select.selectedOptions[0].textContent}</span><span>▾</span></button>
                <div class="hidden mt-1 rounded-xl bg-studio-950 border border-zinc-700 overflow-hidden">${[...select.options].map(o => `<button type="button" data-v="${o.value}" class="${row} ${o.hasAttribute('data-taken') ? 'text-zinc-600' : 'text-zinc-50'}">${o.textContent}</button>`).join('')}</div>`;
            const [toggle, panel] = ui.children;
            toggle.onclick = () => panel.classList.toggle('hidden');
            panel.querySelectorAll('button').forEach((item) => {
                item.onclick = () => {
                    if (select.querySelector(`option[value="${item.dataset.v}"]`).hasAttribute('data-taken')) return showToast('That time is already booked.', 'rose');
                    select.value = item.dataset.v;
                    select.onchange?.();
                    drawLengths();
                };
            });
        }
        // Same weekday and time, one week later
        function bookAgain(b) {
            const next = new Date(`${b.date}T00:00:00`);
            next.setDate(next.getDate() + 7);
            const key = formatDateObjKey(next), count = groupOf(b).length;
            if (!getRollingDates().some(d => formatDateObjKey(d) === key)) return showToast('Next week isn’t open yet.', 'amber');
            if (Array.from({ length: count }, (_, i) => bookingsMap[formatSlotKey(key, b.hour + i)]).some(Boolean)) return showToast('That time is already booked.', 'rose');
            document.getElementById('mine-modal').remove();
            openBookingModal(key, b.hour);
            document.getElementById('req-hours').value = String(count);
            drawLengths();
        }
        function addToCalendar(b) {
            const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
            const start = Date.parse(`${b.date}T${pad(b.hour)}:00:00+04:00`);
            const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IBSU Music Club//EN', 'BEGIN:VEVENT',
                `UID:${b.slotKey}-${start}@ibsu-music`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(start)}`,
                `DTEND:${stamp(start + groupOf(b).length * 3600000)}`, 'SUMMARY:Music room booking',
                'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', 'DESCRIPTION:Music room in 1 hour', 'END:VALARM',
                'END:VEVENT', 'END:VCALENDAR'];
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
            link.download = 'music-room.ics';
            link.click();
        }
        // ---- announcement line above the calendar ----
        function showAnnouncement(text) {
            const line = document.getElementById('announce');
            line.textContent = text;
            line.classList.toggle('hidden', !text);
            const input = document.getElementById('announce-input');
            if (document.activeElement !== input) input.value = text;
        }
        window.saveAnnouncement = async function() {
            const text = document.getElementById('announce-input').value.trim().slice(0, 140);
            try {
                if (db) {
                    // kept beside the bookings so the database rules don't need to change
                    await runTransaction(db, async (tx) => text ? tx.set(slotRef('announcement'), { status: 'blocked', text }) : tx.delete(slotRef('announcement')));
                } else { save('ibsu_announce', text); showAnnouncement(text); }
                showToast(text ? 'Announcement saved.' : 'Announcement removed.', 'emerald');
            } catch (e) { showToast(e.message, 'rose'); }
        };
        window.toggleNoShow = async function(key) {
            const b = bookingsMap[key];
            try { await changeGroup(b, { noShow: !b.noShow }); renderAdminList(); } catch (e) { showToast(e.message, 'rose'); }
        };
        window.openMine = function() {
            const box = document.createElement('div');
            box.id = 'mine-modal';
            box.className = 'fixed inset-0 z-[55] flex items-center justify-center p-4 bg-black/75';
            box.innerHTML = `<div class="bg-studio-900 border border-zinc-700 rounded-2xl max-w-md w-full p-5 space-y-3">
                <h3 class="font-bold text-zinc-50">My bookings</h3>
                <div id="mine-list" class="space-y-2 overflow-y-auto" style="max-height:60vh"></div>
                <button class="w-full py-2.5 rounded-xl text-xs font-semibold bg-studio-800 text-zinc-50 cursor-pointer" data-close>Close</button>
            </div>`;
            box.querySelector('[data-close]').onclick = () => box.remove();
            document.body.appendChild(box);
            renderMine();
        };

        const canOpen = (b) => isMine(b) || (isAdminUnlocked && b.status !== 'blocked');

        // Requests sent from this device
        function myRequests() { try { return JSON.parse(load('ibsu_mine')) || {}; } catch (e) { return {}; } }
        function isMine(b) { return myRequests()[b.slotKey] === b.createdAt; }

        window.cancelMyRequest = async function(booking) {
            if (!navigator.onLine) return showToast('You’re offline. Connect to cancel.', 'rose');
            if (!confirm(`Cancel your booking, ${rangeOf(booking)}?`)) return;
            try {
                const first = groupOf(booking)[0];
                if (first && hasStarted(first.date, first.hour)) throw new Error('This booking has already started.');
                const approved = first?.status === 'approved';
                await changeGroup(booking, null);
                if (approved && PUSH_URL && db) fetch(PUSH_URL + '/notify', { method: 'POST', keepalive: true }).catch(console.warn);
                showToast('Booking cancelled.', 'emerald');
            } catch (e) {
                showToast(e.message, 'rose');
            }
            closeSlotInfo();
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
            renderAll();
                document.getElementById('admin-pin-screen').classList.add('hidden');
                document.getElementById('admin-content').classList.remove('hidden');
                renderAdminList();
            } else {
                document.getElementById('admin-pin-error').classList.remove('hidden');
            }
        };

        window.setAdminTab = function(tab) {
            currentAdminTab = tab;
            for (const name of ['active', 'history']) {
                document.getElementById('tab-' + name).className = `flex-1 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${name === tab ? 'bg-emerald-500 text-white border-emerald-400' : 'bg-studio-800 text-zinc-400 border-zinc-700'}`;
            }
            renderAdminList();
        };

        function updatePendingBadges() {
            const all = Object.values(bookingsMap);
            const pendingCount = all.filter(b => b.status === 'pending' && isFirst(b) && groupOf(b).some(notOver)).length;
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
            // cancelled bookings are deleted, so everything here really was booked
            const all = Object.values(bookingsMap)
                .filter(b => b.status === 'approved' && isFirst(b))
                .sort((a, b) => a.slotKey.localeCompare(b.slotKey));
            const empty = (t) => `<div class="text-center py-12 text-xs text-zinc-500">${t}</div>`;
            const when = (b) => {
                const d = new Date(`${b.date}T00:00:00`);
                return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}, ${WEEKDAYS[d.getDay()]} · ${rangeOf(b)}`;
            };
            const card = 'p-4 rounded-xl bg-studio-950 border border-zinc-800';

            if (currentAdminTab === 'active') {
                const items = all.filter(b => groupOf(b).some(notOver));
                list.innerHTML = items.length ? items.map(b => `<div class="${card} space-y-2">
                    <div class="text-sm font-bold text-zinc-50">${esc(b.name)}</div>
                    <div class="text-xs font-semibold text-emerald-400">${when(b)}</div>
                    <div class="text-xs text-zinc-300">${esc(b.contact)}</div>
                    <button onclick="rejectOrCancelBooking('${b.slotKey}')" class="w-full py-2 rounded-lg text-xs font-semibold bg-rose-600 text-white cursor-pointer">Cancel booking</button>
                </div>`).join('') : empty('No active bookings.');
                return;
            }
            const people = new Map();
            all.forEach((b) => {
                const id = String(b.contact).replace(/\D/g, '').slice(-9);
                const p = people.get(id) || { items: [] };
                p.items.push(b);
                p.latest = !p.latest || b.createdAt > p.latest.createdAt ? b : p.latest;
                people.set(id, p);
            });
            const open = new Set([...list.querySelectorAll('[data-open]')].map(x => x.dataset.id));
            const sorted = [...people].sort((a, b) => a[1].latest.name.localeCompare(b[1].latest.name));
            list.innerHTML = sorted.length ? sorted.map(([id, p]) => `<div data-id="${id}" class="${card}" ${open.has(id) ? 'data-open' : ''}>
                <div class="flex justify-between gap-3 text-sm font-bold text-zinc-50"><span class="min-w-0 truncate">${esc(p.latest.name)}</span><span class="shrink-0 text-emerald-400">${p.items.some(x => x.noShow) ? `<span class="text-rose-400 mr-2">⚠ ${p.items.filter(x => x.noShow).length}</span>` : ''}${p.items.length}</span></div>
                <button type="button" aria-label="Show bookings" onclick="const c = this.parentElement; c.toggleAttribute('data-open'); this.nextElementSibling.classList.toggle('hidden'); this.textContent = c.hasAttribute('data-open') ? '▴' : '▾'" class="mt-1 px-2 -ml-2 text-lg leading-6 text-zinc-400 cursor-pointer">${open.has(id) ? '▴' : '▾'}</button>
                <div class="pt-2 space-y-1 text-xs text-zinc-300 ${open.has(id) ? '' : 'hidden'}"><div class="text-zinc-500">${esc(p.latest.contact)}</div>${p.items.slice().reverse().map(b => `<div class="flex justify-between items-center gap-2 py-0.5"><span>${when(b)}</span>${hasStarted(b.date, b.hour) ? `<button onclick="toggleNoShow('${b.slotKey}')" class="shrink-0 px-2 py-1 rounded-md border cursor-pointer ${b.noShow ? 'bg-rose-600 text-white border-rose-500' : 'border-zinc-700 text-zinc-400'}">No-show</button>` : ''}</div>`).join('')}</div>
            </div>`).join('') : empty('No bookings yet.');
        }

        window.approveBooking = async function(slotKey) {
            try {
                const msg = tellBooker(bookingsMap[slotKey], 'approved');
                await changeGroup(bookingsMap[slotKey], { status: 'approved' });
                sendAnswer(msg);
                showToast('Booking approved & locked!', 'emerald');
            } catch (e) {
                showToast(e.message, 'rose');
            }
        };

        window.rejectOrCancelBooking = async function(slotKey) {
            if (!confirm('Remove this booking and reopen the time?')) return;
            try {
                const msg = tellBooker(bookingsMap[slotKey], bookingsMap[slotKey]?.status === 'approved' ? 'cancelled' : 'rejected');
                await changeGroup(bookingsMap[slotKey], null);
                sendAnswer(msg);
                showToast('Time reopened for members.', 'amber');
            } catch (e) {
                showToast(e.message, 'rose');
            }
        };

        // Start App
        wideScreen.addEventListener('change', () => renderAll());
        updateThemeIcon();
        updateAlertLabel();
        showAnnouncement(load('ibsu_announce') || '');
        initFirebase();
        setInterval(renderAll, 60000);
        (function onTheHour() {
            setTimeout(() => { renderAll(); onTheHour(); }, 3600000 - (Date.now() % 3600000) + 50);
        })();
        document.addEventListener('visibilitychange', () => { if (!document.hidden) renderAll(); });
        window.addEventListener('pageshow', renderAll); // closes past hours, rolls over at midnight
    