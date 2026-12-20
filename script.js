(function () {
    "use strict";

    var cfg = window.CLINIC_CONFIG || {};
    var STORAGE_KEY = "rpb_demo_bookings_v1";
    var OPEN_DAYS = [3, 4, 5]; // বুধ (3), বৃহঃ (4), শুক্র (5)
    var OPEN_START_MIN = 10 * 60; // সকাল ১০টা
    var OPEN_END_MIN = 16 * 60;   // বিকাল ৪টা

    var DAYS_META = [
        { idx: 6, bn: "শনিবার", shortBn: "শনি" },
        { idx: 0, bn: "রবিবার", shortBn: "রবি" },
        { idx: 1, bn: "সোমবার", shortBn: "সোম" },
        { idx: 2, bn: "মঙ্গলবার", shortBn: "মঙ্গল" },
        { idx: 3, bn: "বুধবার", shortBn: "বুধ" },
        { idx: 4, bn: "বৃহস্পতিবার", shortBn: "বৃহঃ" },
        { idx: 5, bn: "শুক্রবার", shortBn: "শুক্র" }
    ];

    var MONTHS_BN = [
        "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
        "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"
    ];

    var WEEKDAY_MAP = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

    function cleanStr(val) {
        return typeof val === "string" ? val.trim() : "";
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function toBnDigits(input) {
        var en = "0123456789";
        var bn = "০১২৩৪৫৬৭৮৯";
        return String(input).replace(/[0-9]/g, function (d) {
            return bn[en.indexOf(d)];
        });
    }

    function dayNameByIdx(idx) {
        for (var i = 0; i < DAYS_META.length; i++) {
            if (DAYS_META[i].idx === idx) return DAYS_META[i].bn;
        }
        return "";
    }

    function getDhakaNow() {
        var params = new URLSearchParams(window.location.search);
        var testDay = params.get("testDay");
        var testHour = params.get("testHour");

        var now = new Date();
        var fmt = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Dhaka",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false
        });
        var map = {};
        fmt.formatToParts(now).forEach(function (p) {
            map[p.type] = p.value;
        });

        var year = parseInt(map.year, 10) || now.getFullYear();
        var month = (parseInt(map.month, 10) || (now.getMonth() + 1)) - 1;
        var dayNum = parseInt(map.day, 10) || now.getDate();
        var hour = parseInt(map.hour, 10) || 0;
        var minute = parseInt(map.minute, 10) || 0;
        if (hour === 24) hour = 0;
        var weekdayIdx = Object.prototype.hasOwnProperty.call(WEEKDAY_MAP, map.weekday) ? WEEKDAY_MAP[map.weekday] : now.getDay();

        var baseUtcDate = new Date(Date.UTC(year, month, dayNum));

        if (testDay && Object.prototype.hasOwnProperty.call(WEEKDAY_MAP, testDay)) {
            var targetIdx = WEEKDAY_MAP[testDay];
            var diff = (targetIdx - weekdayIdx + 7) % 7;
            baseUtcDate.setUTCDate(baseUtcDate.getUTCDate() + diff);
            weekdayIdx = targetIdx;
            var h = testHour !== null ? parseInt(testHour, 10) : 12;
            if (isNaN(h)) h = 12;
            hour = h;
            minute = 0;
        }

        return {
            weekdayIdx: weekdayIdx,
            minutes: hour * 60 + minute,
            utcDate: baseUtcDate
        };
    }

    function findNextOpenDay(fromIdx) {
        for (var offset = 1; offset <= 7; offset++) {
            var candidate = (fromIdx + offset) % 7;
            if (OPEN_DAYS.indexOf(candidate) !== -1) {
                return dayNameByIdx(candidate);
            }
        }
        return "বুধবার";
    }

    function computeChamberStatus(weekdayIdx, minutesOfDay) {
        var isOpenDay = OPEN_DAYS.indexOf(weekdayIdx) !== -1;

        if (isOpenDay && minutesOfDay >= OPEN_START_MIN && minutesOfDay < OPEN_END_MIN) {
            return "আজ রোগী দেখছেন, বিকাল ৪টা পর্যন্ত";
        }
        if (isOpenDay && minutesOfDay < OPEN_START_MIN) {
            return "আবার বসবেন " + dayNameByIdx(weekdayIdx) + " সকাল ১০টায়";
        }
        return "আবার বসবেন " + findNextOpenDay(weekdayIdx) + " সকাল ১০টায়";
    }

    function getUpcomingOpenDates(nowInfo) {
        var dates = [];
        var includeToday = OPEN_DAYS.indexOf(nowInfo.weekdayIdx) !== -1 && nowInfo.minutes < OPEN_END_MIN;
        var startOffset = includeToday ? 0 : 1;

        for (var offset = startOffset; offset < 16 && dates.length < 3; offset++) {
            var d = new Date(nowInfo.utcDate.getTime());
            d.setUTCDate(d.getUTCDate() + offset);
            var w = d.getUTCDay();
            if (OPEN_DAYS.indexOf(w) !== -1) {
                var dayName = dayNameByIdx(w);
                var bnDate = toBnDigits(d.getUTCDate()) + " " + MONTHS_BN[d.getUTCMonth()];
                dates.push({
                    label: dayName + ", " + bnDate,
                    dayName: dayName,
                    bnDate: bnDate,
                    isToday: offset === 0
                });
            }
        }
        return dates;
    }

    function renderScheduleAndStatus() {
        var nowInfo = getDhakaNow();
        var statusEl = document.getElementById("live-status-text");
        if (statusEl) {
            statusEl.textContent = computeChamberStatus(nowInfo.weekdayIdx, nowInfo.minutes);
        }

        var patchwork = document.getElementById("week-patchwork");
        if (patchwork) {
            var openToneClass = { 3: "patch-wed", 4: "patch-thu", 5: "patch-fri" };
            patchwork.innerHTML = DAYS_META.map(function (day) {
                var isOpen = OPEN_DAYS.indexOf(day.idx) !== -1;
                var isToday = day.idx === nowInfo.weekdayIdx;
                var cls = "patch " + (isOpen ? ("patch-open " + openToneClass[day.idx]) : "patch-closed") + (isToday ? " is-today" : "");

                return (
                    '<div class="' + cls + '" role="listitem">' +
                        '<span class="patch-name">' + escapeHtml(isOpen ? day.bn : day.shortBn) + '</span>' +
                        '<span class="patch-state">' + (isOpen ? "সকাল ১০টা – বিকাল ৪টা" : "বন্ধ") + '</span>' +
                        (isToday ? '<span class="patch-today-mark">আজ</span>' : '') +
                    '</div>'
                );
            }).join("");
        }

        // ৩টি বড় বাটনে পরের ৩টি খোলা দিন (আসল তারিখসহ)
        var picker = document.getElementById("day-picker");
        var hiddenDay = document.getElementById("selected-day");
        if (picker && hiddenDay) {
            var upcoming = getUpcomingOpenDates(nowInfo);
            picker.innerHTML = upcoming.map(function (item, idx) {
                var selected = idx === 0 ? " is-selected" : "";
                var sub = item.isToday ? "আজ • সকাল ১০টা – বিকাল ৪টা" : "সকাল ১০টা – বিকাল ৪টা";
                return (
                    '<button type="button" class="day-btn' + selected + '" role="radio" aria-checked="' + (idx === 0 ? "true" : "false") + '" data-day-value="' + escapeHtml(item.label) + '">' +
                        '<span>' + escapeHtml(item.label) + '</span>' +
                        '<span class="day-btn-sub">' + escapeHtml(sub) + '</span>' +
                    '</button>'
                );
            }).join("");

            if (upcoming.length > 0) {
                hiddenDay.value = upcoming[0].label;
            }

            picker.querySelectorAll(".day-btn").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    picker.querySelectorAll(".day-btn").forEach(function (b) {
                        b.classList.remove("is-selected");
                        b.setAttribute("aria-checked", "false");
                    });
                    btn.classList.add("is-selected");
                    btn.setAttribute("aria-checked", "true");
                    hiddenDay.value = btn.getAttribute("data-day-value") || "";
                });
            });
        }
    }

    function normalizeWaDigits(raw) {
        var digits = cleanStr(raw).replace(/\D+/g, "");
        if (digits.length === 11 && digits.indexOf("01") === 0) {
            digits = "88" + digits;
        }
        return digits;
    }

    function applyConfig() {
        var demoBar = document.getElementById("demo-bar");
        if (demoBar) {
            demoBar.hidden = cfg.demo !== true;
        }

        // ছবি
        var cutoutImg = document.getElementById("hero-cutout-img");
        if (cutoutImg && cleanStr(cfg.photo)) {
            cutoutImg.src = cleanStr(cfg.photo);
        }

        // ফোন নম্বর
        var phone = cleanStr(cfg.phone);
        var telHref = phone ? ("tel:" + phone.replace(/[^\d+]/g, "")) : "#address";
        ["header-call-btn", "hero-call-btn", "address-call-btn", "sticky-call-btn"].forEach(function (id) {
            var el = document.getElementById(id);
            if (el) el.setAttribute("href", telHref);
        });
        var hText = document.getElementById("header-call-text");
        if (hText && phone) hText.textContent = phone;
        var heroCallBtn = document.getElementById("hero-call-btn");
        if (heroCallBtn && phone) heroCallBtn.textContent = phone;
        document.querySelectorAll('[data-cfg="phone-inline"]').forEach(function (el) {
            if (phone) el.textContent = phone;
        });

        // ঠিকানা ও ম্যাপ
        var addrEl = document.getElementById("chamber-address-text");
        if (addrEl && cleanStr(cfg.address)) {
            addrEl.textContent = cleanStr(cfg.address);
        }
        var mapBtn = document.getElementById("map-btn");
        if (mapBtn) {
            if (cleanStr(cfg.mapUrl)) {
                mapBtn.setAttribute("href", cleanStr(cfg.mapUrl));
                mapBtn.hidden = false;
            } else {
                mapBtn.hidden = true;
            }
        }

        // চেম্বারের ছবি (chamberPhotos ফাঁকা থাকলে অংশটা আসবেই না)
        var photosWrap = document.getElementById("chamber-photos-wrap");
        if (photosWrap && Array.isArray(cfg.chamberPhotos) && cfg.chamberPhotos.length > 0) {
            photosWrap.innerHTML = cfg.chamberPhotos.map(function (src) {
                return '<img src="' + escapeHtml(src) + '" alt="চেম্বারের ছবি" loading="lazy" decoding="async">';
            }).join("");
            photosWrap.hidden = false;
        }

        // ফি (fee ফাঁকা থাকলে ফি-র প্রশ্ন সম্পূর্ণ লুকানো থাকবে)
        var fee = cleanStr(cfg.fee);
        var faqFee = document.getElementById("faq-fee-item");
        if (faqFee) {
            if (fee) {
                faqFee.hidden = false;
                document.querySelectorAll('[data-cfg="fee"]').forEach(function (el) {
                    el.textContent = fee;
                });
            } else {
                faqFee.hidden = true;
            }
        }
    }

    function initMobileMenu() {
        var toggle = document.getElementById("menu-toggle");
        var mobileNav = document.getElementById("mobile-nav");
        if (!toggle || !mobileNav) return;

        toggle.addEventListener("click", function () {
            var isHidden = mobileNav.hidden;
            mobileNav.hidden = !isHidden;
            toggle.setAttribute("aria-expanded", isHidden ? "true" : "false");
        });

        mobileNav.querySelectorAll("a").forEach(function (link) {
            link.addEventListener("click", function () {
                mobileNav.hidden = true;
                toggle.setAttribute("aria-expanded", "false");
            });
        });
    }

    function loadBookings() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            var parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            return [];
        }
    }

    function saveBookings(list) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch (err) {
            // Ignored
        }
    }

    function initBookingForm() {
        var form = document.getElementById("serial-form");
        var feedback = document.getElementById("form-feedback");
        if (!form) return;

        function showFeedback(msg, isError) {
            if (!feedback) return;
            feedback.textContent = msg;
            feedback.classList.toggle("is-error", !!isError);
            feedback.hidden = false;
        }

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            var name = form.elements.name.value.trim();
            var phone = form.elements.phone.value.trim();
            var age = form.elements.age.value.trim();
            var day = form.elements.day.value.trim();
            var address = form.elements.address.value.trim();
            var problem = form.elements.problem.value.trim();

            if (!name || !phone || !age || !day) {
                showFeedback("অনুগ্রহ করে রোগীর নাম, মোবাইল নম্বর, বয়স এবং কোন দিন আসবেন নির্বাচন করুন।", true);
                return;
            }

            var items = loadBookings();
            items.unshift({
                name: name,
                phone: phone,
                age: age,
                day: day,
                address: address,
                problem: problem,
                savedAt: new Date().toISOString()
            });
            saveBookings(items);

            var msg =
                "আমি ডা. রুনা প্রিয়াংকা বিশ্বাসের সিরিয়াল নিতে চাই।\n" +
                "রোগীর নাম: " + name + "\n" +
                "বয়স: " + age + "\n" +
                "মোবাইল: " + phone + "\n" +
                "কোন দিন: " + day +
                (address ? "\nঠিকানা: " + address : "") +
                (problem ? "\nসমস্যা: " + problem : "");

            var waDigits = normalizeWaDigits(cfg.whatsapp);
            if (waDigits) {
                showFeedback("আপনার সিরিয়াল লেখা হয়েছে। এখন WhatsApp খুলছে...", false);
                window.open("https://wa.me/" + waDigits + "?text=" + encodeURIComponent(msg), "_blank", "noopener,noreferrer");
            } else {
                showFeedback("আপনার সিরিয়াল গ্রহণ করা হয়েছে।", false);
            }
        });
    }

    function initDashboardPage() {
        var listEl = document.getElementById("dashboard-list");
        var clearBtn = document.getElementById("clear-dash-btn");
        if (!listEl) return;

        function render() {
            var items = loadBookings();
            if (items.length === 0) {
                listEl.innerHTML = '<p class="dash-empty">এখনো কোনো সিরিয়াল জমা হয়নি।</p>';
                return;
            }
            listEl.innerHTML = items.map(function (item, idx) {
                var num = toBnDigits(items.length - idx);
                return (
                    '<div class="dash-row">' +
                        '<div class="dash-row-head">' +
                            '<strong>#' + num + ' • ' + escapeHtml(item.name) + ' (' + escapeHtml(item.age) + ')</strong>' +
                            '<span>' + escapeHtml(item.day) + '</span>' +
                        '</div>' +
                        '<p>মোবাইল: ' + escapeHtml(item.phone) + (item.address ? ' • ঠিকানা: ' + escapeHtml(item.address) : '') + '</p>' +
                        (item.problem ? '<p>সমস্যা: ' + escapeHtml(item.problem) + '</p>' : '') +
                    '</div>'
                );
            }).join("");
        }

        if (clearBtn) {
            clearBtn.addEventListener("click", function () {
                saveBookings([]);
                render();
            });
        }
        render();
    }

    window.__HHC_RUNA_SCHEDULE = {
        computeChamberStatus: computeChamberStatus
    };

    document.addEventListener("DOMContentLoaded", function () {
        applyConfig();
        renderScheduleAndStatus();
        initMobileMenu();
        initBookingForm();
        initDashboardPage();
    });
})();
