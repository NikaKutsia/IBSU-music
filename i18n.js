// Georgian translation. English stays in the pages; this swaps the text when ქართული is chosen.
(function () {
    let lang = 'en';
    try { lang = localStorage.getItem('ibsu_lang') || 'en'; } catch (e) {}
    window.toggleLang = function () {
        try { localStorage.setItem('ibsu_lang', lang === 'ka' ? 'en' : 'ka'); } catch (e) {}
        location.reload();
    };
    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('[data-lang-label]').forEach(el => el.textContent = lang === 'ka' ? 'English' : 'ქართული');
    });
    if (lang !== 'ka') return;
    document.documentElement.lang = 'ka';

    const T = {
        'Book again': 'ხელახლა დაჯავშნა', 'Add to calendar': 'კალენდარში დამატება', 'No-show': 'არ გამოცხადდა', 'Save': 'შენახვა',
        'Next week isn’t open yet.': 'შემდეგი კვირა ჯერ არ არის გახსნილი.', 'Announcement (empty = none)': 'განცხადება (ცარიელი = არაფერი)',
        'Announcement saved.': 'განცხადება შენახულია.', 'Announcement removed.': 'განცხადება წაიშალა.',
        'Bookings': 'ჯავშნები', 'History': 'ისტორია', 'Book': 'დაჯავშნა', 'Cancel booking': 'ჯავშნის გაუქმება', 'Booked!': 'დაჯავშნილია!',
        'Your time is reserved.': 'დრო თქვენთვის შენახულია.', 'Notify me if it’s cancelled': 'შემატყობინეთ, თუ გაუქმდება',
        'That time is already booked.': 'ეს დრო უკვე დაკავებულია.', 'No active bookings.': 'აქტიური ჯავშნები არ არის.', 'No bookings yet.': 'ჯავშნები ჯერ არ არის.',
        'Connecting': 'უკავშირდება', 'Online': 'ონლაინ', 'Offline': 'ოფლაინ', 'Mine': 'ჩემი', 'My bookings': 'ჩემი ჯავშნები',
        'Rules and contacts': 'წესები და კონტაქტი', 'Dark / light': 'მუქი / ნათელი', 'Alerts': 'შეტყობინებები', 'Admin': 'ადმინი',
        'Date': 'თარიღი', 'Request': 'მოთხოვნა', 'Booking as': 'ჯავშნის ავტორი', 'Not you? Change': 'თქვენ არ ხართ? შეცვლა',
        'Your Name / Band': 'სახელი / ბენდი', 'Name / Band:': 'სახელი / ბენდი:', 'Phone Number': 'ტელეფონის ნომერი', 'Phone Number:': 'ტელეფონის ნომერი:',
        'How long?': 'რამდენი ხნით?', 'Cancel': 'გაუქმება', 'Send': 'გაგზავნა', 'Send Request': 'მოთხოვნის გაგზავნა', 'Submitting…': 'იგზავნება…',
        'Admin Panel': 'ადმინის პანელი', 'Password': 'პაროლი', 'Incorrect password. Please try again.': 'პაროლი არასწორია. სცადეთ თავიდან.', 'Enter': 'შესვლა',
        'Pending (': 'მოლოდინში (', 'Approved (': 'დადასტურებული (', 'Approve': 'დადასტურება', 'Reject': 'უარყოფა', 'Cancel my request': 'მოთხოვნის გაუქმება',
        'Close': 'დახურვა', 'Open': 'თავისუფალი', 'Closed': 'დახურული', 'Pending': 'მოლოდინში', 'Pending Approval': 'ელოდება დადასტურებას',
        'Approved': 'დადასტურებული', 'Booked': 'დაკავებული', 'Blocked': 'დაბლოკილი', 'All day': 'მთელი დღე', 'All day (block this date)': 'მთელი დღე (თარიღის დაბლოკვა)',
        'Block whole day': 'მთელი დღის დაბლოკვა', 'Name shown on the blocked day': 'დაბლოკილ დღეზე საჩვენებელი სახელი',
        'I understand and agree to these rules': 'გავეცანი და ვეთანხმები წესებს', 'Agree and send': 'თანხმობა და გაგზავნა',
        'No upcoming bookings from this device.': 'ამ მოწყობილობიდან მომავალი ჯავშნები არ არის.',
        'Request sent!': 'მოთხოვნა გაიგზავნა!', 'It’s waiting for an admin to approve it.': 'ელოდება ადმინის დადასტურებას.',
        'Notify me when it’s answered': 'შემატყობინეთ პასუხისას', 'We’ll notify you ✓': 'შეგატყობინებთ ✓', 'View my bookings': 'ჩემი ჯავშნების ნახვა', 'OK': 'კარგი',
        'For notifications, open this site in Chrome, or on iPhone add it to your Home Screen.': 'შეტყობინებებისთვის გახსენით Chrome-ში, iPhone-ზე კი დაამატეთ საიტი მთავარ ეკრანზე.',
        'This browser can’t show alerts. Use Chrome, or on iPhone add the site to the Home Screen.': 'ეს ბრაუზერი შეტყობინებებს ვერ აჩვენებს. გამოიყენეთ Chrome, iPhone-ზე კი დაამატეთ საიტი მთავარ ეკრანზე.',
        'Log in as admin first.': 'ჯერ შედით ადმინად.', 'Alerts on.': 'შეტყობინებები ჩართულია.', 'Notifications are blocked in browser settings.': 'შეტყობინებები დაბლოკილია ბრაუზერის პარამეტრებში.',
        'You’re offline. Connect to book.': 'ინტერნეტი არ არის. დასაჯავშნად დაუკავშირდით.', 'You’re offline. Connect to cancel.': 'ინტერნეტი არ არის. გასაუქმებლად დაუკავშირდით.',
        'Enter the 9 digits after +995.': 'შეიყვანეთ 9 ციფრი +995-ის შემდეგ.', 'Enter your name.': 'შეიყვანეთ სახელი.',
        'That slot has already started.': 'ეს დრო უკვე დაიწყო.', 'Someone just took one of those hours.': 'ერთ-ერთი საათი ახლახან დაიკავეს.',
        'Not connected. Reload and try again.': 'კავშირი არ არის. განაახლეთ გვერდი.', 'Could not load the room rules. Please try again.': 'წესები ვერ ჩაიტვირთა. სცადეთ თავიდან.',
        'This booking no longer exists.': 'ეს ჯავშანი აღარ არსებობს.', 'This booking has changed. Try again.': 'ჯავშანი შეიცვალა. სცადეთ თავიდან.',
        'This booking has already started.': 'ეს ჯავშანი უკვე დაიწყო.', 'Booking cancelled.': 'ჯავშანი გაუქმდა.', 'Booking approved & locked!': 'ჯავშანი დადასტურდა!',
        'Time reopened for members.': 'დრო ისევ თავისუფალია.', 'Day blocked.': 'დღე დაიბლოკა.', 'A slot was just taken. Try again.': 'დრო ახლახან დაიკავეს. სცადეთ თავიდან.',
        'Unblock these hours?': 'განვბლოკოთ ეს საათები?', 'Remove this booking and reopen the time?': 'წავშალოთ ჯავშანი და გავათავისუფლოთ დრო?',
        // rules page
        '← Back to timetable': '← განრიგში დაბრუნება', 'Room guidelines': 'ოთახის წესები', 'Contact': 'კონტაქტი', 'Phone:': 'ტელეფონი:',
        'When your time starts, text/call the manager to get the key. if it\'s your first time, you will be supervised.': 'თქვენი დროის დაწყებისას მისწერეთ ან დაურეკეთ მენეჯერს გასაღების ასაღებად. პირველად მოსვლისას მეთვალყურეობის ქვეშ იქნებით.',
        'In the time you booked you have the room to yourself and you are responsible for everything that happens in it during that time. Do NOT mess around with equipment if you don’t know what you’re doing.': 'დაჯავშნილ დროს ოთახი თქვენია და პასუხისმგებელი ხართ ყველაფერზე, რაც იქ ხდება. არ შეეხოთ აპარატურას, თუ არ იცით, რას აკეთებთ.',
        'Anyone can come into the room but ONLY with permission from you. It’s also on you to supervise them. Do not let anyone in who you are not willing to take responsibility for.': 'ოთახში შესვლა ყველას შეუძლია, მაგრამ მხოლოდ თქვენი ნებართვით. მათზე მეთვალყურეობაც თქვენ გევალებათ. არ შეუშვათ ის, ვისზეც პასუხისმგებლობის აღება არ გსურთ.',
        'When your booking is done, hand the key back to whoever you took it from or notify the manager that you will stay for a bit, assuming nobody else has it booked. In the second case you can’t gatekeep the room AND responsibility is still on you.': 'ჯავშნის დასრულებისას დაუბრუნეთ გასაღები მას, ვისგანაც აიღეთ, ან აცნობეთ მენეჯერს, რომ ცოტა ხნით რჩებით (თუ ოთახი სხვას არ აქვს დაჯავშნილი). ამ შემთხვევაში სხვებს შესვლას ვერ დაუშლით და პასუხისმგებლობა ისევ თქვენზეა.',
        'Do NOT leave the room in a mess. Clean up after yourself, make sure you turned everything off and take all your stuff.': 'არ დატოვოთ ოთახი არეული. დაალაგეთ, დარწმუნდით, რომ ყველაფერი გამორთეთ, და წაიღეთ თქვენი ნივთები.',
        'Contact the manager for assistance if you need any.': 'დახმარების საჭიროებისას დაუკავშირდით მენეჯერს.'
    };
    const months = { Jan: 'იან', Feb: 'თებ', Mar: 'მარ', Apr: 'აპრ', May: 'მაი', Jun: 'ივნ', Jul: 'ივლ', Aug: 'აგვ', Sep: 'სექ', Oct: 'ოქტ', Nov: 'ნოე', Dec: 'დეკ' };
    const days = { Sunday: 'კვირა', Monday: 'ორშაბათი', Tuesday: 'სამშაბათი', Wednesday: 'ოთხშაბათი', Thursday: 'ხუთშაბათი', Friday: 'პარასკევი', Saturday: 'შაბათი' };

    function tr(raw) {
        const key = raw.replace(/\s+/g, ' ').trim();
        if (!key) return raw;
        if (T[key]) return raw.replace(raw.trim(), T[key]);
        let out = raw
            .replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?= \d)/g, m => months[m])
            .replace(/(^|[,·] ?)(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\b/g, (m, p, d) => p + days[d])
            .replace(/^This week/i, 'ეს კვირა').replace(/^Next week/i, 'შემდეგი კვირა').replace(/^Week (\d)/i, 'კვირა $1')
            .replace(/\b(\d) hours?\b/, '$1 საათი').replace(/ · Pending$/, ' · მოლოდინში').replace(/ · Approved$/, ' · დადასტურებული')
            .replace(/^Block the whole day, (.+?)\?/, 'დავბლოკოთ მთელი დღე, $1?').replace(/ (\d+) booked hour\(s\) stay as they are\./, ' $1 დაჯავშნილი საათი უცვლელი დარჩება.')
            .replace(/^Cancel your booking, (.+)\?$/, 'გავაუქმოთ ჯავშანი, $1?');
        return out;
    }
    function walk(node) {
        if (node.nodeType === 3) {
            const next = tr(node.nodeValue);
            if (next !== node.nodeValue) node.nodeValue = next;
        } else if (node.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(node.tagName)) {
            ['placeholder', 'title'].forEach(a => { const v = node.getAttribute(a); if (v && T[v]) node.setAttribute(a, T[v]); });
            node.childNodes.forEach(walk);
        }
    }
    const ask = window.confirm.bind(window);
    window.confirm = (message) => ask(tr(message));
    new MutationObserver(list => list.forEach(m => {
        if (m.type === 'characterData') walk(m.target);
        else m.addedNodes.forEach(walk);
    })).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    document.addEventListener('DOMContentLoaded', () => walk(document.body));
    document.head.insertAdjacentHTML('beforeend', '<style>html[lang="ka"] * { text-transform: none !important; }</style>');
})();
