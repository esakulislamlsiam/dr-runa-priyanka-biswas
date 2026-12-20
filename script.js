(function () {
    "use strict";

    var cfg = window.CLINIC_CONFIG || {};
    var STORAGE_KEY = "rpb_demo_bookings_v1";
    var OPEN_DAYS = [3, 4, 5]; // বুধবার (3), বৃহস্পতিবার (4), শুক্রবার (5)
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

    var WEEKDAY_MAP = {
        Sun: 0,
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6
    };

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

    function toBnDigits(num) {
        var en = "0123456789";
        var bn = "০১২৩৪৫৬৭৮৯";
        return String(num).replace(/[0-9]/g, function (d) {
            return bn[en.indexOf(d)];
        });
    }

    function dayNameByIdx(idx) {
        for (var i = 0; i < DAYS_META.length; i++) {
            if (DAYS_META[i].idx === idx) return DAYS_META[i].bn;
        }
        return "";
    }

    function getDhakaTimeParts() {
        // পরীক্ষার সুবিধার্থে URL query: ?testDay=Wed&testHour=12 ব্যবহার করা যায়
        var params = new URLSearchParams(window.location.search);
        var testDay = params.get("testDay");
        var testHour = params.get("testHour");
        if (testDay && Object.prototype.hasOwnProperty.call(WEEKDAY_MAP, testDay)) {
            var h = testHour !== null ? parseInt(testHour, 10) : 12;
            if (isNaN(h)) h = 12;
            return { weekdayIdx: WEEKDAY_MAP[testDay], minutes: h * 60 };
        }

        try {
            var fmt = new Intl.DateTimeFormat("en-US", {
                timeZone: "Asia/Dhaka",
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
                hour12: false
            });
            var parts = fmt.formatToParts(new Date());
            var wStr = "Sat";
            var hour = 0;
            var minute = 0;
            parts.forEach(function (p) {
                if (p.type === "weekday") wStr = p.value;
                if (p.type === "hour") hour = parseInt(p.value, 10) || 0;
                if (p.type === "minute") minute = parseInt(p.value, 10) || 0;
            });
            if (hour === 24) hour = 0;
            return {
                weekdayIdx: Object.prototype.hasOwnProperty.call(WEEKDAY_MAP, wStr) ? WEEKDAY_MAP[wStr] : 0,
                minutes: hour * 60 + minute
            };
        } catch (err) {
            var now = new Date();
            return {
                weekdayIdx: now.getDay(),
                minutes: now.getHours() * 60 + now.getMinutes()
            };
        }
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
        var nextDay = findNextOpenDay(weekdayIdx);

        if (isOpenDay && minutesOfDay >= OPEN_START_MIN && minutesOfDay < OPEN_END_MIN) {
            return {
                open: true,
                text: "আজ খোলা (" + dayNameByIdx(weekdayIdx) + ") • সকাল ১০টা থেকে বিকাল ৪টা"
            };
        }

        if (isOpenDay && minutesOfDay < OPEN_START_MIN) {
            return {
                open: false,
                text: "আজ (" + dayNameByIdx(weekdayIdx) + ") সকাল ১০টায় খোলা হবে • সকাল ১০টা – বিকাল ৪টা"
            };
        }

        if (isOpenDay && minutesOfDay >= OPEN_END_MIN) {
            return {
                open: false,
                text: "আজকের সময় শেষ • পরের খোলা দিন: " + nextDay + " (সকাল ১০টা – বিকাল ৪টা)"
            };
        }

        return {
            open: false,
            text: "আজ বন্ধ (" + dayNameByIdx(weekdayIdx) + ") • পরের খোলা দিন: " + nextDay + " (সকাল ১০টা – বিকাল ৪টা)"
        };
    }

    function renderLiveSchedule() {
        var nowParts = getDhakaTimeParts();
        var status = computeChamberStatus(nowParts.weekdayIdx, nowParts.minutes);

        var statusBox = document.getElementById("live-status-line");
        var statusText = document.getElementById("live-status-text");
        if (statusBox && statusText) {
            statusText.textContent = status.text;
            statusBox.classList.remove("is-open", "is-closed");
            statusBox.classList.add(status.open ? "is-open" : "is-closed");
        }

        var grid = document.getElementById("week-grid");
        if (!grid) return;

        grid.innerHTML = DAYS_META.map(function (day) {
            var isOpen = OPEN_DAYS.indexOf(day.idx) !== -1;
            var isToday = day.idx === nowParts.weekdayIdx;
            var cls = "day-card " + (isOpen ? "is-open-day" : "is-closed-day") + (isToday ? " is-today" : "");

            return (
                '<div class="' + cls + '" role="listitem">' +
                    '<div class="day-left">' +
                        '<span class="day-name">' + escapeHtml(day.bn) + '</span>' +
                        (isToday ? '<span class="today-badge">আজ</span>' : '') +
                    '</div>' +
                    '<div class="day-status">' +
                        '<span>' + (isOpen ? "খোলা" : "বন্ধ") + '</span>' +
                        '<span class="day-time">' + (isOpen ? "সকাল ১০টা – বিকাল ৪টা" : "রোগী দেখেন না") + '</span>' +
                    '</div>' +
                '</div>'
            );
        }).join("");
    }

    function buildWhatsAppMessage(values) {
        var name = cleanStr(values && values.name);
        var age = cleanStr(values && values.age);
        var phone = cleanStr(values && values.phone);
        var address = cleanStr(values && values.address);
        var day = cleanStr(values && values.day);
        var problem = cleanStr(values && values.problem);

        return (
            "আমি ডা. রুনা প্রিয়াংকা বিশ্বাসের সিরিয়াল নিতে চাই।\n" +
            "রোগীর নাম: " + name + "\n" +
            "বয়স: " + age + "\n" +
            "ফোন নম্বর: " + phone + "\n" +
            "ঠিকানা: " + address + "\n" +
            "কোন দিন: " + day + "\n" +
            "সমস্যা: " + problem
        );
    }

    function buildSimpleWhatsAppFormat() {
        return "আমি ডা. রুনা প্রিয়াংকা বিশ্বাসের সিরিয়াল নিতে চাই। রোগীর নাম: , বয়স: , ঠিকানা: , ফোন নম্বর: , সমস্যা: , কোন দিন: ";
    }

    function normalizeWaDigits(raw) {
        var digits = cleanStr(raw).replace(/\D+/g, "");
        if (digits.length === 11 && digits.indexOf("01") === 0) {
            digits = "88" + digits;
        }
        return digits;
    }

    function applyConfig() {
        // ডেমো ব্যানার
        var demoBar = document.getElementById("demo-bar");
        if (demoBar) {
            demoBar.hidden = cfg.demo !== true;
        }

        // ক্যানোনিকাল URL (শুধু siteUrl সেট করা থাকলে)
        var siteUrl = cleanStr(cfg.siteUrl).replace(/\/+$/, "");
        if (siteUrl) {
            var canon = document.createElement("link");
            canon.rel = "canonical";
            canon.href = siteUrl + "/";
            document.head.appendChild(canon);
        }

        // ছবি (থাকলে lazy-load img, না থাকলে বা লোড ব্যর্থ হলে "রু" নকশা)
        var photoPath = cleanStr(cfg.photo);
        var frame = document.getElementById("doctor-photo-frame");
        if (frame && photoPath) {
            var initialHtml = frame.innerHTML;
            var img = document.createElement("img");
            img.src = photoPath;
            img.alt = "ডা. রুনা প্রিয়াংকা বিশ্বাস";
            img.loading = "lazy";
            img.decoding = "async";
            img.addEventListener("error", function () {
                frame.innerHTML = initialHtml;
            });
            frame.innerHTML = "";
            frame.appendChild(img);
        }

        // সাধারণ টেক্সট ফিল্ড: ঠিকানা ও ফি
        var addr = cleanStr(cfg.address);
        var fee = cleanStr(cfg.fee);
        document.querySelectorAll('[data-cfg="address"]').forEach(function (el) {
            el.textContent = addr || "শীঘ্রই যুক্ত হবে";
        });
        document.querySelectorAll('[data-cfg="fee"]').forEach(function (el) {
            el.textContent = fee || "শীঘ্রই যুক্ত হবে";
        });

        // ফোন নম্বর (ফাঁকা থাকলে ভাঙা tel: লিংক তৈরি হবে না)
        var phone = cleanStr(cfg.phone);
        var callBtns = [
            document.getElementById("header-call-btn"),
            document.getElementById("hero-call-btn"),
            document.getElementById("sticky-call-btn")
        ];
        var addrPhoneSlot = document.getElementById("address-phone-slot");
        var inlinePhone = document.querySelector('[data-cfg="phone-inline"]');

        if (phone) {
            var telHref = "tel:" + phone.replace(/[^\d+]/g, "");
            callBtns.forEach(function (btn) {
                if (btn) btn.setAttribute("href", telHref);
            });
            if (addrPhoneSlot) {
                addrPhoneSlot.innerHTML = '<a href="' + escapeHtml(telHref) + '">' + escapeHtml(phone) + "</a>";
            }
            if (inlinePhone) {
                inlinePhone.textContent = phone;
            }
        } else {
            callBtns.forEach(function (btn) {
                if (btn) btn.setAttribute("href", "#address");
            });
            if (addrPhoneSlot) addrPhoneSlot.textContent = "শীঘ্রই যুক্ত হবে";
            if (inlinePhone) inlinePhone.textContent = "শীঘ্রই যুক্ত হবে";
        }

        // ম্যাপ লিংক
        var mapUrl = cleanStr(cfg.mapUrl);
        var mapSlot = document.getElementById("address-map-slot");
        if (mapSlot) {
            if (mapUrl) {
                mapSlot.innerHTML = '<a href="' + escapeHtml(mapUrl) + '" target="_blank" rel="noopener noreferrer">Google Maps-এ দেখুন</a>';
            } else {
                mapSlot.textContent = "শীঘ্রই যুক্ত হবে";
            }
        }

        // WhatsApp বাটনসমূহ (ফাঁকা থাকলে ভাঙা wa.me লিংক নয়, বুকিং সেকশনে নেবে)
        var waDigits = normalizeWaDigits(cfg.whatsapp);
        var heroWa = document.getElementById("hero-wa-btn");
        var stickyWa = document.getElementById("sticky-wa-btn");
        var waNote = document.getElementById("wa-config-note");

        if (waDigits) {
            var directUrl = "https://wa.me/" + waDigits + "?text=" + encodeURIComponent(buildSimpleWhatsAppFormat());
            if (heroWa) {
                heroWa.setAttribute("href", directUrl);
                heroWa.setAttribute("target", "_blank");
                heroWa.setAttribute("rel", "noopener noreferrer");
            }
            if (stickyWa) {
                stickyWa.setAttribute("href", directUrl);
                stickyWa.setAttribute("target", "_blank");
                stickyWa.setAttribute("rel", "noopener noreferrer");
            }
            if (waNote) {
                waNote.textContent = "WhatsApp নম্বর যুক্ত আছে (" + cleanStr(cfg.whatsapp) + ")। বাটনে চাপলেই মেসেজ ওপেন হবে।";
            }
        } else {
            if (heroWa) heroWa.setAttribute("href", "#serial-booking");
            if (stickyWa) stickyWa.setAttribute("href", "#serial-booking");
            if (waNote) {
                waNote.textContent = "WhatsApp নম্বর এখনো config.js-এ যুক্ত হয়নি — ডেমোতে নিচের ফরম ও ড্যাশবোর্ডে সিরিয়াল জমা পরীক্ষা করা যাবে।";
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
            // Private mode fallback ignored safely
        }
    }

    function renderDashboard() {
        var listEl = document.getElementById("dashboard-list");
        if (!listEl) return;

        var items = loadBookings();
        if (items.length === 0) {
            listEl.innerHTML = '<p class="dash-empty">এখনো কোনো বুকিং জমা হয়নি। পাশের ফরম পূরণ করে ডেমো পরীক্ষা করে দেখুন।</p>';
            return;
        }

        listEl.innerHTML = items.map(function (item, i) {
            var serialNo = toBnDigits(items.length - i);
            return (
                '<div class="dash-entry">' +
                    '<div class="dash-entry-top">' +
                        '<strong>#' + serialNo + ' • ' + escapeHtml(item.name) + '</strong>' +
                        '<span class="dash-badge">' + escapeHtml(item.channel || "ড্যাশবোর্ড") + '</span>' +
                    '</div>' +
                    '<p>ফোন: ' + escapeHtml(item.phone) + ' • বয়স: ' + escapeHtml(item.age) + '</p>' +
                    '<p>ঠিকানা: ' + escapeHtml(item.address) + '</p>' +
                    '<p>দিন: ' + escapeHtml(item.day) + ' • সমস্যা: ' + escapeHtml(item.problem) + '</p>' +
                '</div>'
            );
        }).join("");
    }

    function initBookingFlow() {
        var form = document.getElementById("serial-form");
        var preview = document.getElementById("wa-preview");
        var feedback = document.getElementById("form-feedback");
        var waSubmitBtn = document.getElementById("btn-submit-whatsapp");
        var copyBtn = document.getElementById("copy-wa-btn");
        var clearBtn = document.getElementById("clear-dash-btn");

        if (!form || !preview) return;

        function readFormValues() {
            return {
                name: form.elements.name.value.trim(),
                phone: form.elements.phone.value.trim(),
                age: form.elements.age.value.trim(),
                day: form.elements.day.value.trim(),
                address: form.elements.address.value.trim(),
                problem: form.elements.problem.value.trim()
            };
        }

        function updatePreview() {
            preview.textContent = buildWhatsAppMessage(readFormValues());
        }

        function showFeedback(msg, isError) {
            if (!feedback) return;
            feedback.textContent = msg;
            feedback.classList.toggle("is-error", !!isError);
            feedback.hidden = false;
        }

        function validateValues(vals) {
            if (!vals.name || !vals.phone || !vals.age || !vals.address || !vals.problem) {
                showFeedback("অনুগ্রহ করে রোগীর নাম, ফোন নম্বর, বয়স, ঠিকানা এবং সমস্যা পূরণ করুন।", true);
                return false;
            }
            return true;
        }

        function storeBooking(vals, channel) {
            var items = loadBookings();
            items.unshift({
                name: vals.name,
                phone: vals.phone,
                age: vals.age,
                day: vals.day,
                address: vals.address,
                problem: vals.problem,
                channel: channel,
                savedAt: new Date().toISOString()
            });
            saveBookings(items);
            renderDashboard();
        }

        form.addEventListener("input", updatePreview);
        form.addEventListener("change", updatePreview);
        updatePreview();

        // অপশন ২: ড্যাশবোর্ডে সিরিয়াল জমা দিন
        form.addEventListener("submit", function (e) {
            e.preventDefault();
            var vals = readFormValues();
            if (!validateValues(vals)) return;

            storeBooking(vals, "ড্যাশবোর্ড");
            showFeedback("সিরিয়ালটি ডেমো ড্যাশবোর্ডে জমা হয়েছে (নিচে বা পাশে দেখুন)।", false);
        });

        // অপশন ১: WhatsApp-এ ফরম্যাট পাঠান (+ ড্যাশবোর্ডেও জমা)
        if (waSubmitBtn) {
            waSubmitBtn.addEventListener("click", function () {
                var vals = readFormValues();
                if (!validateValues(vals)) return;

                var text = buildWhatsAppMessage(vals);
                storeBooking(vals, "WhatsApp + ড্যাশবোর্ড");

                var waDigits = normalizeWaDigits(cfg.whatsapp);
                if (waDigits) {
                    showFeedback("তথ্য ড্যাশবোর্ডে সংরক্ষিত হয়েছে এবং WhatsApp ওপেন হচ্ছে...", false);
                    window.open("https://wa.me/" + waDigits + "?text=" + encodeURIComponent(text), "_blank", "noopener,noreferrer");
                } else {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        navigator.clipboard.writeText(text).catch(function () {});
                    }
                    showFeedback("তথ্য ড্যাশবোর্ডে জমা হয়েছে এবং WhatsApp মেসেজ ফরম্যাট কপি হয়েছে (নম্বর যুক্ত করলে সরাসরি WhatsApp অ্যাপ খুলবে)।", false);
                }
            });
        }

        if (copyBtn) {
            copyBtn.addEventListener("click", function () {
                var msg = preview.textContent || "";
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(msg).then(function () {
                        copyBtn.textContent = "কপি হয়েছে";
                        setTimeout(function () { copyBtn.textContent = "কপি করুন"; }, 1800);
                    }).catch(function () {});
                }
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener("click", function () {
                saveBookings([]);
                renderDashboard();
            });
        }

        renderDashboard();
    }

    // পরীক্ষার জন্য helper (console বা Node check)
    window.__HHC_RUNA_SCHEDULE = {
        computeChamberStatus: computeChamberStatus
    };

    document.addEventListener("DOMContentLoaded", function () {
        applyConfig();
        renderLiveSchedule();
        initMobileMenu();
        initBookingFlow();
    });
})();
