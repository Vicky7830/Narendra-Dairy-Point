/**
 * Billing_Milk — हिंदी/English डेयरी डेटा स्टोर (Private + VLC + Fat+SNF)
 */
window.MilkStore = (() => {
  const STORAGE_KEY = "billing_milk_hi_pwa_v3";

  const MILK_TYPES = [
    { id: "cow", name: "गाय का दूध", emoji: "🐄", defaultFat: 4.4, defaultSnf: 8.5, color: "#0ea5e9" },
    { id: "buffalo", name: "भैंस का दूध", emoji: "🐃", defaultFat: 7.2, defaultSnf: 9.0, color: "#2563eb" }
  ];

  function computeFatSnfRate(milkId, fat, snf) {
    if (milkId === "buffalo") {
      return Math.round((30 + fat * 4.6 + snf * 1.2) * 100) / 100;
    }
    return Math.round((26 + fat * 4.2 + snf * 1.1) * 100) / 100;
  }

  const DEFAULT_SC_DIRECTORY = [
    { code: "101", name: "डेयरी निजी खाता (मुख्य)" },
    { code: "102", name: "निजी बूथ #2 (स्टॉक)" },
    { code: "103", name: "निजी खाता (सेक्टर 14)" },
    { code: "104", name: "निजी केंद्र (खर्च/आवक)" }
  ];

  const DEFAULT_ACCOUNTS = [
    { id: "p1", code: "101", type: "private", name: "डेयरी निजी खाता (मुख्य)", phone: "98765 41201", route: "शांति नगर, बूथ 1", pref: "भैंस का दूध", balance: 1850, totalVolume: 420, entriesCount: 24 },
    { id: "p2", code: "102", type: "private", name: "निजी बूथ #2 (स्टॉक)", phone: "98221 89012", route: "ग्राम रामपुर", pref: "गाय का दूध", balance: 0, totalVolume: 510, entriesCount: 28 },
    { id: "p3", code: "103", type: "private", name: "निजी खाता (सेक्टर 14)", phone: "97654 33219", route: "सेक्टर 14, ब्लॉक A", pref: "भैंस का दूध", balance: 1440, totalVolume: 164, entriesCount: 26 },
    { id: "p4", code: "104", type: "private", name: "निजी केंद्र (खर्च/आवक)", phone: "98450 22310", route: "मुख्य डेयरी केंद्र", pref: "भैंस का दूध", balance: -500, totalVolume: 110, entriesCount: 14 }
  ];

  const DEFAULT_INVOICES = [
    {
      id: "MILK-1047",
      dateLabel: "आज, 07:45 AM",
      shift: "morning",
      entryType: "private",
      accountId: "p1",
      accountName: "डेयरी निजी खाता (मुख्य)",
      accountType: "private",
      items: [{ id: "buffalo", name: "भैंस का दूध", qty: 25, unit: "KG", fat: 7.4, snf: 9.1, rate: 74.96, total: 1874 }],
      subtotal: 1874,
      prevBalance: 1000,
      paidAmount: 1024,
      netBalance: 1850,
      paymentMode: "cash",
      status: "credit"
    },
    {
      id: "MILK-1046",
      dateLabel: "आज, 07:20 AM",
      shift: "morning",
      entryType: "private",
      accountId: "p3",
      accountName: "निजी खाता (सेक्टर 14)",
      accountType: "private",
      items: [{ id: "buffalo", name: "भैंस का दूध", qty: 14, unit: "KG", fat: 7.0, snf: 9.0, rate: 73.0, total: 1022 }],
      subtotal: 1022,
      prevBalance: 418,
      paidAmount: 0,
      netBalance: 1440,
      paymentMode: "credit",
      status: "credit"
    },
    {
      id: "MILK-1045",
      dateLabel: "आज, 06:55 AM",
      shift: "morning",
      entryType: "private",
      accountId: "p2",
      accountName: "निजी बूथ #2 (स्टॉक)",
      accountType: "private",
      items: [{ id: "cow", name: "गाय का दूध", qty: 15, unit: "KG", fat: 4.5, snf: 8.5, rate: 54.25, total: 814 }],
      subtotal: 814,
      prevBalance: 0,
      paidAmount: 814,
      netBalance: 0,
      paymentMode: "upi",
      status: "paid"
    },
    {
      id: "MILK-1044",
      dateLabel: "कल, 06:40 PM",
      shift: "evening",
      accountId: "p2",
      accountName: "निजी बूथ #2 (स्टॉक)",
      accountType: "private",
      items: [{ id: "cow", name: "गाय का दूध", qty: 32, unit: "KG", fat: 4.6, snf: 8.6, rate: 54.78, total: 1753 }],
      subtotal: 1753,
      prevBalance: 0,
      paidAmount: 1753,
      netBalance: 0,
      paymentMode: "cash",
      status: "paid"
    },
    {
      id: "MILK-1043",
      dateLabel: "कल, 06:10 PM",
      shift: "evening",
      entryType: "private",
      accountId: "p4",
      accountName: "निजी केंद्र (खर्च/आवक)",
      accountType: "private",
      items: [{ id: "buffalo", name: "भैंस का दूध", qty: 10, unit: "KG", fat: 7.2, snf: 9.0, rate: 73.92, total: 739 }],
      subtotal: 739,
      prevBalance: 0,
      paidAmount: 1239,
      netBalance: -500,
      paymentMode: "cash",
      status: "paid"
    }
  ];

  const DEFAULT_WEEKLY = [
    { day: "सोम", cow: 420, buffalo: 380, revenue: 50880 },
    { day: "मंगल", cow: 445, buffalo: 410, revenue: 54440 },
    { day: "बुध", cow: 410, buffalo: 395, revenue: 51400 },
    { day: "गुरु", cow: 465, buffalo: 430, revenue: 57000 },
    { day: "शुक्र", cow: 490, buffalo: 445, revenue: 59480 },
    { day: "शनि", cow: 530, buffalo: 485, revenue: 64600 },
    { day: "रवि", cow: 560, buffalo: 510, revenue: 68080 }
  ];

  const DEFAULT_COLLECTIONS = [
    { farmer: "निजी बूथ #1 (101)", type: "भैंस का दूध", fat: 7.4, snf: 9.1, qty: 65, rate: 74.96 },
    { farmer: "निजी बूथ #2 (102)", type: "गाय का दूध", fat: 4.4, snf: 8.6, qty: 90, rate: 53.94 },
    { farmer: "निजी सेक्टर 14 (103)", type: "गाय का दूध", fat: 4.8, snf: 8.7, qty: 45, rate: 55.73 },
    { farmer: "VLC मुख्य केंद्र (104)", type: "भैंस का दूध", fat: 6.9, snf: 8.9, qty: 80, rate: 72.42 }
  ];

  const DEFAULT_VLC_BILL = {
    sc: "101",
    sn: "BARAULI",
    date: "30/11/2026",
    fixedRate: 60.00,
    fixedRateLocked: true,
    rows: [
      { date: "21/10/2026", time: "M", clr: 0.0, wt: 73.50, fat: 7.60, snf: 9.00, rate: 60.00, value: 4798.08 },
      { date: "21/10/2026", time: "E", clr: 0.0, wt: 61.90, fat: 7.50, snf: 9.30, rate: 60.00, value: 4070.54 },
      { date: "22/10/2026", time: "M", clr: 0.0, wt: 83.00, fat: 7.20, snf: 9.10, rate: 60.00, value: 5285.44 },
      { date: "22/10/2026", time: "E", clr: 0.0, wt: 56.50, fat: 7.80, snf: 9.10, rate: 60.00, value: 3760.64 },
      { date: "23/10/2026", time: "M", clr: 0.0, wt: 78.20, fat: 4.70, snf: 8.60, rate: 60.00, value: 3916.26 },
      { date: "23/10/2026", time: "E", clr: 0.0, wt: 65.30, fat: 4.90, snf: 8.60, rate: 60.00, value: 3332.91 },
      { date: "24/10/2026", time: "M", clr: 0.0, wt: 81.77, fat: 4.90, snf: 8.60, rate: 60.00, value: 4173.54 },
      { date: "24/10/2026", time: "E", clr: 0.0, wt: 83.30, fat: 5.20, snf: 8.80, rate: 60.00, value: 4424.90 },
      { date: "25/10/2026", time: "M", clr: 0.0, wt: 83.70, fat: 4.80, snf: 8.60, rate: 60.00, value: 4231.87 },
      { date: "25/10/2026", time: "E", clr: 0.0, wt: 82.10, fat: 5.00, snf: 8.60, rate: 60.00, value: 4229.79 },
      { date: "26/10/2026", time: "M", clr: 0.0, wt: 85.80, fat: 4.50, snf: 8.50, rate: 60.00, value: 4187.04 },
      { date: "26/10/2026", time: "E", clr: 0.0, wt: 76.00, fat: 5.00, snf: 8.60, rate: 60.00, value: 3915.52 },
      { date: "27/10/2026", time: "M", clr: 0.0, wt: 91.00, fat: 5.10, snf: 8.70, rate: 60.00, value: 4761.12 },
      { date: "27/10/2026", time: "E", clr: 0.0, wt: 73.60, fat: 4.90, snf: 8.60, rate: 60.00, value: 3756.54 },
      { date: "28/10/2026", time: "M", clr: 0.0, wt: 80.40, fat: 4.80, snf: 8.60, rate: 60.00, value: 4065.02 },
      { date: "28/10/2026", time: "E", clr: 0.0, wt: 64.20, fat: 4.90, snf: 8.60, rate: 60.00, value: 3276.77 },
      { date: "29/10/2026", time: "M", clr: 0.0, wt: 81.00, fat: 4.70, snf: 8.60, rate: 60.00, value: 4056.48 },
      { date: "29/10/2026", time: "E", clr: 0.0, wt: 60.40, fat: 4.90, snf: 8.70, rate: 60.00, value: 3102.14 },
      { date: "30/10/2026", time: "M", clr: 0.0, wt: 84.10, fat: 4.60, snf: 8.70, rate: 60.00, value: 4198.27 },
      { date: "30/10/2026", time: "E", clr: 0.0, wt: 77.20, fat: 5.00, snf: 8.60, rate: 60.00, value: 3977.34 },
      { date: "31/10/2026", time: "M", clr: 0.0, wt: 129.90, fat: 5.00, snf: 8.60, rate: 60.00, value: 6692.45 },
      { date: "31/10/2026", time: "E", clr: 0.0, wt: 66.00, fat: 5.00, snf: 8.60, rate: 60.00, value: 3400.32 }
    ]
  };

  const DEFAULT_VLC_PRO_BILL = {
    sc: "112",
    sn: "VISHESH",
    date: "20/12/2026",
    hlDist: 0.00,
    rtCode: "",
    fixedRate: 63.00,
    fatRatio: 95,
    snfRatio: 5,
    stdFat: 6.5,
    stdSnf: 9.0,
    headLoad: 0.00,
    societyValue: 0.00,
    incentiveValue: 0.00,
    bankDeductionMode: "pct",
    bankDeductionPct: 0.1,
    bankDeductionFlat: 0.00,
    rows: [
      { date: "17/12/2026", time: "E", clr: 0.0, wt: 40.00, fat: 8.00, snf: 9.00, rate: 63.00, value: 3072.46 },
      { date: "18/12/2026", time: "M", clr: 0.0, wt: 39.50, fat: 7.90, snf: 8.90, rate: 63.00, value: 2996.31 },
      { date: "18/12/2026", time: "E", clr: 0.0, wt: 50.60, fat: 7.90, snf: 9.00, rate: 63.00, value: 3840.08 },
      { date: "19/12/2026", time: "M", clr: 0.0, wt: 39.40, fat: 7.80, snf: 9.00, rate: 63.00, value: 2953.82 },
      { date: "19/12/2026", time: "E", clr: 0.0, wt: 40.00, fat: 8.00, snf: 9.00, rate: 63.00, value: 3072.46 },
      { date: "20/12/2026", time: "M", clr: 0.0, wt: 44.50, fat: 8.00, snf: 9.10, rate: 63.00, value: 3419.67 },
      { date: "20/12/2026", time: "E", clr: 0.0, wt: 36.50, fat: 8.00, snf: 9.00, rate: 63.00, value: 2803.62 }
    ]
  };

  /**
   * VLC Pro Data two-axis rate engine (default: 95% FAT / 5% SNF @ 6.5% Fat / 9.0% SNF)
   * Matches the dot-matrix VLC Pro Data bill to the exact paisa:
   *   kgFatRate = round((rate * fatRatio / stdFat), 2)   // e.g. 63 * 95 / 6.5 = 920.77
   *   kgSnfRate = round((rate * snfRatio / stdSnf), 2)   // e.g. 63 *  5 / 9.0 =  35.00
   *   exactValue = (wt * fat / 100) * kgFatRate + (wt * snf / 100) * kgSnfRate
   */
  function computeVlcProDataRates(rate, cfg = {}) {
    const r = Number(rate) || 0;
    const fatRatio = cfg.fatRatio !== undefined && cfg.fatRatio !== "" ? Number(cfg.fatRatio) : 95;
    const snfRatio = cfg.snfRatio !== undefined && cfg.snfRatio !== "" ? Number(cfg.snfRatio) : 5;
    const stdFat = Number(cfg.stdFat) > 0 ? Number(cfg.stdFat) : 6.5;
    const stdSnf = Number(cfg.stdSnf) > 0 ? Number(cfg.stdSnf) : 9.0;
    const kgFatRate = Math.round(((r * fatRatio) / stdFat) * 100) / 100;
    const kgSnfRate = Math.round(((r * snfRatio) / stdSnf) * 100) / 100;
    return { kgFatRate, kgSnfRate, fatRatio, snfRatio, stdFat, stdSnf };
  }

  function computeVlcProDataRow(row, cfg = {}) {
    const wt = Number(row?.wt) || 0;
    const fat = Number(row?.fat) || 0;
    const snf = Number(row?.snf) || 0;
    const clr = Number(row?.clr) || 0;
    const rate = Number(row?.rate) || 0;
    const { kgFatRate, kgSnfRate } = computeVlcProDataRates(rate, cfg);
    const kgFatExact = (wt * fat) / 100;
    const kgSnfExact = (wt * snf) / 100;
    const exactValue = kgFatExact * kgFatRate + kgSnfExact * kgSnfRate;
    const kgFat = Math.round(kgFatExact * 100) / 100;
    const kgSnf = Math.round(kgSnfExact * 100) / 100;
    const value = Math.round(exactValue * 100) / 100;
    const effRate = wt > 0 ? Math.round((exactValue / wt) * 100) / 100 : 0;
    return { wt, fat, snf, clr, rate, kgFatRate, kgSnfRate, kgFatExact, kgSnfExact, exactValue, kgFat, kgSnf, value, effRate };
  }

  function computeVlcProDataSummary(bill) {
    const cfg = bill || {};
    let totalWt = 0;
    let totalKgFatExact = 0;
    let totalKgSnfExact = 0;
    let totalValueExact = 0;

    const computedRows = (bill?.rows || []).map(row => {
      const calc = computeVlcProDataRow(row, cfg);
      totalWt += calc.wt;
      totalKgFatExact += calc.kgFatExact;
      totalKgSnfExact += calc.kgSnfExact;
      totalValueExact += calc.exactValue;
      return { row, calc };
    });

    const totalKgFat = Math.round(totalKgFatExact * 100) / 100;
    const totalKgSnf = Math.round(totalKgSnfExact * 100) / 100;
    const producerValue = Math.round(totalValueExact * 100) / 100;
    const headLoad = Math.round((Number(bill?.headLoad) || 0) * 100) / 100;
    const societyValue = Math.round((Number(bill?.societyValue) || 0) * 100) / 100;
    const incentiveValue = Math.round((Number(bill?.incentiveValue) || 0) * 100) / 100;
    const earningsExact = producerValue + headLoad + societyValue + incentiveValue;
    const totalRounded = Math.round(earningsExact);
    const bankMode = bill?.bankDeductionMode === "flat" ? "flat" : "pct";
    const bankPct = bill?.bankDeductionPct !== undefined && bill?.bankDeductionPct !== "" ? Number(bill.bankDeductionPct) : 0.1;
    const bankDeduction = bankMode === "flat"
      ? Math.round((Number(bill?.bankDeductionFlat) || 0) * 100) / 100
      : Math.round(totalRounded * (bankPct / 100));
    const netPayable = Math.round((totalRounded - bankDeduction) * 100) / 100;

    return {
      computedRows,
      totalWt: Math.round(totalWt * 100) / 100,
      totalKgFat,
      totalKgSnf,
      producerValue,
      headLoad,
      societyValue,
      incentiveValue,
      totalRounded,
      bankMode,
      bankPct,
      bankDeduction,
      netPayable
    };
  }

  function createFreshState() {
    return {
      lang: "hi",
      shift: "morning",
      theme: "light",
      nextBillNum: 1048,
      fixedRate: 60.00,
      fixedRateLocked: true,
      tanks: { cow: 740, cowMax: 1000, buffalo: 820, buffaloMax: 1000 },
      milkTypes: structuredClone(MILK_TYPES),
      accounts: structuredClone(DEFAULT_ACCOUNTS),
      scDirectory: structuredClone(DEFAULT_SC_DIRECTORY),
      invoices: structuredClone(DEFAULT_INVOICES),
      weekly: structuredClone(DEFAULT_WEEKLY),
      collections: structuredClone(DEFAULT_COLLECTIONS),
      vlcBill: structuredClone(DEFAULT_VLC_BILL),
      vlcProBill: structuredClone(DEFAULT_VLC_PRO_BILL)
    };
  }

  function load() {
    try {
      const fresh = createFreshState();
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fresh;
      const parsed = JSON.parse(raw);
      return {
        ...fresh,
        ...parsed,
        vlcProBill: {
          ...fresh.vlcProBill,
          ...(parsed.vlcProBill || {}),
          rows: Array.isArray(parsed.vlcProBill?.rows)
            ? parsed.vlcProBill.rows
            : fresh.vlcProBill.rows
        }
      };
    } catch {
      return createFreshState();
    }
  }

  function save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  function reset() {
    const fresh = createFreshState();
    save(fresh);
    return fresh;
  }

  function getSampleVlcBill() {
    return structuredClone(DEFAULT_VLC_BILL);
  }

  function getSampleVlcProBill() {
    return structuredClone(DEFAULT_VLC_PRO_BILL);
  }

  return {
    load,
    save,
    reset,
    computeFatSnfRate,
    computeVlcProDataRates,
    computeVlcProDataRow,
    computeVlcProDataSummary,
    getSampleVlcBill,
    getSampleVlcProBill
  };
})();
