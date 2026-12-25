/**
 * Billing_Milk — Bilingual Application Controller (Hindi + English + PWA + Fat/SNF)
 */
(() => {
  let state = MilkStore.load();
  let activeView = "dashboard";
  let chartMetric = "litres";
  let accountFilter = "all";
  let invoiceFilter = "all";
  let reportPeriod = "daily";
  let deferredInstallPrompt = null;

  const t = key => MilkI18n.t(state.lang || "hi", key);
  const isEn = () => state.lang === "en";

  const milkName = idOrName => {
    if (idOrName === "cow" || String(idOrName).includes("गाय") || String(idOrName).toLowerCase().includes("cow")) {
      return t("cowMilk");
    }
    return t("buffaloMilk");
  };

  const unitLabel = unit => (unit === "KG" ? t("unitKg") : t("unitLitre"));
  const accTypeLabel = () => t("private");
  const entryTypeLabel = () => t("privateWord");

  const escHtml = str => String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  function ensureScDirectory() {
    if (!Array.isArray(state.scDirectory)) state.scDirectory = [];
    (state.accounts || []).forEach(acc => {
      const code = String(acc.code || "").trim();
      if (!code) return;
      if (!state.scDirectory.some(row => row.code === code)) {
        state.scDirectory.push({ code, name: acc.name || "" });
      }
    });
    const vlcCode = String(state.vlcBill?.sc || "").trim();
    const vlcName = String(state.vlcBill?.sn || "").trim();
    if (vlcCode && vlcName && !state.scDirectory.some(row => row.code === vlcCode)) {
      state.scDirectory.push({ code: vlcCode, name: vlcName });
    }
    const vlcProCode = String(state.vlcProBill?.sc || "").trim();
    const vlcProName = String(state.vlcProBill?.sn || "").trim();
    if (vlcProCode && vlcProName && !state.scDirectory.some(row => row.code === vlcProCode)) {
      state.scDirectory.push({ code: vlcProCode, name: vlcProName });
    }
  }

  function findScRecord(code) {
    const c = String(code || "").trim();
    if (!c) return null;
    return (state.scDirectory || []).find(row => row.code === c) || null;
  }

  function scNameOf(code) {
    return findScRecord(code)?.name || "";
  }

  function scDisplay(code) {
    const c = String(code || "").trim() || "101";
    const name = scNameOf(c);
    return name ? `S.C. ${c} · ${name}` : `S.C. ${c}`;
  }

  function saveScName(code, name, options = {}) {
    const c = String(code || "").trim();
    const n = String(name || "").trim();
    if (!c || !n) return null;
    ensureScDirectory();
    let rec = state.scDirectory.find(row => row.code === c);
    if (rec) rec.name = n;
    else {
      rec = { code: c, name: n };
      state.scDirectory.unshift(rec);
    }

    let acc = state.accounts.find(a => String(a.code) === c);
    if (acc) {
      acc.name = n;
    } else if (options.createAccount) {
      acc = {
        id: "acc_" + Date.now(),
        code: c,
        type: "private",
        name: n,
        phone: "",
        route: "",
        pref: "भैंस का दूध",
        balance: 0,
        totalVolume: 0,
        entriesCount: 0
      };
      state.accounts.unshift(acc);
    }
    MilkStore.save(state);
    return rec;
  }

  function paintScLookup(el, code) {
    if (!el) return;
    const c = String(code || "").trim();
    el.classList.remove("found", "missing");
    if (!c) {
      el.textContent = t("scFindHint");
      return;
    }
    const rec = findScRecord(c);
    if (rec) {
      el.classList.add("found");
      el.innerHTML = `<small>${t("scFound")} · S.C. ${rec.code}</small>${rec.name}`;
    } else {
      el.classList.add("missing");
      el.textContent = t("scMissing");
    }
  }

  let posState = {
    sc: "101",
    entryType: "private",
    accountId: "p1",
    activeInvoiceId: null,
    editingCartIdx: null,
    milkId: "buffalo",
    unit: "KG",
    qty: 10.0,
    fat: 7.2,
    rate: Number(state.fixedRate ?? 60.00),
    rateEnteredOnce: false,
    scEnteredOnce: false,
    wizardStep: 1,
    wizardMaxUnlocked: 1,
    expandAllSteps: false,
    paidAmount: 0,
    paymentMode: "cash",
    rowDate: new Date().toLocaleDateString("en-GB"),
    rowTime: state.shift === "morning" ? "M" : "E",
    datetime: "",
    cart: [
      { id: "buffalo", sc: "101", date: "03/12/2026", time: "M", qty: 10, unit: "KG", fat: 7.2, rate: 60.00, total: 600.0 }
    ]
  };

  let vlcState = {
    step: 1,
    maxUnlocked: 1,
    rateEnteredOnce: false,
    scEnteredOnce: false,
    expandAll: false,
    editingIdx: null
  };
  let vlcProState = {
    step: 1,
    maxUnlocked: 1,
    rateEnteredOnce: false,
    scEnteredOnce: false,
    expandAll: false,
    editingIdx: null
  };
  let pendingEnterKeyupFromInput = false;

  document.addEventListener("keyup", e => {
    if (e.key === "Enter" && pendingEnterKeyupFromInput) {
      setTimeout(() => { pendingEnterKeyupFromInput = false; }, 0);
    }
  }, true);

  // =========================================================================
  // Initialization & PWA
  // =========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    ensureScDirectory();
    MilkAnim.attachRipples();
    registerPWA();
    applyLanguage(state.lang || "hi", false);
    applyTheme(state.theme);
    applyShift(state.shift);
    initPosDateTime();
    startLiveClock();
    bindNavigation();
    bindGlobalActions();
    bindPOS();
    bindCustomers();
    bindCollection();
    bindReports();
    bindVlcBill();
    bindVlcProBill();

    renderAll();

    setTimeout(() => {
      document.getElementById("preloader")?.classList.add("hide");
      positionNavIndicator();
    }, 750);
  });

  function registerPWA() {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    const installBtn = document.getElementById("pwa-install-btn");
    window.addEventListener("beforeinstallprompt", e => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) installBtn.hidden = false;
    });
    installBtn?.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      installBtn.hidden = true;
    });
  }

  function initPosDateTime() {
    const today = new Date().toLocaleDateString("en-GB");
    const shiftCode = state.shift === "morning" ? "M" : "E";
    posState.rowDate = today;
    posState.rowTime = shiftCode;
    posState.datetime = `${today} ${shiftCode}`;
    const input = document.getElementById("pos-date-input");
    if (input) input.value = today;
  }

  function parseManualDateTime(raw) {
    const txt = String(raw || "").trim();
    const now = new Date();
    const defaultDate = now.toLocaleDateString("en-GB");
    const defaultShift = state.shift === "morning" ? "M" : "E";
    if (!txt) {
      return {
        rowDate: defaultDate,
        rowTime: defaultShift,
        headerDate: defaultDate,
        dateLabel: `${now.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}, ${now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
      };
    }
    const dateMatch = txt.match(/\b(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}|\d{4}[\/\-.]\d{1,2}[\/\-.]\d{1,2})\b/);
    const rowDate = dateMatch ? dateMatch[1] : defaultDate;
    const remainder = dateMatch ? txt.replace(dateMatch[0], "").replace(/^[\s,T·-]+/, "").trim() : txt;
    const rowTime = remainder || defaultShift;
    return {
      rowDate,
      rowTime,
      headerDate: rowDate,
      dateLabel: remainder ? `${rowDate}, ${remainder}` : rowDate
    };
  }

  function startLiveClock() {
    const clockEl = document.getElementById("live-clock");
    const update = () => {
      if (clockEl) {
        clockEl.textContent = new Date().toLocaleTimeString(isEn() ? "en-IN" : "hi-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit"
        });
      }
    };
    update();
    setInterval(update, 1000);
  }

  // =========================================================================
  // Navigation, Language, Theme & Shift
  // =========================================================================
  function bindNavigation() {
    document.querySelectorAll(".nav-item, .mobile-bottom-item").forEach(btn => {
      btn.addEventListener("click", () => {
        switchView(btn.dataset.view);
        closeMobileSidebar();
      });
    });

    document.querySelectorAll("[data-goto]").forEach(btn => {
      btn.addEventListener("click", () => switchView(btn.dataset.goto));
    });

    document.getElementById("topbar-private-btn")?.addEventListener("click", openNewPrivateEntry);
    document.getElementById("dash-private-btn")?.addEventListener("click", openNewPrivateEntry);
    document.getElementById("topbar-vlc-btn")?.addEventListener("click", openNewVlcEntry);
    document.getElementById("dash-vlc-btn")?.addEventListener("click", openNewVlcEntry);
    document.getElementById("topbar-vlc-pro-btn")?.addEventListener("click", openNewVlcProEntry);
    document.getElementById("dash-vlc-pro-btn")?.addEventListener("click", openNewVlcProEntry);

    document.getElementById("collapse-sidebar-btn")?.addEventListener("click", () => {
      document.getElementById("sidebar")?.classList.toggle("collapsed");
      setTimeout(positionNavIndicator, 220);
    });

    document.getElementById("mobile-menu-btn")?.addEventListener("click", () => {
      document.getElementById("sidebar")?.classList.add("mobile-open");
      document.getElementById("sidebar-backdrop")?.classList.add("open");
    });

    document.getElementById("sidebar-backdrop")?.addEventListener("click", closeMobileSidebar);
    window.addEventListener("resize", positionNavIndicator);
  }

  function closeMobileSidebar() {
    document.getElementById("sidebar")?.classList.remove("mobile-open");
    document.getElementById("sidebar-backdrop")?.classList.remove("open");
  }

  function updateViewHeader() {
    const map = {
      dashboard: ["viewDashboardTitle", "viewDashboardSub"],
      billing: ["viewBillingTitle", "viewBillingSub"],
      customers: ["viewCustomersTitle", "viewCustomersSub"],
      collection: ["viewCollectionTitle", "viewCollectionSub"],
      reports: ["viewReportsTitle", "viewReportsSub"],
      vlc: ["viewVlcTitle", "viewVlcSub"],
      "vlc-pro": ["viewVlcProTitle", "viewVlcProSub"]
    };
    const [tKey, sKey] = map[activeView] || map.dashboard;
    document.getElementById("page-title").textContent = t(tKey);
    document.getElementById("page-subtitle").textContent = t(sKey);
  }

  function flashCard(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    el.classList.remove("focus-flash");
    void el.offsetWidth;
    el.classList.add("focus-flash");
  }

  function openNewPrivateEntry() {
    posState.entryType = "private";
    posState.sc = "101";
    posState.activeInvoiceId = null;
    posState.editingCartIdx = null;
    posState.cart = [];
    posState.paidAmount = 0;
    posState.rateEnteredOnce = false;
    posState.scEnteredOnce = false;
    posState.rate = Number(state.fixedRate ?? posState.rate ?? 60.00);
    posState.wizardStep = 1;
    posState.wizardMaxUnlocked = 1;
    const paidInput = document.getElementById("pos-paid-amount");
    if (paidInput) paidInput.value = 0;
    initPosDateTime();
    switchView("billing");
    flashCard(".billing-builder");
    setTimeout(() => goToStep(1, true), 60);
    MilkAnim.toast(
      isEn() ? "New Private Entry — Step 1: Date → M/E → Rate (1-Time)" : "नई निजी एंट्री — स्टेप 1: तारीख → M/E → रेट (1 बार)!",
      "info"
    );
  }

  function openNewVlcEntry() {
    const todayStr = new Date().toLocaleDateString("en-GB");
    const fixedRate = Number(state.vlcBill?.fixedRate ?? state.fixedRate ?? 60.00);
    state.vlcBill = {
      sc: state.vlcBill?.sc || "101",
      sn: state.vlcBill?.sn || "BARAULI",
      date: todayStr,
      fixedRate,
      rows: []
    };
    vlcState.step = 1;
    vlcState.maxUnlocked = 1;
    vlcState.rateEnteredOnce = false;
    vlcState.scEnteredOnce = false;
    vlcState.editingIdx = null;
    MilkStore.save(state);

    const rowDateEl = document.getElementById("vlc-row-date");
    const rowTimeEl = document.getElementById("vlc-row-time");
    const rowRateEl = document.getElementById("vlc-row-rate");
    if (rowDateEl) rowDateEl.value = todayStr;
    if (rowTimeEl) rowTimeEl.value = state.shift === "morning" ? "M" : "E";
    if (rowRateEl) rowRateEl.value = fixedRate.toFixed(2);

    switchView("vlc");
    renderVlcBill();
    flashCard(".vlc-controls-card");
    setTimeout(() => goToVlcStep(1, true), 60);
    MilkAnim.toast(isEn() ? "Opened New VLC — Step 1: Fixed Rate (1-Time)" : "नई VLC एंट्री — 1 बार रेट व S.C. भरें!", "info");
  }

  function openNewVlcProEntry() {
    const todayStr = new Date().toLocaleDateString("en-GB");
    const prev = state.vlcProBill || {};
    const fixedRate = Number(prev.fixedRate ?? 63.00);
    state.vlcProBill = {
      sc: prev.sc || "112",
      sn: prev.sn || "VISHESH",
      date: todayStr,
      hlDist: Number(prev.hlDist ?? 0.00),
      rtCode: prev.rtCode || "",
      fixedRate,
      fatRatio: prev.fatRatio !== undefined ? Number(prev.fatRatio) : 95,
      snfRatio: prev.snfRatio !== undefined ? Number(prev.snfRatio) : 5,
      stdFat: Number(prev.stdFat) > 0 ? Number(prev.stdFat) : 6.5,
      stdSnf: Number(prev.stdSnf) > 0 ? Number(prev.stdSnf) : 9.0,
      headLoad: 0.00,
      societyValue: 0.00,
      incentiveValue: 0.00,
      bankDeductionMode: prev.bankDeductionMode || "pct",
      bankDeductionPct: prev.bankDeductionPct !== undefined ? Number(prev.bankDeductionPct) : 0.1,
      bankDeductionFlat: 0.00,
      rows: []
    };
    vlcProState.step = 1;
    vlcProState.maxUnlocked = 1;
    vlcProState.rateEnteredOnce = false;
    vlcProState.scEnteredOnce = false;
    vlcProState.editingIdx = null;
    MilkStore.save(state);

    const rowDateEl = document.getElementById("vlc-pro-row-date");
    const rowTimeEl = document.getElementById("vlc-pro-row-time");
    const rowRateEl = document.getElementById("vlc-pro-row-rate");
    if (rowDateEl) rowDateEl.value = todayStr;
    if (rowTimeEl) rowTimeEl.value = state.shift === "morning" ? "M" : "E";
    if (rowRateEl) rowRateEl.value = fixedRate.toFixed(2);

    switchView("vlc-pro");
    renderVlcProBill();
    flashCard(".vlc-pro-controls-card");
    setTimeout(() => goToVlcProStep(1, true), 60);
    MilkAnim.toast(
      isEn() ? "Opened New VLC Pro Data Bill (95/5 Formula) — Enter Rate & S.C." : "नया VLC Pro Data बिल (95/5 फॉर्मूला) — रेट व S.C. भरें!",
      "info"
    );
  }

  function switchView(viewId) {
    activeView = viewId;
    document.querySelectorAll(".nav-item, .mobile-bottom-item").forEach(n => {
      n.classList.toggle("active", n.dataset.view === viewId);
    });
    positionNavIndicator();
    if (window.innerWidth <= 820) window.scrollTo({ top: 0, behavior: "smooth" });

    document.querySelectorAll(".view").forEach(v => {
      v.classList.toggle("active", v.id === `view-${viewId}`);
    });

    updateViewHeader();

    if (viewId === "dashboard") renderDashboard();
    if (viewId === "billing") renderPOS();
    if (viewId === "customers") renderCustomers();
    if (viewId === "collection") renderCollection();
    if (viewId === "reports") renderReports();
    if (viewId === "vlc") renderVlcBill();
    if (viewId === "vlc-pro") renderVlcProBill();
  }

  function positionNavIndicator() {
    const activeBtn = document.querySelector(".nav-item.active");
    const indicator = document.querySelector(".nav-indicator");
    if (!activeBtn || !indicator) return;
    indicator.style.transform = `translateY(${activeBtn.offsetTop}px)`;
    indicator.style.height = `${activeBtn.offsetHeight}px`;
  }

  function bindGlobalActions() {
    document.querySelectorAll("#lang-switcher .lang-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        applyLanguage(btn.dataset.lang, true);
      });
    });

    document.getElementById("theme-toggle")?.addEventListener("click", () => {
      state.theme = state.theme === "light" ? "dark" : "light";
      applyTheme(state.theme);
      MilkStore.save(state);
    });

    document.querySelectorAll(".shift-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.shift = btn.dataset.shift;
        applyShift(state.shift);
        if (posState.editingCartIdx === null) {
          posState.rowTime = state.shift === "morning" ? "M" : "E";
          posState.datetime = `${posState.rowDate || new Date().toLocaleDateString("en-GB")} ${posState.rowTime}`;
        }
        MilkStore.save(state);
        renderWizardUI();
        renderReceipt();
        MilkAnim.toast(
          isEn()
            ? `Switched to ${state.shift === "morning" ? "Morning ☀️" : "Evening 🌙"} Shift`
            : `${state.shift === "morning" ? "सुबह ☀️" : "शाम 🌙"} शिफ्ट सक्रिय`,
          "info"
        );
      });
    });

    document.getElementById("reset-demo-btn")?.addEventListener("click", () => {
      const currentLang = state.lang;
      state = MilkStore.reset();
      state.lang = currentLang;
      MilkStore.save(state);
      applyLanguage(state.lang, false);
      applyTheme(state.theme);
      applyShift(state.shift);
      renderAll();
      MilkAnim.toast(isEn() ? "Demo data restored!" : "डेमो डेटा सफलतापूर्वक रीसेट हो गया!", "success");
    });

    document.querySelectorAll(".close-modal").forEach(btn => {
      btn.addEventListener("click", () => {
        const modal = document.getElementById(btn.dataset.close);
        if (modal) modal.hidden = true;
      });
    });

    document.getElementById("close-ledger-drawer")?.addEventListener("click", () => {
      document.getElementById("ledger-drawer").hidden = true;
    });
  }

  function applyLanguage(lang, notify = true) {
    state.lang = lang === "en" ? "en" : "hi";
    MilkStore.save(state);
    const sw = document.getElementById("lang-switcher");
    if (sw) sw.setAttribute("data-active", state.lang);
    document.querySelectorAll("#lang-switcher .lang-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.lang === state.lang);
    });

    MilkI18n.applyStatic(state.lang);
    updateViewHeader();
    renderAll();
    positionNavIndicator();

    if (notify) {
      MilkAnim.toast(state.lang === "en" ? "Language switched to English" : "भाषा हिंदी में बदल गई", "info");
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
  }

  function applyShift(shift) {
    const sw = document.querySelector(".shift-switcher");
    if (sw) sw.setAttribute("data-active", shift);
    document.querySelectorAll(".shift-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.shift === shift);
    });
  }

  function renderAll() {
    renderDashboard();
    renderPOS();
    renderCustomers();
    renderCollection();
    renderReports();
    renderVlcBill();
    renderVlcProBill();
  }

  // =========================================================================
  // 1. Dashboard View
  // =========================================================================
  function renderDashboard() {
    const totalVolume = state.invoices.reduce((sum, inv) => sum + inv.items.reduce((s, i) => s + i.qty, 0), 1020);
    const todayAmount = state.invoices.reduce((sum, inv) => sum + inv.subtotal, 63500);
    const totalPending = state.accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
    const dueCount = state.accounts.filter(a => a.balance > 0).length;

    MilkAnim.animateCounter(document.getElementById("kpi-litres"), totalVolume, { suffix: " KG" });
    MilkAnim.animateCounter(document.getElementById("kpi-revenue"), todayAmount, { prefix: "₹" });
    MilkAnim.animateCounter(document.getElementById("kpi-dues"), totalPending, { prefix: "₹" });
    MilkAnim.animateCounter(document.getElementById("kpi-customers"), state.accounts.length);
    document.getElementById("kpi-due-count").textContent = isEn() ? `${dueCount} Due` : `${dueCount} बकाया`;

    MilkAnim.renderSparkline("spark-litres", [800, 855, 805, 895, 935, 1015, totalVolume], "#0ea5e9");
    MilkAnim.renderSparkline("spark-revenue", [50880, 54440, 51400, 57000, 59480, 64600, todayAmount], "#10b981");
    MilkAnim.renderSparkline("spark-dues", [4200, 3900, 3600, 3850, 3500, 3400, totalPending], "#f59e0b");
    MilkAnim.renderSparkline("spark-customers", [4, 4, 5, 5, 6, 6, state.accounts.length], "#8b5cf6");

    const svg = document.getElementById("weekly-chart-svg");
    const tooltip = document.getElementById("chart-tooltip");
    MilkAnim.renderWeeklyChart(svg, tooltip, state.weekly, chartMetric, state.lang);

    document.querySelectorAll("#chart-metric-toggle .seg-btn").forEach(btn => {
      btn.onclick = () => {
        chartMetric = btn.dataset.metric;
        document.querySelectorAll("#chart-metric-toggle .seg-btn").forEach(b => b.classList.toggle("active", b === btn));
        MilkAnim.renderWeeklyChart(svg, tooltip, state.weekly, chartMetric, state.lang);
      };
    });

    const cowPct = Math.max(8, Math.min(98, Math.round((state.tanks.cow / state.tanks.cowMax) * 100)));
    const bufPct = Math.max(8, Math.min(98, Math.round((state.tanks.buffalo / state.tanks.buffaloMax) * 100)));
    document.getElementById("tank-cow-fill").style.setProperty("--level", `${cowPct}%`);
    document.getElementById("tank-cow-pct").textContent = `${cowPct}%`;
    document.getElementById("tank-cow-litres").textContent = `${state.tanks.cow.toFixed(0)} KG`;

    document.getElementById("tank-buffalo-fill").style.setProperty("--level", `${bufPct}%`);
    document.getElementById("tank-buffalo-pct").textContent = `${bufPct}%`;
    document.getElementById("tank-buffalo-litres").textContent = `${state.tanks.buffalo.toFixed(0)} KG`;

    const totalStock = Math.round(state.tanks.cow + state.tanks.buffalo);
    const totalPct = Math.min(100, Math.round((totalStock / 2000) * 100));
    const sbBar = document.getElementById("sidebar-tank-bar");
    const sbTxt = document.getElementById("sidebar-tank-text");
    if (sbBar) sbBar.style.width = `${totalPct}%`;
    if (sbTxt) sbTxt.textContent = isEn() ? `${totalStock.toLocaleString("en-IN")} / 2,000 KG Stock` : `${totalStock.toLocaleString("en-IN")} / 2,000 KG स्टॉक`;

    const tbody = document.getElementById("recent-bills-tbody");
    tbody.innerHTML = state.invoices.slice(0, 5).map(inv => {
      const first = inv.items[0];
      const summary = first ? `${first.qty} ${unitLabel(first.unit)} (${first.fat}% ${isEn() ? "Fat" : "फैट"})` : "--";
      const badgeCls = inv.status === "paid" ? "status-paid" : "status-credit";
      const badgeText = inv.status === "paid" ? t("statusPaid") : (isEn() ? "Due" : "बकाया");
      const scCode = scDisplay(inv.sc || (first && first.sc) || "101");
      return `
        <tr>
          <td><strong class="mono-sm">#${inv.id}</strong></td>
          <td>${scCode}</td>
          <td>${summary}</td>
          <td>${inv.shift === "morning" ? `☀️ ${t("morningWord")}` : `🌙 ${t("eveningWord")}`}</td>
          <td><strong>₹${inv.subtotal.toLocaleString("en-IN")}</strong></td>
          <td><span class="status-pill ${badgeCls}">${badgeText}</span></td>
        </tr>
      `;
    }).join("");

    const quickCards = document.getElementById("quick-rate-cards");
    const quickActions = isEn()
      ? [
          { title: "Private Entry (Buffalo Milk)", sub: "Manual Date & Time, Fixed Rate & Fat %", emoji: "🐃", action: "private", milk: "buffalo" },
          { title: "Private Entry (Cow Milk)", sub: "Morning / Evening Private entry", emoji: "🐄", action: "private", milk: "cow" },
          { title: "VLC Milk Bill Statement", sub: "KG-FAT, KG-SNF & Dot-Matrix PDF (52/48)", emoji: "🧾", action: "vlc" },
          { title: "VLC Pro Data Bill (95/5)", sub: "CLR, Head-Load, Bank Deduction & Net Payable", emoji: "📊", goto: "vlc-pro" },
          { title: "Check Fat + SNF Rate", sub: "Live quality rate calculator", emoji: "🧪", goto: "collection" }
        ]
      : [
          { title: "निजी एंट्री (भैंस का दूध)", sub: "मैनुअल तारीख-समय, फिक्स्ड रेट व फैट %", emoji: "🐃", action: "private", milk: "buffalo" },
          { title: "निजी एंट्री (गाय का दूध)", sub: "सुबह / शाम निजी खाता एंट्री", emoji: "🐄", action: "private", milk: "cow" },
          { title: "VLC मिल्क बिल स्टेटमेंट", sub: "KG-FAT, KG-SNF व प्रिंट/PDF (52/48)", emoji: "🧾", action: "vlc" },
          { title: "VLC Pro Data बिल (95/5)", sub: "CLR, Head-Load, Bank Deduction व Net Payable", emoji: "📊", goto: "vlc-pro" },
          { title: "फैट + SNF रेट जांचें", sub: "लाइव गुणवत्ता मूल्य कैलकुलेटर", emoji: "🧪", goto: "collection" }
        ];

    quickCards.innerHTML = quickActions.map((qa, i) => `
      <div class="rate-item" data-qa="${i}">
        <div class="rate-item-left">
          <div class="rate-emoji">${qa.emoji}</div>
          <div>
            <strong style="font-size:0.9rem;display:block;">${qa.title}</strong>
            <small style="color:var(--text-muted);font-size:0.75rem;">${qa.sub}</small>
          </div>
        </div>
        <span class="rate-price">${isEn() ? "Open →" : "खोलें →"}</span>
      </div>
    `).join("");

    quickCards.querySelectorAll(".rate-item").forEach(item => {
      item.addEventListener("click", () => {
        const qa = quickActions[Number(item.dataset.qa)];
        if (qa.goto) {
          switchView(qa.goto);
        } else if (qa.action === "vlc") {
          openNewVlcEntry();
        } else {
          posState.milkId = qa.milk;
          const milk = state.milkTypes.find(m => m.id === posState.milkId);
          if (milk) {
            posState.fat = milk.defaultFat;
          }
          openNewPrivateEntry();
        }
      });
    });
  }

  // =========================================================================
  // 2. Private Milk Entry & Progressive Wizard POS View (No SNF)
  // =========================================================================
  function getStepFocusTarget(step) {
    if (step === 2) {
      return document.querySelector(`#pos-me-toggle .me-pill[data-time="${posState.rowTime === "E" ? "E" : "M"}"]`)
        || document.querySelector("#pos-me-toggle .me-pill");
    }
    const map = {
      1: "pos-date-input",
      3: "pos-rate-input",
      4: "pos-sc-input",
      5: "pos-qty-input",
      6: "pos-fat-input",
      7: "pos-add-item-btn"
    };
    return document.getElementById(map[step]);
  }

  function resolveVisiblePrivateStep(stepNum) {
    let next = Math.max(1, Math.min(7, Number(stepNum) || 1));
    if (next === 3 && posState.rateEnteredOnce) next = 4;
    if (next === 4 && posState.scEnteredOnce) next = 5;
    return next;
  }

  function goToStep(stepNum, shouldFocus = true) {
    const next = resolveVisiblePrivateStep(stepNum);
    posState.wizardStep = next;
    posState.wizardMaxUnlocked = Math.max(posState.wizardMaxUnlocked, next);
    renderWizardUI();

    if (shouldFocus) {
      const target = getStepFocusTarget(next);
      if (target) {
        target.focus();
        if (typeof target.select === "function") target.select();
      }
    }
  }

  function commitPosScName() {
    const name = document.getElementById("pos-sc-name")?.value.trim();
    if (!name) return;
    posState.sc = document.getElementById("pos-sc-input")?.value.trim() || posState.sc;
    const rec = saveScName(posState.sc, name, { createAccount: true });
    const acc = state.accounts.find(a => String(a.code) === String(posState.sc).trim());
    if (acc) posState.accountId = acc.id;
    if (rec) {
      MilkAnim.toast(isEn() ? `S.C. ${rec.code} saved as ${rec.name}` : `S.C. ${rec.code} का नाम सेव: ${rec.name}`, "success");
    }
  }

  function syncPosScNameField() {
    const nameInput = document.getElementById("pos-sc-name");
    const hint = document.getElementById("pos-sc-lookup");
    const rec = findScRecord(posState.sc);
    if (nameInput && document.activeElement !== nameInput) {
      nameInput.value = rec ? rec.name : (nameInput.value && !rec ? nameInput.value : "");
    }
    if (!hint) return;
    hint.classList.remove("found");
    if (!String(posState.sc || "").trim()) {
      hint.textContent = "";
      return;
    }
    if (rec) {
      hint.classList.add("found");
      hint.textContent = `${t("scFound")}: ${rec.name}`;
    } else {
      hint.textContent = t("scMissing");
    }
  }

  function advancePrivateWizard(fromStep, nextStep) {
    if (fromStep === 3) posState.rateEnteredOnce = true;
    if (fromStep === 4) {
      commitPosScName();
      posState.scEnteredOnce = true;
    }
    goToStep(nextStep, true);
  }

  function renderWizardUI() {
    const stepsWrap = document.getElementById("pos-wizard-steps");
    if (stepsWrap) stepsWrap.classList.toggle("expand-all", posState.expandAllSteps);

    let visibleIdx = 0;
    document.querySelectorAll("#pos-wizard-steps .wizard-step").forEach(el => {
      const s = Number(el.dataset.step);
      const isHidden = (s === 3 && posState.rateEnteredOnce) || (s === 4 && posState.scEnteredOnce);
      el.hidden = isHidden;
      if (!isHidden) {
        visibleIdx += 1;
        const badge = el.querySelector(".step-badge");
        if (badge) badge.textContent = String(visibleIdx);
      }
      el.classList.toggle("active", s === posState.wizardStep);
      el.classList.toggle("done", s < posState.wizardStep);
      el.classList.toggle("locked", s > posState.wizardMaxUnlocked);
    });

    let pillIdx = 0;
    document.querySelectorAll("#pos-wizard-stepper .wiz-pill").forEach(pill => {
      const s = Number(pill.dataset.stepJump);
      const isHidden = (s === 3 && posState.rateEnteredOnce) || (s === 4 && posState.scEnteredOnce);
      pill.hidden = isHidden;
      if (!isHidden) {
        pillIdx += 1;
        const numSpan = pill.querySelector("span");
        if (numSpan) numSpan.textContent = String(pillIdx);
      }
      pill.classList.toggle("active", s === posState.wizardStep);
      pill.classList.toggle("done", s < posState.wizardStep);
    });

    const activeTime = posState.rowTime === "E" ? "E" : "M";
    document.querySelectorAll("#pos-me-toggle .me-pill").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.time === activeTime);
    });

    const expandBtn = document.getElementById("pos-expand-toggle");
    if (expandBtn) {
      expandBtn.textContent = posState.expandAllSteps ? t("stepByStepMode") : t("showAllSteps");
    }

    // Update collapsed step summary badges
    const s1 = document.getElementById("sum-step-1");
    const s2 = document.getElementById("sum-step-2");
    const s3 = document.getElementById("sum-step-3");
    const s4 = document.getElementById("sum-step-4");
    const s5 = document.getElementById("sum-step-5");
    const s6 = document.getElementById("sum-step-6");
    const s7 = document.getElementById("sum-step-7");
    if (s1) s1.textContent = posState.rowDate || new Date().toLocaleDateString("en-GB");
    if (s2) s2.textContent = activeTime === "E" ? `E (${t("eveningWord")})` : `M (${t("morningWord")})`;
    if (s3) s3.textContent = `₹${Number(posState.rate || 0).toFixed(2)}`;
    if (s4) s4.textContent = scDisplay(posState.sc || "101");
    if (s5) s5.textContent = `${posState.qty.toFixed(1)} ${unitLabel(posState.unit)}`;
    if (s6) s6.textContent = `${posState.fat.toFixed(1)}%`;
    if (s7) s7.textContent = `₹${Math.round(posState.rate * posState.qty * 100) / 100}`;
  }

  function bindPOS() {
    const dateInput = document.getElementById("pos-date-input");
    dateInput?.addEventListener("input", e => {
      posState.rowDate = e.target.value.trim();
      posState.datetime = `${posState.rowDate} ${posState.rowTime || "M"}`.trim();
      renderWizardUI();
      renderReceipt();
    });

    document.getElementById("pos-now-btn")?.addEventListener("click", () => {
      const today = new Date().toLocaleDateString("en-GB");
      posState.rowDate = today;
      posState.datetime = `${today} ${posState.rowTime || "M"}`;
      if (dateInput) {
        dateInput.value = today;
        dateInput.focus();
      }
      renderWizardUI();
      renderReceipt();
    });

    const selectPosTime = timeCode => {
      posState.rowTime = timeCode === "E" ? "E" : "M";
      posState.datetime = `${posState.rowDate || new Date().toLocaleDateString("en-GB")} ${posState.rowTime}`;
      state.shift = posState.rowTime === "M" ? "morning" : "evening";
      applyShift(state.shift);
      MilkStore.save(state);
      renderWizardUI();
      renderReceipt();
    };

    document.querySelectorAll("#pos-me-toggle .me-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        selectPosTime(btn.dataset.time);
      });
      btn.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          selectPosTime(btn.dataset.time);
          pendingEnterKeyupFromInput = true;
          advancePrivateWizard(2, 3);
        } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          const nextTime = btn.dataset.time === "M" ? "E" : "M";
          selectPosTime(nextTime);
          document.querySelector(`#pos-me-toggle .me-pill[data-time="${nextTime}"]`)?.focus();
        }
      });
    });

    document.getElementById("pos-sc-input")?.addEventListener("input", e => {
      posState.sc = e.target.value;
      const matched = state.accounts.find(a => String(a.code) === posState.sc.trim());
      if (matched) posState.accountId = matched.id;
      const nameInput = document.getElementById("pos-sc-name");
      const rec = findScRecord(posState.sc);
      if (nameInput) nameInput.value = rec ? rec.name : "";
      syncPosScNameField();
      renderWizardUI();
      renderReceipt();
    });

    document.getElementById("pos-sc-name")?.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        pendingEnterKeyupFromInput = true;
        advancePrivateWizard(4, 5);
      }
    });

    // Step-by-step Enter key & Next buttons
    document.querySelectorAll(".step-enter-input").forEach(input => {
      input.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          const fromStep = Number(input.dataset.stepFrom);
          const next = Number(input.dataset.next);
          if (next) {
            pendingEnterKeyupFromInput = true;
            advancePrivateWizard(fromStep, next);
          }
        }
      });
    });

    document.querySelectorAll(".step-next-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const fromStep = Number(btn.dataset.stepFrom);
        const next = Number(btn.dataset.next);
        if (next) advancePrivateWizard(fromStep, next);
      });
    });

    document.querySelectorAll("[data-step-jump]").forEach(el => {
      el.addEventListener("click", () => {
        const step = Number(el.dataset.stepJump);
        goToStep(step, true);
      });
    });

    document.getElementById("pos-expand-toggle")?.addEventListener("click", () => {
      posState.expandAllSteps = !posState.expandAllSteps;
      renderWizardUI();
    });

    document.querySelectorAll("#unit-toggle .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        posState.unit = btn.dataset.unit;
        document.querySelectorAll("#unit-toggle .seg-btn").forEach(b => b.classList.toggle("active", b === btn));
        updatePOSLinePreview();
      });
    });

    const qtyInput = document.getElementById("pos-qty-input");
    const updateQty = val => {
      posState.qty = Math.max(0.5, Math.round(val * 2) / 2);
      if (document.activeElement !== qtyInput) {
        qtyInput.value = posState.qty.toFixed(1);
      }
      document.querySelectorAll(".qty-presets .chip-btn").forEach(b => {
        b.classList.toggle("active", parseFloat(b.dataset.qty) === posState.qty);
      });
      updatePOSLinePreview();
    };

    document.getElementById("qty-minus")?.addEventListener("click", () => updateQty(posState.qty - 1));
    document.getElementById("qty-plus")?.addEventListener("click", () => updateQty(posState.qty + 1));
    qtyInput?.addEventListener("input", () => {
      const parsed = parseFloat(qtyInput.value);
      if (!Number.isNaN(parsed) && parsed > 0) {
        posState.qty = parsed;
        document.querySelectorAll(".qty-presets .chip-btn").forEach(b => {
          b.classList.toggle("active", parseFloat(b.dataset.qty) === posState.qty);
        });
        updatePOSLinePreview();
      }
    });

    document.querySelectorAll(".qty-presets .chip-btn").forEach(btn => {
      btn.addEventListener("click", () => updateQty(parseFloat(btn.dataset.qty)));
    });

    const fatSlider = document.getElementById("pos-fat-slider");
    const fatInput = document.getElementById("pos-fat-input");
    const rateInput = document.getElementById("pos-rate-input");

    fatSlider?.addEventListener("input", () => {
      posState.fat = parseFloat(fatSlider.value);
      updatePOSLinePreview();
    });

    fatInput?.addEventListener("input", () => {
      const val = parseFloat(fatInput.value);
      if (!Number.isNaN(val)) {
        posState.fat = Math.max(1.0, Math.min(15.0, val));
        updatePOSLinePreview();
      }
    });

    rateInput?.addEventListener("input", () => {
      const val = parseFloat(rateInput.value);
      if (!Number.isNaN(val) && val >= 0) {
        posState.rate = val;
        state.fixedRate = val;
        MilkStore.save(state);
        updatePOSLinePreview();
      }
    });

    document.getElementById("pos-add-item-btn")?.addEventListener("click", e => {
      if (e.detail === 0 && pendingEnterKeyupFromInput) {
        pendingEnterKeyupFromInput = false;
        return;
      }
      commitEntryAndAutoSave();
    });

    document.getElementById("clear-cart-btn")?.addEventListener("click", () => {
      posState.cart = [];
      posState.editingCartIdx = null;
      renderCartAndReceipt();
      autoSaveBill(true);
    });

    const paidInput = document.getElementById("pos-paid-amount");
    paidInput?.addEventListener("input", e => {
      posState.paidAmount = Math.max(0, parseFloat(e.target.value) || 0);
      renderReceipt();
    });
    paidInput?.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        autoSaveBill(false);
      }
    });

    document.querySelectorAll("#pos-payment-mode .pay-pill").forEach(btn => {
      btn.addEventListener("click", () => {
        posState.paymentMode = btn.dataset.mode;
        document.querySelectorAll("#pos-payment-mode .pay-pill").forEach(b => b.classList.toggle("active", b === btn));
        if (posState.paymentMode === "credit") {
          posState.paidAmount = 0;
          document.getElementById("pos-paid-amount").value = 0;
        }
        renderReceipt();
        if (posState.cart.length) autoSaveBill(true);
      });
    });

    document.getElementById("generate-bill-btn")?.addEventListener("click", handleCompleteBill);
    document.getElementById("print-bill-btn")?.addEventListener("click", () => {
      document.body.classList.remove("print-report");
      window.print();
    });
  }

  function editCartRow(idx) {
    const item = posState.cart[idx];
    if (!item) return;
    posState.editingCartIdx = idx;
    posState.sc = item.sc || posState.sc || "101";
    posState.qty = Number(item.qty || 10);
    posState.unit = item.unit || "KG";
    posState.fat = Number(item.fat || 7.2);
    posState.rate = Number(item.rate || state.fixedRate || 60.00);
    posState.rowDate = item.date || posState.rowDate || new Date().toLocaleDateString("en-GB");
    posState.rowTime = String(item.time || posState.rowTime || "M").toUpperCase().startsWith("E") ? "E" : "M";
    posState.datetime = `${posState.rowDate} ${posState.rowTime}`;
    posState.rateEnteredOnce = true;
    posState.scEnteredOnce = true;
    posState.wizardMaxUnlocked = 7;

    const dateInput = document.getElementById("pos-date-input");
    const scInput = document.getElementById("pos-sc-input");
    const qtyInput = document.getElementById("pos-qty-input");
    if (dateInput) dateInput.value = posState.rowDate;
    if (scInput) scInput.value = posState.sc;
    if (qtyInput) qtyInput.value = posState.qty.toFixed(1);
    document.querySelectorAll("#unit-toggle .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.unit === posState.unit));

    updatePOSLinePreview();
    renderCartAndReceipt();
    goToStep(5, true);
    MilkAnim.toast(isEn() ? `Editing Row #${idx + 1} — press Enter to auto-save` : `एंट्री #${idx + 1} एडिट मोड में — Enter से ऑटो सेव होगा`, "info");
  }

  function commitEntryAndAutoSave() {
    const rate = Number(posState.rate) || Number(state.fixedRate) || 60.00;
    const total = Math.round(rate * posState.qty * 100) / 100;
    const rowDate = String(posState.rowDate || "").trim() || new Date().toLocaleDateString("en-GB");
    const rowTime = posState.rowTime === "E" ? "E" : "M";
    posState.rowDate = rowDate;
    posState.rowTime = rowTime;
    posState.datetime = `${rowDate} ${rowTime}`;
    const entryObj = {
      id: posState.fat >= 5.5 ? "buffalo" : "cow",
      sc: posState.sc || "101",
      date: rowDate,
      time: rowTime,
      qty: posState.qty,
      unit: posState.unit,
      fat: posState.fat,
      rate,
      total
    };

    posState.rateEnteredOnce = true;
    posState.scEnteredOnce = true;

    const wasEditing = posState.editingCartIdx !== null && posState.cart[posState.editingCartIdx];
    if (wasEditing) {
      posState.cart[posState.editingCartIdx] = entryObj;
      posState.editingCartIdx = null;
    } else {
      posState.cart.push(entryObj);
    }

    renderCartAndReceipt();
    autoSaveBill(false, wasEditing);
    goToStep(1, true);
  }

  function autoSaveBill(silent = false, wasEditing = false) {
    if (!posState.cart.length) return;
    const subtotal = Math.round(posState.cart.reduce((s, i) => s + Number(i.total || 0), 0) * 100) / 100;
    const paidAmount = posState.paidAmount;
    const netBalance = Math.round((subtotal - paidAmount) * 100) / 100;
    const dateLabel = parseManualDateTime(posState.datetime).dateLabel;

    let targetInv = posState.activeInvoiceId
      ? state.invoices.find(i => i.id === posState.activeInvoiceId)
      : null;

    if (!targetInv) {
      const billId = `MILK-${state.nextBillNum}`;
      state.nextBillNum += 1;
      posState.activeInvoiceId = billId;
      targetInv = {
        id: billId,
        sc: posState.sc || "101",
        dateLabel,
        shift: state.shift,
        entryType: "private",
        accountId: posState.accountId || "p1",
        accountName: scNameOf(posState.sc) || `S.C. ${posState.sc || "101"}`,
        accountType: "private",
        items: structuredClone(posState.cart),
        subtotal,
        prevBalance: 0,
        paidAmount,
        netBalance,
        paymentMode: posState.paymentMode,
        status: netBalance <= 0 ? "paid" : "credit"
      };
      state.invoices.unshift(targetInv);
    } else {
      targetInv.sc = posState.sc || targetInv.sc || "101";
      targetInv.dateLabel = dateLabel;
      targetInv.shift = state.shift;
      targetInv.accountName = scNameOf(targetInv.sc) || `S.C. ${targetInv.sc}`;
      targetInv.items = structuredClone(posState.cart);
      targetInv.subtotal = subtotal;
      targetInv.paidAmount = paidAmount;
      targetInv.netBalance = netBalance;
      targetInv.paymentMode = posState.paymentMode;
      targetInv.status = netBalance <= 0 ? "paid" : "credit";
    }

    MilkStore.save(state);
    const billBadgeEl = document.getElementById("pos-bill-number");
    if (billBadgeEl) billBadgeEl.textContent = `#${targetInv.id}`;

    const pill = document.getElementById("pos-autosave-pill");
    if (pill) {
      pill.textContent = t("autoSavedDone");
      pill.classList.remove("saved-pulse");
      void pill.offsetWidth;
      pill.classList.add("saved-pulse");
    }

    renderDashboard();
    renderReports();

    if (!silent) {
      MilkAnim.toast(
        wasEditing
          ? (isEn() ? `Updated & Auto-Saved #${targetInv.id}!` : `एंट्री अपडेट होकर #${targetInv.id} ऑटो सेव हो गया!`)
          : (isEn() ? `Auto-Saved Bill #${targetInv.id} (₹${subtotal})!` : `बिल #${targetInv.id} (₹${subtotal}) ऑटो सेव हो गया!`),
        "success"
      );
    }
  }

  function renderPOS() {
    const activeBillTag = posState.activeInvoiceId ? `#${posState.activeInvoiceId}` : `#MILK-${state.nextBillNum}`;
    const billBadgeEl = document.getElementById("pos-bill-number");
    if (billBadgeEl) billBadgeEl.textContent = activeBillTag;

    const dateInput = document.getElementById("pos-date-input");
    if (dateInput && document.activeElement !== dateInput) {
      dateInput.value = posState.rowDate || new Date().toLocaleDateString("en-GB");
    }

    const scInput = document.getElementById("pos-sc-input");
    if (scInput && document.activeElement !== scInput) scInput.value = posState.sc;
    syncPosScNameField();

    updatePOSLinePreview();
    renderWizardUI();
    renderCartAndReceipt();
  }

  function updatePOSLinePreview() {
    document.getElementById("pos-fat-slider").value = Math.min(9.5, Math.max(3.0, posState.fat));
    const fatInput = document.getElementById("pos-fat-input");
    const rateInput = document.getElementById("pos-rate-input");
    if (fatInput && document.activeElement !== fatInput) fatInput.value = posState.fat.toFixed(1);
    document.getElementById("pos-rate-unit").textContent = unitLabel(posState.unit);

    if (rateInput && document.activeElement !== rateInput) {
      rateInput.value = Number(posState.rate).toFixed(2);
    }

    const lineTotal = Math.round(posState.rate * posState.qty * 100) / 100;
    document.getElementById("pos-line-preview").textContent = `₹${lineTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    renderWizardUI();
  }

  function renderCartAndReceipt() {
    document.getElementById("cart-count").textContent = posState.cart.length;
    const cartEl = document.getElementById("pos-cart-list");
    const addBtn = document.getElementById("pos-add-item-btn");
    if (addBtn) {
      addBtn.textContent = posState.editingCartIdx !== null ? t("updateSaveBtn") : t("addToBillBtn");
    }

    if (!posState.cart.length) {
      cartEl.innerHTML = `<div style="text-align:center;padding:12px;color:var(--text-muted);font-size:0.82rem;">${isEn() ? "No milk entries added yet." : "अभी कोई दूध एंट्री नहीं जोड़ी गई है।"}</div>`;
    } else {
      cartEl.innerHTML = posState.cart.map((item, idx) => `
        <div class="cart-item ${posState.editingCartIdx === idx ? "editing" : ""}">
          <div class="cart-item-info">
            <strong>${scDisplay(item.sc || posState.sc || "101")} · ${item.fat}% ${isEn() ? "Fat" : "फैट"}</strong>
            <small>${item.qty} ${unitLabel(item.unit)} × ₹${Number(item.rate).toFixed(2)}</small>
          </div>
          <div class="cart-item-right">
            <span>₹${item.total}</span>
            <button type="button" class="edit-item-btn" data-edit-idx="${idx}" title="Edit">✎</button>
            <button type="button" class="remove-item-btn" data-idx="${idx}" title="Delete">×</button>
          </div>
        </div>
      `).join("");

      cartEl.querySelectorAll(".edit-item-btn").forEach(btn => {
        btn.addEventListener("click", () => editCartRow(Number(btn.dataset.editIdx)));
      });

      cartEl.querySelectorAll(".remove-item-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.idx);
          posState.cart.splice(idx, 1);
          if (posState.editingCartIdx === idx) posState.editingCartIdx = null;
          renderCartAndReceipt();
          if (posState.cart.length) autoSaveBill(true);
        });
      });
    }

    renderReceipt();
  }

  function renderReceipt() {
    document.getElementById("rec-sc").textContent = posState.sc || "101";
    const recSn = document.getElementById("rec-sn");
    if (recSn) recSn.textContent = scNameOf(posState.sc) || document.getElementById("pos-sc-name")?.value.trim() || "—";

    const headerDate = String(posState.rowDate || "").trim() || parseManualDateTime(posState.datetime).headerDate;
    document.getElementById("rec-date").textContent = headerDate;

    const itemsWrap = document.getElementById("rec-items");
    const totalsFoot = document.getElementById("rec-table-totals");

    let totalWt = 0;
    let totalKgFat = 0;
    let totalVal = 0;

    if (!posState.cart.length) {
      itemsWrap.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:10px 0;">— ${isEn() ? "Add milk entry" : "दूध एंट्री जोड़ें"} —</td></tr>`;
      totalsFoot.innerHTML = "";
    } else {
      itemsWrap.innerHTML = posState.cart.map((item, idx) => {
        const rowDate = item.date || headerDate;
        const rowTime = item.time || (posState.rowTime === "E" ? "E" : "M");
        const wt = Number(item.qty || 0);
        const fat = Number(item.fat || 0);
        const kgFat = (wt * fat) / 100;
        const val = Number(item.total || 0);

        totalWt += wt;
        totalKgFat += kgFat;
        totalVal += val;

        return `
          <tr data-edit-row="${idx}" class="${posState.editingCartIdx === idx ? "editing-row" : ""}" title="${isEn() ? "Click to edit this entry" : "एडिट करने के लिए क्लिक करें"}">
            <td>${rowDate}</td>
            <td>${rowTime}</td>
            <td>${fmtNum(wt)}</td>
            <td>${fat.toFixed(2)}</td>
            <td>${fmtNum(kgFat)}</td>
            <td>${Number(item.rate).toFixed(2)}</td>
            <td>${fmtNum(val)}</td>
          </tr>
        `;
      }).join("");

      itemsWrap.querySelectorAll("tr[data-edit-row]").forEach(row => {
        row.addEventListener("click", () => editCartRow(Number(row.dataset.editRow)));
      });

      totalsFoot.innerHTML = `
        <tr>
          <td colspan="2">TOTALS :</td>
          <td>${fmtNum(totalWt)}</td>
          <td></td>
          <td>${fmtNum(totalKgFat)}</td>
          <td></td>
          <td>${fmtNum(totalVal)}</td>
        </tr>
      `;
    }

    const subtotal = posState.cart.reduce((s, i) => s + i.total, 0);
    const paid = posState.paidAmount;
    const netBal = subtotal - paid;

    document.getElementById("rec-subtotal").textContent = `₹${subtotal.toFixed(2)}`;
    document.getElementById("rec-paid").textContent = `-₹${paid.toFixed(2)}`;
    document.getElementById("rec-total").textContent = netBal < 0
      ? `₹${Math.abs(netBal).toFixed(2)} ${isEn() ? "Adv" : "एडवांस"}`
      : `₹${netBal.toFixed(2)}`;

    const stamp = document.getElementById("receipt-stamp");
    if (netBal < 0) {
      stamp.textContent = t("stampAdvance");
      stamp.classList.remove("khata");
    } else if (netBal === 0) {
      stamp.textContent = subtotal > 0 ? t("stampPaid") : t("stampClear");
      stamp.classList.remove("khata");
    } else {
      stamp.textContent = t("stampDue");
      stamp.classList.add("khata");
    }
  }

  function handleCompleteBill() {
    if (!posState.cart.length) {
      MilkAnim.toast(isEn() ? "Please add at least one milk entry." : "कृपया कम से कम एक दूध एंट्री जोड़ें।", "warn");
      return;
    }

    autoSaveBill(true);
    const savedId = posState.activeInvoiceId || `MILK-${state.nextBillNum}`;
    const subtotal = Math.round(posState.cart.reduce((s, i) => s + i.total, 0) * 100) / 100;

    const stamp = document.getElementById("receipt-stamp");
    stamp.classList.remove("stamped");
    void stamp.offsetWidth;
    stamp.classList.add("stamped");
    MilkAnim.burstCelebration();
    MilkAnim.toast(
      isEn() ? `Bill #${savedId} (₹${subtotal}) saved! Ready for next bill.` : `बिल #${savedId} (₹${subtotal}) सेव हो गया! नया बिल शुरू करें।`,
      "success"
    );

    setTimeout(() => {
      posState.activeInvoiceId = null;
      posState.editingCartIdx = null;
      posState.cart = [];
      posState.paidAmount = 0;
      posState.manualRate = false;
      document.getElementById("pos-paid-amount").value = 0;
      initPosDateTime();
      renderPOS();
      goToStep(1, true);
      renderDashboard();
      renderCustomers();
      renderCollection();
      renderReports();
    }, 950);
  }

  // =========================================================================
  // 3. Accounts (Farmer + Customer + Private) View
  // =========================================================================
  function bindCustomers() {
    document.getElementById("customer-search")?.addEventListener("input", renderCustomers);

    document.querySelectorAll("#customer-filter-pills .filter-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        accountFilter = pill.dataset.filter;
        document.querySelectorAll("#customer-filter-pills .filter-pill").forEach(p => p.classList.toggle("active", p === pill));
        renderCustomers();
      });
    });

    document.getElementById("open-add-customer-btn")?.addEventListener("click", () => {
      document.getElementById("customer-modal").hidden = false;
    });

    document.getElementById("add-customer-form")?.addEventListener("submit", e => {
      e.preventDefault();
      const newAcc = {
        id: "acc_" + Date.now(),
        code: String(101 + state.accounts.length),
        type: "private",
        name: document.getElementById("cust-name").value.trim(),
        phone: document.getElementById("cust-phone").value.trim(),
        route: document.getElementById("cust-route").value.trim(),
        pref: document.getElementById("cust-milk-pref").value,
        balance: parseFloat(document.getElementById("cust-opening-bal").value) || 0,
        totalVolume: 0,
        entriesCount: 0
      };
      state.accounts.unshift(newAcc);
      MilkStore.save(state);
      e.target.reset();
      document.getElementById("customer-modal").hidden = true;
      renderCustomers();
      renderPOS();
      renderDashboard();
      MilkAnim.toast(
        isEn() ? `${newAcc.name} (${accTypeLabel(newAcc.type)}) added!` : `${newAcc.name} (${accTypeLabel(newAcc.type)}) जोड़ा गया!`,
        "success"
      );
    });
  }

  function renderCustomers() {
    const query = (document.getElementById("customer-search")?.value || "").toLowerCase();
    const grid = document.getElementById("customers-grid");

    const list = state.accounts.filter(a => {
      const matchQuery = a.name.toLowerCase().includes(query) ||
        a.phone.includes(query) ||
        a.route.toLowerCase().includes(query);
      const matchFilter = accountFilter === "all" ||
        (accountFilter === "due" && a.balance > 0) ||
        (accountFilter === "settled" && a.balance <= 0);
      return matchQuery && matchFilter;
    });

    grid.innerHTML = list.map((a, idx) => {
      const initials = a.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
      const balText = a.balance > 0
        ? `₹${a.balance.toLocaleString("en-IN")} ${isEn() ? "Due" : "बकाया"}`
        : a.balance < 0
          ? `₹${Math.abs(a.balance).toLocaleString("en-IN")} ${isEn() ? "Adv" : "एडवांस"}`
          : (isEn() ? "Settled ✓" : "हिसाब साफ ✓");
      const balCls = a.balance > 0 ? "due" : "ok";

      return `
        <article class="cust-card" style="animation-delay:${idx * 0.05}s">
          <div class="cust-top">
            <div class="cust-avatar">${initials}</div>
            <div class="cust-info" style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <h3>${a.name}</h3>
                <span class="account-badge ${a.type}">${accTypeLabel(a.type)}</span>
              </div>
              <p>${a.route} · ${a.phone}</p>
            </div>
          </div>
          <div class="cust-stats">
            <div>
              <span class="cust-stat-label">${isEn() ? "Total Milk" : "कुल दूध"} (${milkName(a.pref)})</span>
              <span class="cust-stat-val">${a.totalVolume} KG (${a.entriesCount}×)</span>
            </div>
            <div>
              <span class="cust-stat-label">${isEn() ? "Balance / Advance" : "वर्तमान शेष / एडवांस"}</span>
              <span class="cust-stat-val ${balCls}">${balText}</span>
            </div>
          </div>
          <div class="cust-actions">
            <button class="btn btn-outline btn-sm" data-ledger="${a.id}">${isEn() ? "Ledger" : "खाता बही"}</button>
            <button class="btn btn-primary btn-sm" data-bill-cust="${a.id}">${isEn() ? "Milk Entry" : "दूध एंट्री"}</button>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-bill-cust]").forEach(btn => {
      btn.addEventListener("click", () => {
        const acc = state.accounts.find(a => a.id === btn.dataset.billCust);
        if (acc) {
          posState.accountId = acc.id;
          posState.entryType = "private";
          if (acc.code) posState.sc = acc.code;
        }
        switchView("billing");
      });
    });

    grid.querySelectorAll("[data-ledger]").forEach(btn => {
      btn.addEventListener("click", () => openLedgerDrawer(btn.dataset.ledger));
    });
  }

  function openLedgerDrawer(accId) {
    const acc = state.accounts.find(a => a.id === accId);
    if (!acc) return;
    document.getElementById("drawer-cust-name").textContent = `${acc.name} (${accTypeLabel(acc.type)})`;
    document.getElementById("drawer-cust-sub").textContent = `${acc.route} · ${acc.phone}`;

    const accInvoices = state.invoices.filter(i => i.accountId === acc.id);
    const balLabel = acc.balance > 0
      ? `₹${acc.balance.toLocaleString("en-IN")} ${isEn() ? "Due" : "बकाया"}`
      : acc.balance < 0
        ? `₹${Math.abs(acc.balance).toLocaleString("en-IN")} ${isEn() ? "Adv" : "एडवांस"}`
        : (isEn() ? "₹0 (Settled)" : "₹0 (साफ)");

    const body = document.getElementById("drawer-body-content");
    body.innerHTML = `
      <div class="cust-stats" style="margin-bottom:16px;">
        <div>
          <span class="cust-stat-label">${isEn() ? "Total Entries" : "कुल दूध एंट्री"}</span>
          <span class="cust-stat-val">${acc.totalVolume} KG (${acc.entriesCount}×)</span>
        </div>
        <div>
          <span class="cust-stat-label">${isEn() ? "Balance / Advance" : "शेष / एडवांस"}</span>
          <span class="cust-stat-val ${acc.balance > 0 ? "due" : "ok"}">${balLabel}</span>
        </div>
      </div>

      <form id="drawer-payment-form" style="background:var(--bg-surface-soft);padding:14px;border-radius:14px;border:1px solid var(--border-color);margin-bottom:18px;">
        <h4 style="font-size:0.86rem;margin-bottom:10px;">${isEn() ? "Record Payment / Advance" : "भुगतान / एडवांस दर्ज करें"}</h4>
        <div style="display:flex;gap:8px;">
          <input type="number" id="drawer-pay-input" class="input-control" min="1" step="1" placeholder="${isEn() ? "Amount (₹)" : "राशि (₹)"}" required />
          <button type="submit" class="btn btn-secondary btn-sm ripple-btn" style="white-space:nowrap;">${isEn() ? "Save" : "जमा करें"}</button>
        </div>
      </form>

      <h4 style="font-size:0.88rem;margin-bottom:10px;">${isEn() ? "Transaction History" : "लेन-देन इतिहास (खाता बही)"}</h4>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${accInvoices.length ? accInvoices.map(inv => `
          <div class="cart-item">
            <div class="cart-item-info">
              <strong>#${inv.id} · ${inv.dateLabel}</strong>
              <small>${inv.items.map(x => `${milkName(x.id || x.name)} ${x.qty} ${unitLabel(x.unit)} (${x.fat}% ${isEn() ? "Fat" : "फैट"})`).join(", ")}</small>
            </div>
            <div class="cart-item-right" style="flex-direction:column;align-items:flex-end;gap:2px;">
              <span>₹${inv.subtotal}</span>
              <small style="font-size:0.7rem;color:var(--text-muted);">${isEn() ? "Paid" : "जमा"}: ₹${inv.paidAmount}</small>
            </div>
          </div>
        `).join("") : `<p style="color:var(--text-muted);font-size:0.84rem;">${isEn() ? "No bills recorded yet." : "अभी कोई बिल रिकॉर्ड नहीं है।"}</p>`}
      </div>
    `;

    document.getElementById("drawer-payment-form")?.addEventListener("submit", e => {
      e.preventDefault();
      const amt = parseFloat(document.getElementById("drawer-pay-input").value) || 0;
      if (amt <= 0) return;
      acc.balance -= amt;
      MilkStore.save(state);
      MilkAnim.burstCelebration();
      MilkAnim.toast(
        isEn() ? `₹${amt} payment/advance recorded!` : `₹${amt} भुगतान/एडवांस सफलतापूर्वक दर्ज हुआ!`,
        "success"
      );
      openLedgerDrawer(acc.id);
      renderCustomers();
      renderDashboard();
      renderPOS();
    });

    document.getElementById("ledger-drawer").hidden = false;
  }

  // =========================================================================
  // 4. Fat & SNF Rate Chart View
  // =========================================================================
  let calcMilkType = "cow";

  function bindCollection() {
    document.querySelectorAll("#calc-type-toggle .seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        calcMilkType = btn.dataset.type;
        document.querySelectorAll("#calc-type-toggle .seg-btn").forEach(b => b.classList.toggle("active", b === btn));
        if (calcMilkType === "buffalo") {
          document.getElementById("calc-fat").value = 7.2;
          document.getElementById("calc-snf").value = 9.0;
          document.getElementById("calc-fat-input").value = "7.2";
          document.getElementById("calc-snf-input").value = "9.0";
        } else {
          document.getElementById("calc-fat").value = 4.4;
          document.getElementById("calc-snf").value = 8.5;
          document.getElementById("calc-fat-input").value = "4.4";
          document.getElementById("calc-snf-input").value = "8.5";
        }
        updateFatCalculator();
      });
    });

    ["calc-fat", "calc-snf", "calc-litres"].forEach(id => {
      document.getElementById(id)?.addEventListener("input", () => updateFatCalculator());
    });

    document.getElementById("calc-fat-input")?.addEventListener("input", e => {
      const val = parseFloat(e.target.value);
      if (!Number.isNaN(val)) {
        document.getElementById("calc-fat").value = Math.min(9.5, Math.max(3.0, val));
        updateFatCalculator(val, null);
      }
    });

    document.getElementById("calc-snf-input")?.addEventListener("input", e => {
      const val = parseFloat(e.target.value);
      if (!Number.isNaN(val)) {
        document.getElementById("calc-snf").value = Math.min(9.8, Math.max(7.5, val));
        updateFatCalculator(null, val);
      }
    });

    document.getElementById("add-collection-entry-btn")?.addEventListener("click", () => {
      const fat = parseFloat(document.getElementById("calc-fat-input").value) || parseFloat(document.getElementById("calc-fat").value);
      const snf = parseFloat(document.getElementById("calc-snf-input").value) || parseFloat(document.getElementById("calc-snf").value);
      const qty = parseFloat(document.getElementById("calc-litres").value);
      const rate = MilkStore.computeFatSnfRate(calcMilkType, fat, snf);
      state.collections.unshift({
        farmer: `${isEn() ? "Sample" : "सैंपल"} #${state.collections.length + 1}`,
        type: calcMilkType,
        fat,
        snf,
        qty,
        rate
      });
      MilkStore.save(state);
      renderCollection();
      MilkAnim.toast(isEn() ? `Logged ${qty} KG quality sample!` : `${qty} KG सैंपल गुणवत्ता लॉग में जुड़ा!`, "success");
    });
  }

  function updateFatCalculator(manualFat = null, manualSnf = null) {
    const fatInput = document.getElementById("calc-fat-input");
    const snfInput = document.getElementById("calc-snf-input");
    const fat = typeof manualFat === "number" ? manualFat : (document.activeElement === fatInput && !Number.isNaN(parseFloat(fatInput.value)) ? parseFloat(fatInput.value) : parseFloat(document.getElementById("calc-fat").value));
    const snf = typeof manualSnf === "number" ? manualSnf : (document.activeElement === snfInput && !Number.isNaN(parseFloat(snfInput.value)) ? parseFloat(snfInput.value) : parseFloat(document.getElementById("calc-snf").value));
    const litres = parseFloat(document.getElementById("calc-litres").value);

    if (fatInput && document.activeElement !== fatInput) fatInput.value = fat.toFixed(1);
    if (snfInput && document.activeElement !== snfInput) snfInput.value = snf.toFixed(1);
    document.getElementById("calc-litres-val").textContent = `${litres} KG`;

    const rate = MilkStore.computeFatSnfRate(calcMilkType, fat, snf);
    document.getElementById("calc-rate-output").textContent = `₹${rate.toFixed(2)}`;
    document.getElementById("calc-batch-payout").textContent = `₹${(rate * litres).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

    const pct = Math.min(1, Math.max(0.1, (rate - 35) / 55));
    document.getElementById("gauge-progress-arc").style.strokeDashoffset = String(415 - pct * 415);
  }

  function renderCollection() {
    updateFatCalculator();

    const fats = [3.5, 4.0, 4.5, 5.5, 6.5, 7.5];
    const snfs = [8.0, 8.5, 9.0, 9.5];
    const matrix = document.getElementById("rate-matrix-table");
    matrix.innerHTML = `
      <thead>
        <tr>
          <th>${isEn() ? "Fat \\ SNF" : "फैट \\ SNF"}</th>
          ${snfs.map(s => `<th>${s.toFixed(1)}%</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${fats.map(f => `
          <tr>
            <th>${f.toFixed(1)}%</th>
            ${snfs.map(s => `<td>₹${MilkStore.computeFatSnfRate(f >= 5.5 ? "buffalo" : "cow", f, s).toFixed(1)}</td>`).join("")}
          </tr>
        `).join("")}
      </tbody>
    `;

    document.getElementById("collection-tbody").innerHTML = state.collections.map(c => `
      <tr>
        <td><strong>${c.farmer}</strong></td>
        <td>${milkName(c.type)}</td>
        <td><span class="mono-sm">${c.fat}% / ${c.snf}%</span></td>
        <td>${c.qty} KG</td>
        <td>₹${c.rate.toFixed(2)}</td>
        <td><strong>₹${Math.round(c.qty * c.rate).toLocaleString("en-IN")}</strong></td>
      </tr>
    `).join("");
  }

  // =========================================================================
  // 5. Daily, Weekly, Monthly Reports & Bill PDF View
  // =========================================================================
  function bindReports() {
    document.querySelectorAll("#report-period-pills .filter-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        reportPeriod = pill.dataset.period;
        document.querySelectorAll("#report-period-pills .filter-pill").forEach(p => p.classList.toggle("active", p === pill));
        renderReports();
      });
    });

    document.querySelectorAll("#invoice-filter-pills .filter-pill").forEach(pill => {
      pill.addEventListener("click", () => {
        invoiceFilter = pill.dataset.status;
        document.querySelectorAll("#invoice-filter-pills .filter-pill").forEach(p => p.classList.toggle("active", p === pill));
        renderReports();
      });
    });

    document.getElementById("print-report-pdf-btn")?.addEventListener("click", () => {
      document.body.classList.add("print-report");
      window.print();
      setTimeout(() => document.body.classList.remove("print-report"), 500);
    });
  }

  function renderReports() {
    const periodMultiplier = reportPeriod === "daily" ? 1 : reportPeriod === "weekly" ? 7 : 30;
    const periodWord = isEn()
      ? { daily: "Daily", weekly: "Weekly", monthly: "Monthly" }[reportPeriod]
      : { daily: "दैनिक", weekly: "साप्ताहिक", monthly: "मासिक" }[reportPeriod];

    document.getElementById("report-donut-title").textContent = isEn()
      ? `${periodWord} Milk Breakdown (Private + VLC + ProData)`
      : `${periodWord} दूध विवरण (Private + VLC + ProData)`;
    document.getElementById("report-donut-sub").textContent = isEn()
      ? "Summary by Buffalo Milk, Cow Milk, VLC & VLC Pro Data Bill"
      : "भैंस, गाय दूध, VLC व VLC Pro Data बिल अनुसार सारांश";
    document.getElementById("report-snapshot-title").textContent = isEn()
      ? `${periodWord} Settlement Snapshot`
      : `${periodWord} सारांश एवं भुगतान स्थिति`;
    document.getElementById("report-snapshot-sub").textContent = isEn()
      ? "Milk volume, billing & pending balance health"
      : "दूध मात्रा, कुल बिल और शेष बकाया की स्थिति";

    let cowTotal = 0;
    let buffaloTotal = 0;

    state.invoices.forEach(inv => {
      inv.items.forEach(item => {
        if (item.id === "cow" || String(item.name).includes("गाय")) cowTotal += item.total;
        else buffaloTotal += item.total;
      });
    });

    const vlcTotal = Math.round(state.vlcBill ? state.vlcBill.rows.reduce((s, r) => s + r.value, 0) : 0);
    const vlcProTotal = state.vlcProBill
      ? Math.round(MilkStore.computeVlcProDataSummary(state.vlcProBill).producerValue)
      : 0;

    const slices = [
      { label: t("buffaloMilk"), value: buffaloTotal * periodMultiplier, color: "#2563eb" },
      { label: t("cowMilk"), value: cowTotal * periodMultiplier, color: "#0ea5e9" },
      { label: isEn() ? "VLC Milk Bill" : "VLC मिल्क बिल", value: vlcTotal, color: "#8b5cf6" },
      { label: isEn() ? "VLC Pro Data Bill" : "VLC Pro Data बिल", value: vlcProTotal, color: "#10b981" }
    ].filter(s => s.value > 0);

    const totalSales = slices.reduce((s, x) => s + x.value, 0);
    document.getElementById("donut-total-rev").textContent = `₹${totalSales.toLocaleString("en-IN")}`;
    MilkAnim.renderDonut(
      document.getElementById("product-donut-svg"),
      document.getElementById("donut-legend"),
      slices
    );

    const paidCount = state.invoices.filter(i => i.status === "paid").length;
    const paidRatio = state.invoices.length ? Math.round((paidCount / state.invoices.length) * 100) : 100;
    const metrics = [
      { label: isEn() ? "Cash / UPI Settlement Rate" : "नकद / UPI भुगतान दर", pct: paidRatio, color: "var(--emerald)" },
      { label: isEn() ? "Morning & Evening Shift Completion" : "सुबह व शाम शिफ्ट पूर्णता", pct: 96, color: "var(--sky)" },
      { label: isEn() ? "Chiller Tank Utilization" : "चिलर टैंक उपयोग स्तर", pct: Math.round(((state.tanks.cow + state.tanks.buffalo) / 2000) * 100), color: "var(--primary)" },
      { label: isEn() ? "Buffalo vs Cow Milk Ratio" : "भैंस बनाम गाय दूध अनुपात", pct: 62, color: "var(--amber)" }
    ];

    document.getElementById("reports-metrics-list").innerHTML = metrics.map(m => `
      <div>
        <div class="metric-bar-head">
          <span>${m.label}</span>
          <span>${m.pct}%</span>
        </div>
        <div class="metric-track">
          <div class="metric-fill" style="width:${m.pct}%;background:${m.color}"></div>
        </div>
      </div>
    `).join("");

    const filtered = state.invoices.filter(inv => invoiceFilter === "all" || inv.status === invoiceFilter);
    document.getElementById("all-invoices-tbody").innerHTML = filtered.map(inv => `
      <tr>
        <td><strong class="mono-sm">#${inv.id}</strong></td>
        <td>${inv.dateLabel} · ${inv.shift === "morning" ? t("morningWord") : t("eveningWord")}</td>
        <td>${scDisplay(inv.sc || (inv.items[0] && inv.items[0].sc) || "101")}</td>
        <td>${inv.items.map(i => `${i.qty} ${unitLabel(i.unit)} (${i.fat}% ${isEn() ? "Fat" : "फैट"})`).join(", ")}</td>
        <td><strong>₹${inv.subtotal.toLocaleString("en-IN")}</strong></td>
        <td><span class="status-pill ${inv.status === "paid" ? "status-paid" : "status-credit"}">${inv.status === "paid" ? t("statusPaid") : (isEn() ? "Due" : "बकाया")}</span></td>
        <td style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-primary" data-edit-bill="${inv.id}">${isEn() ? "Edit" : "एडिट"}</button>
          <button class="btn btn-sm btn-outline" data-preview-bill="${inv.id}">${isEn() ? "PDF" : "PDF"}</button>
        </td>
      </tr>
    `).join("");

    document.querySelectorAll("[data-edit-bill]").forEach(btn => {
      btn.addEventListener("click", () => {
        const inv = state.invoices.find(i => i.id === btn.dataset.editBill);
        if (!inv) return;
        posState.activeInvoiceId = inv.id;
        posState.sc = inv.sc || (inv.items[0] && inv.items[0].sc) || "101";
        posState.rateEnteredOnce = true;
        posState.scEnteredOnce = true;
        posState.cart = structuredClone(inv.items);
        posState.paidAmount = inv.paidAmount || 0;
        const paidEl = document.getElementById("pos-paid-amount");
        if (paidEl) paidEl.value = posState.paidAmount;
        switchView("billing");
        if (posState.cart.length) {
          editCartRow(0);
        } else {
          goToStep(1, true);
        }
      });
    });

    document.querySelectorAll("[data-preview-bill]").forEach(btn => {
      btn.addEventListener("click", () => {
        const inv = state.invoices.find(i => i.id === btn.dataset.previewBill);
        if (!inv) return;
        posState.activeInvoiceId = inv.id;
        posState.sc = inv.sc || (inv.items[0] && inv.items[0].sc) || "101";
        posState.cart = structuredClone(inv.items);
        posState.paidAmount = inv.paidAmount || 0;
        posState.rowDate = (inv.items[0] && inv.items[0].date) || parseManualDateTime(inv.dateLabel).headerDate;
        posState.rowTime = inv.shift === "evening" ? "E" : "M";
        switchView("billing");
        renderReceipt();
        MilkAnim.toast(isEn() ? `Bill #${inv.id} ready for Print / PDF!` : `बिल #${inv.id} प्रिंट/PDF के लिए तैयार है!`, "info");
      });
    });
  }

  // =========================================================================
  // 6. VLC Milk Bill (Step-by-Step Wizard + Edit + Auto-Save)
  // =========================================================================
  function getVlcStepFocusTarget(step) {
    const map = {
      1: "vlc-row-rate",
      2: "vlc-sc",
      3: "vlc-row-date",
      4: "vlc-row-wt",
      5: "vlc-row-fat",
      6: "vlc-row-snf",
      7: "vlc-submit-row-btn"
    };
    return document.getElementById(map[step]);
  }

  function resolveVisibleVlcStep(stepNum) {
    let next = Math.max(1, Math.min(7, Number(stepNum) || 1));
    if (next === 1 && vlcState.rateEnteredOnce) next = 2;
    if (next === 2 && vlcState.scEnteredOnce) next = 3;
    return next;
  }

  function goToVlcStep(stepNum, shouldFocus = true) {
    const next = resolveVisibleVlcStep(stepNum);
    vlcState.step = next;
    vlcState.maxUnlocked = Math.max(vlcState.maxUnlocked, next);
    renderVlcWizardUI();

    if (shouldFocus) {
      const target = getVlcStepFocusTarget(next);
      if (target) {
        target.focus();
        if (typeof target.select === "function") target.select();
      }
    }
  }

  function advanceVlcWizard(fromStep, nextStep) {
    if (fromStep === 1) vlcState.rateEnteredOnce = true;
    if (fromStep === 2) vlcState.scEnteredOnce = true;
    goToVlcStep(nextStep, true);
  }

  function computeVlcRowStats() {
    const wt = parseFloat(document.getElementById("vlc-row-wt")?.value) || 0;
    const fat = parseFloat(document.getElementById("vlc-row-fat")?.value) || 0;
    const snf = parseFloat(document.getElementById("vlc-row-snf")?.value) || 0;
    const rate = parseFloat(document.getElementById("vlc-row-rate")?.value) || 0;
    const kgFat = (wt * fat) / 100;
    const kgSnf = (wt * snf) / 100;
    const value = Math.round(wt * (fat * 0.08 + snf * (0.16 / 3)) * rate * 100) / 100;
    return { wt, fat, snf, rate, kgFat, kgSnf, value };
  }

  function pulseVlcAutosave() {
    const pill = document.getElementById("vlc-autosave-pill");
    if (!pill) return;
    pill.textContent = t("autoSavedDone");
    pill.classList.remove("saved-pulse");
    void pill.offsetWidth;
    pill.classList.add("saved-pulse");
  }

  function renderVlcWizardUI() {
    const stepsWrap = document.getElementById("vlc-wizard-steps");
    if (stepsWrap) stepsWrap.classList.toggle("expand-all", vlcState.expandAll);

    let visibleVlcStep = 0;
    document.querySelectorAll("#vlc-wizard-steps .wizard-step").forEach(el => {
      const s = Number(el.dataset.vlcStep);
      const isHidden = (s === 1 && vlcState.rateEnteredOnce) || (s === 2 && vlcState.scEnteredOnce);
      el.hidden = isHidden;
      if (!isHidden) {
        visibleVlcStep += 1;
        const badge = el.querySelector(".step-badge");
        if (badge) badge.textContent = String(visibleVlcStep);
      }
      el.classList.toggle("active", s === vlcState.step);
      el.classList.toggle("done", s < vlcState.step);
      el.classList.toggle("locked", s > vlcState.maxUnlocked);
    });

    let visibleVlcPill = 0;
    document.querySelectorAll("#vlc-wizard-stepper .wiz-pill").forEach(pill => {
      const s = Number(pill.dataset.vlcStepJump);
      const isHidden = (s === 1 && vlcState.rateEnteredOnce) || (s === 2 && vlcState.scEnteredOnce);
      pill.hidden = isHidden;
      if (!isHidden) {
        visibleVlcPill += 1;
        const numSpan = pill.querySelector("span");
        if (numSpan) numSpan.textContent = String(visibleVlcPill);
      }
      pill.classList.toggle("active", s === vlcState.step);
      pill.classList.toggle("done", s < vlcState.step);
    });

    const expandBtn = document.getElementById("vlc-expand-toggle");
    if (expandBtn) {
      expandBtn.textContent = vlcState.expandAll ? t("stepByStepMode") : t("showAllSteps");
    }

    const editBanner = document.getElementById("vlc-edit-banner");
    const editText = document.getElementById("vlc-edit-banner-text");
    const submitBtn = document.getElementById("vlc-submit-row-btn");
    const isEditing = vlcState.editingIdx !== null;
    if (editBanner) editBanner.hidden = !isEditing;
    if (editText && isEditing) {
      const r = state.vlcBill?.rows?.[vlcState.editingIdx];
      editText.textContent = isEn()
        ? `✎ Editing Row #${vlcState.editingIdx + 1} (${r?.date || ""} · ${r?.time || "M"})`
        : `✎ लाइन #${vlcState.editingIdx + 1} एडिट हो रही है (${r?.date || ""} · ${r?.time || "M"})`;
    }
    if (submitBtn) {
      submitBtn.textContent = isEditing ? t("vlcUpdateRowBtn") : t("vlcAddRowBtn");
    }

    const stats = computeVlcRowStats();
    const calcMeta = document.getElementById("vlc-calc-meta");
    const linePrev = document.getElementById("vlc-line-preview");
    if (calcMeta) calcMeta.textContent = `KG-FAT: ${stats.kgFat.toFixed(2)} · KG-SNF: ${stats.kgSnf.toFixed(2)}`;
    if (linePrev) linePrev.textContent = `₹${stats.value.toFixed(2)}`;

    const sc = document.getElementById("vlc-sc")?.value || state.vlcBill?.sc || "101";
    const sn = document.getElementById("vlc-sn")?.value || state.vlcBill?.sn || "";
    const rowDate = document.getElementById("vlc-row-date")?.value || "";
    const rowTime = document.getElementById("vlc-row-time")?.value || "M";
    const s1 = document.getElementById("vlc-sum-1");
    const s2 = document.getElementById("vlc-sum-2");
    const s3 = document.getElementById("vlc-sum-3");
    const s4 = document.getElementById("vlc-sum-4");
    const s5 = document.getElementById("vlc-sum-5");
    const s6 = document.getElementById("vlc-sum-6");
    const s7 = document.getElementById("vlc-sum-7");
    if (s1) s1.textContent = `₹${stats.rate.toFixed(2)}`;
    if (s2) s2.textContent = `${sc} · ${sn}`;
    if (s3) s3.textContent = `${rowDate} · ${rowTime}`;
    if (s4) s4.textContent = `${stats.wt.toFixed(2)} KG`;
    if (s5) s5.textContent = `${stats.fat.toFixed(2)}%`;
    if (s6) s6.textContent = `${stats.snf.toFixed(2)}%`;
    if (s7) s7.textContent = `₹${stats.value.toFixed(2)}`;
  }

  function syncEditedVlcRowLive() {
    if (vlcState.editingIdx === null) return;
    const row = state.vlcBill?.rows?.[vlcState.editingIdx];
    if (!row) return;
    const stats = computeVlcRowStats();
    state.vlcBill.rows[vlcState.editingIdx] = {
      date: document.getElementById("vlc-row-date")?.value.trim() || row.date,
      time: document.getElementById("vlc-row-time")?.value || row.time,
      wt: stats.wt,
      fat: stats.fat,
      snf: stats.snf,
      rate: stats.rate,
      value: stats.value
    };
    MilkStore.save(state);
    pulseVlcAutosave();
    renderVlcSheet();
  }

  function editVlcRow(idx) {
    const r = state.vlcBill?.rows?.[idx];
    if (!r) return;
    vlcState.editingIdx = idx;
    vlcState.maxUnlocked = 7;

    const dEl = document.getElementById("vlc-row-date");
    const tEl = document.getElementById("vlc-row-time");
    const wEl = document.getElementById("vlc-row-wt");
    const fEl = document.getElementById("vlc-row-fat");
    const sEl = document.getElementById("vlc-row-snf");
    const rEl = document.getElementById("vlc-row-rate");
    if (dEl) dEl.value = r.date;
    if (tEl) tEl.value = r.time;
    if (wEl) wEl.value = Number(r.wt).toFixed(2);
    if (fEl) fEl.value = Number(r.fat).toFixed(2);
    if (sEl) sEl.value = Number(r.snf).toFixed(2);
    if (rEl) rEl.value = Number(r.rate).toFixed(2);

    goToVlcStep(4, true);
    renderVlcSheet();
    MilkAnim.toast(isEn() ? `Editing row #${idx + 1} — press Enter to advance & auto-save` : `लाइन #${idx + 1} एडिट करें — Enter से आगे बढ़ें व ऑटो सेव करें`, "info");
  }

  function cancelVlcEdit() {
    vlcState.editingIdx = null;
    renderVlcWizardUI();
    renderVlcSheet();
  }

  function bindVlcBill() {
    const headerMap = [
      ["vlc-sc", "sc"],
      ["vlc-sn", "sn"],
      ["vlc-date", "date"]
    ];
    headerMap.forEach(([elId, key]) => {
      document.getElementById(elId)?.addEventListener("input", e => {
        state.vlcBill[key] = e.target.value;
        MilkStore.save(state);
        pulseVlcAutosave();
        renderVlcWizardUI();
        renderVlcSheet();
      });
    });

    ["vlc-row-date", "vlc-row-time", "vlc-row-wt", "vlc-row-fat", "vlc-row-snf", "vlc-row-rate"].forEach(id => {
      const ev = id === "vlc-row-time" ? "change" : "input";
      document.getElementById(id)?.addEventListener(ev, () => {
        if (id === "vlc-row-rate") {
          const val = parseFloat(document.getElementById("vlc-row-rate")?.value);
          if (!Number.isNaN(val) && val > 0) {
            state.vlcBill.fixedRate = val;
            MilkStore.save(state);
            pulseVlcAutosave();
          }
        }
        renderVlcWizardUI();
        syncEditedVlcRowLive();
      });
    });

    // Focus next field inside multi-field steps (e.g., S.C. -> S.N. -> BILL DATE)
    document.querySelectorAll(".vlc-focus-next").forEach(el => {
      el.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          const target = document.getElementById(el.dataset.vlcFocus);
          if (target) {
            target.focus();
            if (typeof target.select === "function") target.select();
          }
        }
      });
    });

    // Step-by-step Enter key & Next buttons
    document.querySelectorAll(".vlc-enter-input").forEach(el => {
      el.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          const fromStep = Number(el.dataset.vlcFrom);
          const next = Number(el.dataset.vlcNext);
          if (next) {
            pendingEnterKeyupFromInput = true;
            advanceVlcWizard(fromStep, next);
          }
        }
      });
    });

    document.querySelectorAll(".vlc-next-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const fromStep = Number(btn.dataset.vlcFrom);
        const next = Number(btn.dataset.vlcNext);
        if (next) advanceVlcWizard(fromStep, next);
      });
    });

    document.querySelectorAll("[data-vlc-step-jump]").forEach(el => {
      el.addEventListener("click", () => {
        goToVlcStep(Number(el.dataset.vlcStepJump), true);
      });
    });

    document.getElementById("vlc-expand-toggle")?.addEventListener("click", () => {
      vlcState.expandAll = !vlcState.expandAll;
      renderVlcWizardUI();
    });

    document.getElementById("vlc-cancel-edit-btn")?.addEventListener("click", cancelVlcEdit);

    document.getElementById("vlc-submit-row-btn")?.addEventListener("click", e => {
      if (e.detail === 0 && pendingEnterKeyupFromInput) {
        pendingEnterKeyupFromInput = false;
        return;
      }
      const stats = computeVlcRowStats();
      const date = document.getElementById("vlc-row-date")?.value.trim() || new Date().toLocaleDateString("en-GB");
      const time = document.getElementById("vlc-row-time")?.value || "M";
      const newRow = {
        date,
        time,
        wt: stats.wt,
        fat: stats.fat,
        snf: stats.snf,
        rate: stats.rate,
        value: stats.value
      };

      const wasEditing = vlcState.editingIdx !== null && Boolean(state.vlcBill.rows[vlcState.editingIdx]);
      if (wasEditing) {
        state.vlcBill.rows[vlcState.editingIdx] = newRow;
        vlcState.editingIdx = null;
      } else {
        state.vlcBill.rows.push(newRow);
      }

      vlcState.rateEnteredOnce = true;
      vlcState.scEnteredOnce = true;
      MilkStore.save(state);
      pulseVlcAutosave();
      renderVlcSheet();
      if (state.vlcBill?.fixedRate) {
        const rateEl = document.getElementById("vlc-row-rate");
        if (rateEl) rateEl.value = Number(state.vlcBill.fixedRate).toFixed(2);
      }
      goToVlcStep(4, true);
      MilkAnim.toast(
        wasEditing
          ? (isEn() ? `Updated & saved ${date} (${time})` : `${date} (${time}) अपडेट व सेव हो गया`)
          : (isEn() ? `Added & saved ${date} (${time})` : `${date} (${time}) VLC बिल में सेव हो गया`),
        "success"
      );
    });

    document.getElementById("vlc-new-bill-btn")?.addEventListener("click", openNewVlcEntry);

    document.getElementById("vlc-load-sample-btn")?.addEventListener("click", () => {
      state.vlcBill = MilkStore.getSampleVlcBill();
      vlcState.editingIdx = null;
      vlcState.rateEnteredOnce = false;
      vlcState.scEnteredOnce = false;
      vlcState.maxUnlocked = 7;
      MilkStore.save(state);
      pulseVlcAutosave();
      renderVlcBill();
      MilkAnim.toast(isEn() ? "Sample VLC Bill loaded!" : "सैंपल VLC बिल लोड हो गया!", "info");
    });

    document.getElementById("vlc-sync-btn")?.addEventListener("click", () => {
      const added = [];
      state.invoices.slice(0, 6).forEach(inv => {
        inv.items.forEach(item => {
          added.push({
            date: item.date || new Date().toLocaleDateString("en-GB"),
            time: inv.shift === "morning" ? "M" : "E",
            wt: item.qty,
            fat: item.fat,
            snf: Number(item.snf ?? 8.5),
            rate: item.rate,
            value: item.total
          });
        });
      });
      if (added.length) {
        state.vlcBill.rows = added;
        vlcState.editingIdx = null;
        MilkStore.save(state);
        pulseVlcAutosave();
        renderVlcSheet();
        MilkAnim.toast(isEn() ? "Synced daily milk entries into VLC Bill!" : "दैनिक दूध एंट्री VLC बिल में सिंक हो गई!", "success");
      }
    });

    document.getElementById("vlc-print-btn")?.addEventListener("click", () => {
      document.body.classList.add("print-vlc");
      window.print();
      setTimeout(() => document.body.classList.remove("print-vlc"), 500);
    });
  }

  function renderVlcBill() {
    if (!state.vlcBill) return;
    const v = state.vlcBill;
    const scEl = document.getElementById("vlc-sc");
    const snEl = document.getElementById("vlc-sn");
    const dtEl = document.getElementById("vlc-date");
    const rtEl = document.getElementById("vlc-row-rate");
    if (scEl) scEl.value = v.sc || "101";
    if (snEl) snEl.value = v.sn || "BARAULI";
    if (dtEl) dtEl.value = v.date || new Date().toLocaleDateString("en-GB");
    if (rtEl && vlcState.editingIdx === null) rtEl.value = Number(v.fixedRate ?? 60.00).toFixed(2);
    renderVlcWizardUI();
    renderVlcSheet();
  }

  function fmtNum(val, dec = 2) {
    return Number(val || 0).toLocaleString("en-US", {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec
    });
  }

  function renderVlcSheet() {
    const v = state.vlcBill;
    const sheet = document.getElementById("vlc-sheet-content");
    if (!v || !sheet) return;

    let totalWt = 0;
    let totalKgFat = 0;
    let totalKgSnf = 0;
    let totalValue = 0;

    const rowsHtml = v.rows.length
      ? v.rows.map((r, idx) => {
          const kgFat = (r.wt * r.fat) / 100;
          const kgSnf = (r.wt * r.snf) / 100;
          totalWt += r.wt;
          totalKgFat += kgFat;
          totalKgSnf += kgSnf;
          totalValue += r.value;
          const isEditing = vlcState.editingIdx === idx;

          return `
            <tr class="vlc-clickable-row ${isEditing ? "editing-row" : ""}" data-vlc-edit-row="${idx}" title="${isEn() ? "Click to edit row" : "एडिट करने के लिए क्लिक करें"}">
              <td>${r.date}</td>
              <td>${r.time}</td>
              <td>${fmtNum(r.wt)}</td>
              <td>${Number(r.fat).toFixed(2)}</td>
              <td>${Number(r.snf).toFixed(2)}</td>
              <td>${fmtNum(kgFat)}</td>
              <td>${fmtNum(kgSnf)}</td>
              <td>${Number(r.rate).toFixed(2)}</td>
              <td>
                <span>${fmtNum(r.value)}</span>
                <span class="vlc-row-actions">
                  <button type="button" class="vlc-row-edit" data-vlc-edit="${idx}" title="Edit">✎</button>
                  <button type="button" class="vlc-row-del" data-vlc-del="${idx}" title="Remove">×</button>
                </span>
              </td>
            </tr>
          `;
        }).join("")
      : `<tr><td colspan="9" style="text-align:center;color:#64748b;padding:14px 0;">— ${isEn() ? "New VLC Bill: Follow Steps 1 → 7 on the left" : "नया VLC बिल: बाईं तरफ स्टेप 1 → 7 से एंट्री जोड़ें"} —</td></tr>`;

    sheet.innerHTML = `
      <div class="vlc-header">
        <h3>Narendra DAIRY POINT</h3>
        <p>V L C &nbsp; M I L K &nbsp; B I L L</p>
        <p style="font-size:0.75rem;margin-top:4px;">DATE : ${v.date}</p>
      </div>

      <div class="vlc-meta-grid">
        <div class="vlc-meta-col">
          <div>S.C. : ${v.sc}</div>
        </div>
        <div class="vlc-meta-col" style="text-align:right;">
          <div>S.N. : ${v.sn}</div>
        </div>
      </div>

      <div class="vlc-dash"></div>

      <table class="vlc-table">
        <thead>
          <tr>
            <th>DATE</th>
            <th>TIME</th>
            <th>KG-WT</th>
            <th>FAT%</th>
            <th>SNF%</th>
            <th>KG-FAT</th>
            <th>KG-SNF</th>
            <th>RATE</th>
            <th>VALUE(Rs.)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="2">TOTALS :</td>
            <td>${fmtNum(totalWt)}</td>
            <td></td>
            <td></td>
            <td>${fmtNum(totalKgFat)}</td>
            <td>${fmtNum(totalKgSnf)}</td>
            <td></td>
            <td>${fmtNum(totalValue)}</td>
          </tr>
        </tfoot>
      </table>

      <div class="vlc-summary-clean">
        <div class="vlc-summary-rows">
          <div class="vlc-sum-line"><span>PRODUCER'S VALUE : Rs.</span><span>${fmtNum(totalValue)}</span></div>
          <div class="vlc-sum-line net"><span>NET PAYABLE &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: Rs.</span><span>${fmtNum(totalValue)}</span></div>
        </div>
      </div>
    `;

    sheet.querySelectorAll("[data-vlc-edit-row]").forEach(rowEl => {
      rowEl.addEventListener("click", e => {
        if (e.target.closest("[data-vlc-del]")) return;
        editVlcRow(Number(rowEl.dataset.vlcEditRow));
      });
    });

    sheet.querySelectorAll("[data-vlc-edit]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        editVlcRow(Number(btn.dataset.vlcEdit));
      });
    });

    sheet.querySelectorAll("[data-vlc-del]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const delIdx = Number(btn.dataset.vlcDel);
        state.vlcBill.rows.splice(delIdx, 1);
        if (vlcState.editingIdx === delIdx) {
          vlcState.editingIdx = null;
        } else if (vlcState.editingIdx !== null && vlcState.editingIdx > delIdx) {
          vlcState.editingIdx -= 1;
        }
        MilkStore.save(state);
        pulseVlcAutosave();
        renderVlcWizardUI();
        renderVlcSheet();
      });
    });
  }

  // =========================================================================
  // 7. VLC Pro Data Bill (Exact 95% FAT / 5% SNF @ 6.5 / 9.0 Two-Axis Logic)
  // =========================================================================
  function getVlcProStepFocusTarget(step) {
    const map = {
      1: "vlc-pro-row-rate",
      2: "vlc-pro-sc",
      3: "vlc-pro-row-date",
      4: "vlc-pro-row-wt",
      5: "vlc-pro-row-fat",
      6: "vlc-pro-row-snf",
      7: "vlc-pro-submit-row-btn"
    };
    return document.getElementById(map[step]);
  }

  function resolveVisibleVlcProStep(stepNum) {
    let next = Math.max(1, Math.min(7, Number(stepNum) || 1));
    if (next === 1 && vlcProState.rateEnteredOnce) next = 2;
    if (next === 2 && vlcProState.scEnteredOnce) next = 3;
    return next;
  }

  function goToVlcProStep(stepNum, shouldFocus = true) {
    const next = resolveVisibleVlcProStep(stepNum);
    vlcProState.step = next;
    vlcProState.maxUnlocked = Math.max(vlcProState.maxUnlocked, next);
    renderVlcProWizardUI();

    if (shouldFocus) {
      const target = getVlcProStepFocusTarget(next);
      if (target) {
        target.focus();
        if (typeof target.select === "function") target.select();
      }
    }
  }

  function syncVlcProScLookup() {
    const hint = document.getElementById("vlc-pro-sc-lookup");
    const sc = String(document.getElementById("vlc-pro-sc")?.value || state.vlcProBill?.sc || "").trim();
    if (!hint) return;
    hint.classList.remove("found");
    if (!sc) {
      hint.textContent = "";
      return;
    }
    const rec = findScRecord(sc);
    if (rec) {
      hint.classList.add("found");
      hint.textContent = `${t("scFound")}: ${rec.name}`;
    } else {
      hint.textContent = t("scMissing");
    }
  }

  function advanceVlcProWizard(fromStep, nextStep) {
    if (fromStep === 1) vlcProState.rateEnteredOnce = true;
    if (fromStep === 2) {
      const sc = String(document.getElementById("vlc-pro-sc")?.value || "").trim();
      const sn = String(document.getElementById("vlc-pro-sn")?.value || "").trim();
      if (sc && sn) saveScName(sc, sn, { createAccount: false });
      vlcProState.scEnteredOnce = true;
    }
    goToVlcProStep(nextStep, true);
  }

  function getVlcProRowDraft() {
    return {
      wt: parseFloat(document.getElementById("vlc-pro-row-wt")?.value) || 0,
      clr: parseFloat(document.getElementById("vlc-pro-row-clr")?.value) || 0,
      fat: parseFloat(document.getElementById("vlc-pro-row-fat")?.value) || 0,
      snf: parseFloat(document.getElementById("vlc-pro-row-snf")?.value) || 0,
      rate: parseFloat(document.getElementById("vlc-pro-row-rate")?.value) || 0
    };
  }

  function computeVlcProRowStats() {
    return MilkStore.computeVlcProDataRow(getVlcProRowDraft(), state.vlcProBill || {});
  }

  function recomputeAllVlcProRows() {
    if (!state.vlcProBill?.rows) return;
    state.vlcProBill.rows.forEach(row => {
      const calc = MilkStore.computeVlcProDataRow(row, state.vlcProBill);
      row.value = calc.value;
    });
  }

  function pulseVlcProAutosave() {
    const pill = document.getElementById("vlc-pro-autosave-pill");
    if (!pill) return;
    pill.textContent = t("autoSavedDone");
    pill.classList.remove("saved-pulse");
    void pill.offsetWidth;
    pill.classList.add("saved-pulse");
  }

  function updateVlcProFormulaBar() {
    const v = state.vlcProBill || {};
    const draftRate = parseFloat(document.getElementById("vlc-pro-row-rate")?.value);
    const activeRate = !Number.isNaN(draftRate) && draftRate > 0 ? draftRate : Number(v.fixedRate ?? 63.00);
    const info = MilkStore.computeVlcProDataRates(activeRate, v);
    const tagEl = document.getElementById("vlc-pro-formula-tag");
    const ratesEl = document.getElementById("vlc-pro-formula-rates");
    if (tagEl) {
      tagEl.textContent = `${info.fatRatio}% FAT / ${info.snfRatio}% SNF · Std ${info.stdFat.toFixed(1)} / ${info.stdSnf.toFixed(1)}`;
    }
    if (ratesEl) {
      ratesEl.textContent = `KG-FAT: ₹${fmtNum(info.kgFatRate)} · KG-SNF: ₹${fmtNum(info.kgSnfRate)}`;
    }
  }

  function renderVlcProWizardUI() {
    const stepsWrap = document.getElementById("vlc-pro-wizard-steps");
    if (stepsWrap) stepsWrap.classList.toggle("expand-all", vlcProState.expandAll);

    let visibleStep = 0;
    document.querySelectorAll("#vlc-pro-wizard-steps .wizard-step").forEach(el => {
      const s = Number(el.dataset.vlcProStep);
      const isHidden = (s === 1 && vlcProState.rateEnteredOnce) || (s === 2 && vlcProState.scEnteredOnce);
      el.hidden = isHidden;
      if (!isHidden) {
        visibleStep += 1;
        const badge = el.querySelector(".step-badge");
        if (badge) badge.textContent = String(visibleStep);
      }
      el.classList.toggle("active", s === vlcProState.step);
      el.classList.toggle("done", s < vlcProState.step);
      el.classList.toggle("locked", s > vlcProState.maxUnlocked);
    });

    let visiblePill = 0;
    document.querySelectorAll("#vlc-pro-wizard-stepper .wiz-pill").forEach(pill => {
      const s = Number(pill.dataset.vlcProStepJump);
      const isHidden = (s === 1 && vlcProState.rateEnteredOnce) || (s === 2 && vlcProState.scEnteredOnce);
      pill.hidden = isHidden;
      if (!isHidden) {
        visiblePill += 1;
        const numSpan = pill.querySelector("span");
        if (numSpan) numSpan.textContent = String(visiblePill);
      }
      pill.classList.toggle("active", s === vlcProState.step);
      pill.classList.toggle("done", s < vlcProState.step);
    });

    const expandBtn = document.getElementById("vlc-pro-expand-toggle");
    if (expandBtn) {
      expandBtn.textContent = vlcProState.expandAll ? t("stepByStepMode") : t("showAllSteps");
    }

    const editBanner = document.getElementById("vlc-pro-edit-banner");
    const editText = document.getElementById("vlc-pro-edit-banner-text");
    const submitBtn = document.getElementById("vlc-pro-submit-row-btn");
    const isEditing = vlcProState.editingIdx !== null;
    if (editBanner) editBanner.hidden = !isEditing;
    if (editText && isEditing) {
      const r = state.vlcProBill?.rows?.[vlcProState.editingIdx];
      editText.textContent = isEn()
        ? `✎ Editing Pro Data Row #${vlcProState.editingIdx + 1} (${r?.date || ""} · ${r?.time || "M"})`
        : `✎ Pro Data लाइन #${vlcProState.editingIdx + 1} एडिट हो रही है (${r?.date || ""} · ${r?.time || "M"})`;
    }
    if (submitBtn) {
      submitBtn.textContent = isEditing ? t("vlcUpdateRowBtn") : t("vlcProAddRowBtn");
    }

    updateVlcProFormulaBar();
    const stats = computeVlcProRowStats();
    const calcMeta = document.getElementById("vlc-pro-calc-meta");
    const linePrev = document.getElementById("vlc-pro-line-preview");
    if (calcMeta) {
      calcMeta.textContent = `KG-FAT: ${fmtNum(stats.kgFat)} · KG-SNF: ${fmtNum(stats.kgSnf)} · Eff: ₹${fmtNum(stats.effRate)}/KG`;
    }
    if (linePrev) linePrev.textContent = `₹${fmtNum(stats.value)}`;

    const sc = document.getElementById("vlc-pro-sc")?.value || state.vlcProBill?.sc || "112";
    const sn = document.getElementById("vlc-pro-sn")?.value || state.vlcProBill?.sn || "";
    const rowDate = document.getElementById("vlc-pro-row-date")?.value || "";
    const rowTime = document.getElementById("vlc-pro-row-time")?.value || "M";
    const s1 = document.getElementById("vlc-pro-sum-1");
    const s2 = document.getElementById("vlc-pro-sum-2");
    const s3 = document.getElementById("vlc-pro-sum-3");
    const s4 = document.getElementById("vlc-pro-sum-4");
    const s5 = document.getElementById("vlc-pro-sum-5");
    const s6 = document.getElementById("vlc-pro-sum-6");
    const s7 = document.getElementById("vlc-pro-sum-7");
    if (s1) s1.textContent = `₹${stats.rate.toFixed(2)}`;
    if (s2) s2.textContent = `${sc} · ${sn}`;
    if (s3) s3.textContent = `${rowDate} · ${rowTime}`;
    if (s4) s4.textContent = `${stats.wt.toFixed(2)} KG · CLR ${stats.clr.toFixed(1)}`;
    if (s5) s5.textContent = `${stats.fat.toFixed(2)}%`;
    if (s6) s6.textContent = `${stats.snf.toFixed(2)}%`;
    if (s7) s7.textContent = `₹${fmtNum(stats.value)}`;
  }

  function syncEditedVlcProRowLive() {
    if (vlcProState.editingIdx === null) return;
    const row = state.vlcProBill?.rows?.[vlcProState.editingIdx];
    if (!row) return;
    const stats = computeVlcProRowStats();
    state.vlcProBill.rows[vlcProState.editingIdx] = {
      date: document.getElementById("vlc-pro-row-date")?.value.trim() || row.date,
      time: document.getElementById("vlc-pro-row-time")?.value || row.time,
      clr: stats.clr,
      wt: stats.wt,
      fat: stats.fat,
      snf: stats.snf,
      rate: stats.rate,
      value: stats.value
    };
    MilkStore.save(state);
    pulseVlcProAutosave();
    renderVlcProSheet();
    renderReports();
  }

  function editVlcProRow(idx) {
    const r = state.vlcProBill?.rows?.[idx];
    if (!r) return;
    vlcProState.editingIdx = idx;
    vlcProState.maxUnlocked = 7;

    const dEl = document.getElementById("vlc-pro-row-date");
    const tEl = document.getElementById("vlc-pro-row-time");
    const wEl = document.getElementById("vlc-pro-row-wt");
    const cEl = document.getElementById("vlc-pro-row-clr");
    const fEl = document.getElementById("vlc-pro-row-fat");
    const sEl = document.getElementById("vlc-pro-row-snf");
    const rEl = document.getElementById("vlc-pro-row-rate");
    if (dEl) dEl.value = r.date;
    if (tEl) tEl.value = r.time;
    if (wEl) wEl.value = Number(r.wt).toFixed(2);
    if (cEl) cEl.value = Number(r.clr || 0).toFixed(1);
    if (fEl) fEl.value = Number(r.fat).toFixed(2);
    if (sEl) sEl.value = Number(r.snf).toFixed(2);
    if (rEl) rEl.value = Number(r.rate).toFixed(2);

    goToVlcProStep(4, true);
    renderVlcProSheet();
    MilkAnim.toast(
      isEn() ? `Editing Pro Data row #${idx + 1} — Enter advances & auto-saves` : `Pro Data लाइन #${idx + 1} एडिट करें — Enter से ऑटो सेव होगा`,
      "info"
    );
  }

  function cancelVlcProEdit() {
    vlcProState.editingIdx = null;
    const rateEl = document.getElementById("vlc-pro-row-rate");
    if (rateEl && state.vlcProBill?.fixedRate) {
      rateEl.value = Number(state.vlcProBill.fixedRate).toFixed(2);
    }
    renderVlcProWizardUI();
    renderVlcProSheet();
  }

  function syncBankModeUI() {
    const mode = state.vlcProBill?.bankDeductionMode === "flat" ? "flat" : "pct";
    const pctWrap = document.getElementById("vlc-pro-bank-pct-wrap");
    const flatWrap = document.getElementById("vlc-pro-bank-flat-wrap");
    if (pctWrap) pctWrap.hidden = mode !== "pct";
    if (flatWrap) flatWrap.hidden = mode !== "flat";
  }

  function bindVlcProBill() {
    // Header text metadata
    [
      ["vlc-pro-sc", "sc"],
      ["vlc-pro-sn", "sn"],
      ["vlc-pro-date", "date"],
      ["vlc-pro-rt-code", "rtCode"]
    ].forEach(([elId, key]) => {
      document.getElementById(elId)?.addEventListener("input", e => {
        state.vlcProBill[key] = e.target.value;
        if (key === "sc") {
          const rec = findScRecord(e.target.value);
          const snInput = document.getElementById("vlc-pro-sn");
          if (rec && snInput) {
            snInput.value = rec.name;
            state.vlcProBill.sn = rec.name;
          }
          syncVlcProScLookup();
        }
        MilkStore.save(state);
        pulseVlcProAutosave();
        renderVlcProWizardUI();
        renderVlcProSheet();
      });
    });

    // Numeric metadata / earnings / bank deduction
    [
      ["vlc-pro-hl-dist", "hlDist"],
      ["vlc-pro-head-load", "headLoad"],
      ["vlc-pro-society-val", "societyValue"],
      ["vlc-pro-incentive-val", "incentiveValue"],
      ["vlc-pro-bank-pct", "bankDeductionPct"],
      ["vlc-pro-bank-flat", "bankDeductionFlat"]
    ].forEach(([elId, key]) => {
      document.getElementById(elId)?.addEventListener("input", e => {
        const val = parseFloat(e.target.value);
        state.vlcProBill[key] = !Number.isNaN(val) && val >= 0 ? val : 0;
        MilkStore.save(state);
        pulseVlcProAutosave();
        renderVlcProSheet();
        renderReports();
      });
    });

    document.getElementById("vlc-pro-bank-mode")?.addEventListener("change", e => {
      state.vlcProBill.bankDeductionMode = e.target.value === "flat" ? "flat" : "pct";
      syncBankModeUI();
      MilkStore.save(state);
      pulseVlcProAutosave();
      renderVlcProSheet();
      renderReports();
    });

    // Formula parameters
    [
      ["vlc-pro-fat-ratio", "fatRatio", 0],
      ["vlc-pro-snf-ratio", "snfRatio", 0],
      ["vlc-pro-std-fat", "stdFat", 0.1],
      ["vlc-pro-std-snf", "stdSnf", 0.1]
    ].forEach(([elId, key, minVal]) => {
      document.getElementById(elId)?.addEventListener("input", e => {
        const val = parseFloat(e.target.value);
        if (!Number.isNaN(val) && val >= minVal) {
          state.vlcProBill[key] = val;
          recomputeAllVlcProRows();
          MilkStore.save(state);
          pulseVlcProAutosave();
          renderVlcProWizardUI();
          renderVlcProSheet();
          renderReports();
        }
      });
    });

    document.getElementById("vlc-pro-reset-formula-btn")?.addEventListener("click", () => {
      state.vlcProBill.fatRatio = 95;
      state.vlcProBill.snfRatio = 5;
      state.vlcProBill.stdFat = 6.5;
      state.vlcProBill.stdSnf = 9.0;
      recomputeAllVlcProRows();
      MilkStore.save(state);
      pulseVlcProAutosave();
      renderVlcProBill();
      renderReports();
      MilkAnim.toast(isEn() ? "Reset formula to 95% FAT / 5% SNF (6.5 / 9.0)" : "फॉर्मूला 95% FAT / 5% SNF (6.5 / 9.0) पर रीसेट हुआ!", "info");
    });

    document.getElementById("vlc-pro-apply-rate-btn")?.addEventListener("click", () => {
      const rate = parseFloat(document.getElementById("vlc-pro-row-rate")?.value);
      if (Number.isNaN(rate) || rate <= 0) return;
      state.vlcProBill.fixedRate = rate;
      (state.vlcProBill.rows || []).forEach(row => {
        row.rate = rate;
        row.value = MilkStore.computeVlcProDataRow(row, state.vlcProBill).value;
      });
      MilkStore.save(state);
      pulseVlcProAutosave();
      renderVlcProWizardUI();
      renderVlcProSheet();
      renderReports();
      MilkAnim.toast(
        isEn() ? `Applied ₹${rate.toFixed(2)} to all rows & recalculated!` : `सभी लाइन पर ₹${rate.toFixed(2)} लागू व रीकैलकुलेट हुआ!`,
        "success"
      );
    });

    // Row draft inputs
    ["vlc-pro-row-date", "vlc-pro-row-time", "vlc-pro-row-wt", "vlc-pro-row-clr", "vlc-pro-row-fat", "vlc-pro-row-snf", "vlc-pro-row-rate"].forEach(id => {
      const ev = id === "vlc-pro-row-time" ? "change" : "input";
      document.getElementById(id)?.addEventListener(ev, () => {
        if (id === "vlc-pro-row-rate") {
          const val = parseFloat(document.getElementById("vlc-pro-row-rate")?.value);
          if (!Number.isNaN(val) && val > 0 && vlcProState.editingIdx === null) {
            state.vlcProBill.fixedRate = val;
            MilkStore.save(state);
            pulseVlcProAutosave();
          }
        }
        renderVlcProWizardUI();
        syncEditedVlcProRowLive();
      });
    });

    // Focus next field inside multi-field steps
    document.querySelectorAll(".vlc-pro-focus-next").forEach(el => {
      el.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          const target = document.getElementById(el.dataset.vlcProFocus);
          if (target) {
            target.focus();
            if (typeof target.select === "function") target.select();
          }
        }
      });
    });

    // Step-by-step Enter key & Next buttons
    document.querySelectorAll(".vlc-pro-enter-input").forEach(el => {
      el.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          e.preventDefault();
          const fromStep = Number(el.dataset.vlcProFrom);
          const next = Number(el.dataset.vlcProNext);
          if (next) {
            pendingEnterKeyupFromInput = true;
            advanceVlcProWizard(fromStep, next);
          }
        }
      });
    });

    document.querySelectorAll(".vlc-pro-next-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const fromStep = Number(btn.dataset.vlcProFrom);
        const next = Number(btn.dataset.vlcProNext);
        if (next) advanceVlcProWizard(fromStep, next);
      });
    });

    document.querySelectorAll("[data-vlc-pro-step-jump]").forEach(el => {
      el.addEventListener("click", () => {
        goToVlcProStep(Number(el.dataset.vlcProStepJump), true);
      });
    });

    document.getElementById("vlc-pro-expand-toggle")?.addEventListener("click", () => {
      vlcProState.expandAll = !vlcProState.expandAll;
      renderVlcProWizardUI();
    });

    document.getElementById("vlc-pro-cancel-edit-btn")?.addEventListener("click", cancelVlcProEdit);

    document.getElementById("vlc-pro-submit-row-btn")?.addEventListener("click", e => {
      if (e.detail === 0 && pendingEnterKeyupFromInput) {
        pendingEnterKeyupFromInput = false;
        return;
      }
      const stats = computeVlcProRowStats();
      const date = document.getElementById("vlc-pro-row-date")?.value.trim() || new Date().toLocaleDateString("en-GB");
      const time = document.getElementById("vlc-pro-row-time")?.value || "M";
      const newRow = {
        date,
        time,
        clr: stats.clr,
        wt: stats.wt,
        fat: stats.fat,
        snf: stats.snf,
        rate: stats.rate,
        value: stats.value
      };

      const wasEditing = vlcProState.editingIdx !== null && Boolean(state.vlcProBill.rows[vlcProState.editingIdx]);
      if (wasEditing) {
        state.vlcProBill.rows[vlcProState.editingIdx] = newRow;
        vlcProState.editingIdx = null;
      } else {
        state.vlcProBill.rows.push(newRow);
      }

      vlcProState.rateEnteredOnce = true;
      vlcProState.scEnteredOnce = true;
      MilkStore.save(state);
      pulseVlcProAutosave();
      renderVlcProSheet();
      renderReports();
      if (state.vlcProBill?.fixedRate) {
        const rateEl = document.getElementById("vlc-pro-row-rate");
        if (rateEl) rateEl.value = Number(state.vlcProBill.fixedRate).toFixed(2);
      }
      goToVlcProStep(4, true);
      MilkAnim.toast(
        wasEditing
          ? (isEn() ? `Updated & saved Pro Data ${date} (${time})` : `Pro Data ${date} (${time}) अपडेट व सेव हो गया`)
          : (isEn() ? `Added & saved Pro Data ${date} (${time})` : `Pro Data ${date} (${time}) बिल में सेव हो गया`),
        "success"
      );
    });

    document.getElementById("vlc-pro-new-bill-btn")?.addEventListener("click", openNewVlcProEntry);

    document.getElementById("vlc-pro-load-sample-btn")?.addEventListener("click", () => {
      state.vlcProBill = MilkStore.getSampleVlcProBill();
      vlcProState.editingIdx = null;
      vlcProState.rateEnteredOnce = false;
      vlcProState.scEnteredOnce = false;
      vlcProState.maxUnlocked = 7;
      MilkStore.save(state);
      pulseVlcProAutosave();
      renderVlcProBill();
      renderReports();
      MilkAnim.toast(
        isEn() ? "Sample VLC Pro Data Bill loaded (₹22,136.00 Net Payable)!" : "सैंपल VLC Pro Data बिल लोड हो गया (₹22,136.00 Net Payable)!",
        "info"
      );
    });

    document.getElementById("vlc-pro-sync-btn")?.addEventListener("click", () => {
      const added = [];
      state.invoices.slice(0, 6).forEach(inv => {
        inv.items.forEach(item => {
          const draft = {
            date: item.date || new Date().toLocaleDateString("en-GB"),
            time: inv.shift === "morning" ? "M" : "E",
            clr: 0.0,
            wt: item.qty,
            fat: item.fat,
            snf: Number(item.snf ?? 9.0),
            rate: Number(item.rate || state.vlcProBill.fixedRate || 63.00)
          };
          const calc = MilkStore.computeVlcProDataRow(draft, state.vlcProBill);
          added.push({ ...draft, value: calc.value });
        });
      });
      if (added.length) {
        state.vlcProBill.rows = added;
        vlcProState.editingIdx = null;
        MilkStore.save(state);
        pulseVlcProAutosave();
        renderVlcProSheet();
        renderReports();
        MilkAnim.toast(
          isEn() ? "Synced daily milk entries using Pro Data 95/5 logic!" : "दैनिक दूध एंट्री 95/5 Pro Data लॉजिक से सिंक हो गई!",
          "success"
        );
      }
    });

    document.getElementById("vlc-pro-print-btn")?.addEventListener("click", () => {
      document.body.classList.add("print-vlc-pro");
      window.print();
      setTimeout(() => document.body.classList.remove("print-vlc-pro"), 500);
    });
  }

  function renderVlcProBill() {
    if (!state.vlcProBill) return;
    const v = state.vlcProBill;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) el.value = val;
    };
    setVal("vlc-pro-sc", v.sc ?? "112");
    setVal("vlc-pro-sn", v.sn ?? "VISHESH");
    setVal("vlc-pro-date", v.date ?? "20/12/2026");
    setVal("vlc-pro-hl-dist", Number(v.hlDist ?? 0).toFixed(2));
    setVal("vlc-pro-rt-code", v.rtCode ?? "");
    setVal("vlc-pro-head-load", Number(v.headLoad ?? 0).toFixed(2));
    setVal("vlc-pro-society-val", Number(v.societyValue ?? 0).toFixed(2));
    setVal("vlc-pro-incentive-val", Number(v.incentiveValue ?? 0).toFixed(2));
    setVal("vlc-pro-bank-mode", v.bankDeductionMode === "flat" ? "flat" : "pct");
    setVal("vlc-pro-bank-pct", Number(v.bankDeductionPct ?? 0.1));
    setVal("vlc-pro-bank-flat", Number(v.bankDeductionFlat ?? 0).toFixed(2));
    setVal("vlc-pro-fat-ratio", v.fatRatio !== undefined ? Number(v.fatRatio) : 95);
    setVal("vlc-pro-snf-ratio", v.snfRatio !== undefined ? Number(v.snfRatio) : 5);
    setVal("vlc-pro-std-fat", Number(v.stdFat) > 0 ? Number(v.stdFat) : 6.5);
    setVal("vlc-pro-std-snf", Number(v.stdSnf) > 0 ? Number(v.stdSnf) : 9.0);
    if (vlcProState.editingIdx === null) {
      setVal("vlc-pro-row-rate", Number(v.fixedRate ?? 63.00).toFixed(2));
    }
    syncBankModeUI();
    syncVlcProScLookup();
    renderVlcProWizardUI();
    renderVlcProSheet();
  }

  function renderVlcProSheet() {
    const v = state.vlcProBill;
    const sheet = document.getElementById("vlc-pro-sheet-content");
    if (!v || !sheet) return;

    const sum = MilkStore.computeVlcProDataSummary(v);
    const rateInfo = MilkStore.computeVlcProDataRates(Number(v.fixedRate ?? 63.00), v);

    const rowsHtml = sum.computedRows.length
      ? sum.computedRows.map(({ row: r, calc }, idx) => {
          const isEditing = vlcProState.editingIdx === idx;
          return `
            <tr class="vlc-clickable-row ${isEditing ? "editing-row" : ""}" data-vlc-pro-edit-row="${idx}" title="${isEn() ? "Click to edit row" : "एडिट करने के लिए क्लिक करें"}">
              <td>${escHtml(r.date)}</td>
              <td>${escHtml(r.time)}</td>
              <td>${Number(r.clr || 0).toFixed(1)}</td>
              <td>${fmtNum(calc.wt)}</td>
              <td>${calc.fat.toFixed(2)}</td>
              <td>${calc.snf.toFixed(2)}</td>
              <td>${fmtNum(calc.kgFat)}</td>
              <td>${fmtNum(calc.kgSnf)}</td>
              <td>${calc.rate.toFixed(2)}</td>
              <td>
                <span>${fmtNum(calc.value)}</span>
                <span class="vlc-row-actions">
                  <button type="button" class="vlc-row-edit" data-vlc-pro-edit="${idx}" title="Edit">✎</button>
                  <button type="button" class="vlc-row-del" data-vlc-pro-del="${idx}" title="Remove">×</button>
                </span>
              </td>
            </tr>
          `;
        }).join("")
      : `<tr><td colspan="10" style="text-align:center;color:#64748b;padding:14px 0;">— ${isEn() ? "New VLC Pro Data Bill: Follow Steps 1 → 7 on the left" : "नया VLC Pro Data बिल: बाईं तरफ स्टेप 1 → 7 से एंट्री जोड़ें"} —</td></tr>`;

    sheet.innerHTML = `
      <div class="vlc-header">
        <h3>Narendra DAIRY POINT</h3>
        <p>V L C &nbsp; M I L K &nbsp; B I L L</p>
        <p style="font-size:0.75rem;margin-top:4px;">DATE : ${escHtml(v.date)}</p>
      </div>

      <div class="vlc-meta-grid">
        <div class="vlc-meta-col">
          <div>S.C. :${escHtml(v.sc)}</div>
          <div>S.N. :${escHtml(v.sn)}</div>
        </div>
        <div class="vlc-meta-col" style="text-align:right;">
          <div>H.L. DIST. : ${fmtNum(v.hlDist)} KM</div>
          <div>RT - CODE : ${escHtml(v.rtCode || "")}</div>
        </div>
      </div>

      <div class="vlc-dash"></div>

      <table class="vlc-table vlc-pro-table">
        <thead>
          <tr>
            <th>DATE</th>
            <th>TIME</th>
            <th>CLR</th>
            <th>KG-WT</th>
            <th>FAT%</th>
            <th>SNF%</th>
            <th>KG-FAT</th>
            <th>KG-SNF</th>
            <th>RATE</th>
            <th>VALUE(Rs.)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="3">TOTALS :</td>
            <td>${fmtNum(sum.totalWt)}</td>
            <td></td>
            <td></td>
            <td>${fmtNum(sum.totalKgFat)}</td>
            <td>${fmtNum(sum.totalKgSnf)}</td>
            <td></td>
            <td>${fmtNum(sum.producerValue)}</td>
          </tr>
        </tfoot>
      </table>

      <div class="vlc-pro-earnings">
        <div class="vlc-earnings-label">EARNINGS</div>
        <div class="vlc-summary-rows">
          <div class="vlc-sum-line"><span>PRODUCER'S VALUE : Rs.</span><span>${fmtNum(sum.producerValue)}</span></div>
          <div class="vlc-sum-line"><span>HEAD-LOAD : Rs.</span><span>${fmtNum(sum.headLoad)}</span></div>
          <div class="vlc-sum-line"><span>SOCIETY VALUE : Rs.</span><span>${fmtNum(sum.societyValue)}</span></div>
          <div class="vlc-sum-line"><span>INCENTIVE VALUE : Rs.</span><span>${fmtNum(sum.incentiveValue)}</span></div>
          <div class="vlc-pro-sum-dash"></div>
          <div class="vlc-sum-line net"><span>TOTAL : Rs.</span><span>${fmtNum(sum.totalRounded)}</span></div>
          <div class="vlc-sum-line vlc-pro-bank-gap"><span>BANK DEDUCTION : Rs.</span><span>${fmtNum(sum.bankDeduction)}</span></div>
          <div class="vlc-sum-line net"><span>NET PAYABLE : Rs.</span><span>${fmtNum(sum.netPayable)}</span></div>
        </div>
      </div>

      <div class="vlc-pro-paper-note">
        <span>VLC PRO DATA · ${rateInfo.fatRatio}% FAT / ${rateInfo.snfRatio}% SNF (Std ${rateInfo.stdFat.toFixed(1)} / ${rateInfo.stdSnf.toFixed(1)})</span>
        <span>KG-FAT ₹${fmtNum(rateInfo.kgFatRate)} · KG-SNF ₹${fmtNum(rateInfo.kgSnfRate)} · Bank Ded: ${sum.bankMode === "flat" ? `₹${fmtNum(sum.bankDeduction)}` : `${sum.bankPct}%`}</span>
      </div>
    `;

    sheet.querySelectorAll("[data-vlc-pro-edit-row]").forEach(rowEl => {
      rowEl.addEventListener("click", e => {
        if (e.target.closest("[data-vlc-pro-del]")) return;
        editVlcProRow(Number(rowEl.dataset.vlcProEditRow));
      });
    });

    sheet.querySelectorAll("[data-vlc-pro-edit]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        editVlcProRow(Number(btn.dataset.vlcProEdit));
      });
    });

    sheet.querySelectorAll("[data-vlc-pro-del]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const delIdx = Number(btn.dataset.vlcProDel);
        state.vlcProBill.rows.splice(delIdx, 1);
        if (vlcProState.editingIdx === delIdx) {
          vlcProState.editingIdx = null;
        } else if (vlcProState.editingIdx !== null && vlcProState.editingIdx > delIdx) {
          vlcProState.editingIdx -= 1;
        }
        MilkStore.save(state);
        pulseVlcProAutosave();
        renderVlcProWizardUI();
        renderVlcProSheet();
        renderReports();
      });
    });
  }
})();
