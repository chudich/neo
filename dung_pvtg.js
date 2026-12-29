// dung_pvtg.js
// Module dụng phương vị & thời gian (tiểu sự cá nhân, phối hợp niên biểu 60 Hoa Giáp + tiết khí + pvtt.js)
// Bổ sung: Menu Tìm Can Chi thủ công (ON/OFF) + thống kê Cát/Hung & tỷ lệ % từng tháng theo tiết khí.

(function (global) {
  "use strict";

  const CAN = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
  const CHI = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];

  const CAN_CHI_KEYS = [
    "GiapTy", "AtSuu", "BinhDan", "DinhMao", "MauThin", "KyTy", "CanhNgo", "TanMui", "NhamThan", "QuyDau",
    "GiapTuat", "AtHoi", "BinhTy", "DinhSuu", "MauDan", "KyMao", "CanhThin", "TanTy", "NhamNgo", "QuyMui",
    "GiapThan", "AtDau", "BinhTuat", "DinhHoi", "MauTy", "KySuu", "CanhDan", "TanMao", "NhamThin", "QuyTy",
    "GiapNgo", "AtMui", "BinhThan", "DinhDau", "MauTuat", "KyHoi", "CanhTy", "TanSuu", "NhamDan", "QuyMao",
    "GiapThin", "AtTy", "BinhNgo", "DinhMui", "MauThan", "KyDau", "CanhTuat", "TanHoi", "NhamTy", "QuySuu",
    "GiapDan", "AtMao", "BinhThin", "DinhTy", "MauNgo", "KyMui", "CanhThan", "TanDau", "NhamTuat", "QuyHoi"
  ];

  const PHUONG_TO_SON = {
    "Bắc": ["Nhâm", "Tý", "Quý"],
    "Đông Bắc": ["Sửu", "Cấn", "Dần"],
    "Đông": ["Giáp", "Mão", "Ất"],
    "Đông Nam": ["Thìn", "Tốn", "Tỵ"],
    "Nam": ["Bính", "Ngọ", "Đinh"],
    "Tây Nam": ["Mùi", "Khôn", "Thân"],
    "Tây": ["Canh", "Dậu", "Tân"],
    "Tây Bắc": ["Tuất", "Càn", "Hợi"]
  };

  const ALL_24_SON = [
    "Nhâm", "Tý", "Quý", "Sửu", "Cấn", "Dần", "Giáp", "Mão", "Ất",
    "Thìn", "Tốn", "Tỵ", "Bính", "Ngọ", "Đinh", "Mùi", "Khôn", "Thân",
    "Canh", "Dậu", "Tân", "Tuất", "Càn", "Hợi"
  ];

  const DANGEROUS_HUNG_KEYWORDS = [
    "Thái tuế", "Tuế phá", "Tam sát", "Niên khắc sơn gia", "Nguyệt phá",
    "Nguyệt khắc sơn gia", "Tuần sơn La hầu", "Đại sát", "Phi đại sát",
    "Ngũ quỷ", "Phá bại ngũ quỷ", "Độc hỏa", "Bính Đinh độc hỏa",
    "Thiên quan phù", "Địa quan phù", "Âm phủ", "Tọa sát hướng sát"
  ];

  const THANG_NAMES = ["", "Giêng", "Hai", "Ba", "Tư", "Năm", "Sáu", "Bảy", "Tám", "Chín", "Mười", "Một", "Chạp"];
  const MANUAL_TOGGLE_STORAGE_KEY = "dung_pvtg_manual_canchi_enabled";

  let manualCanChiEnabled = true;
  try {
    const saved = global.localStorage && global.localStorage.getItem(MANUAL_TOGGLE_STORAGE_KEY);
    if (saved === "0") manualCanChiEnabled = false;
  } catch (e) {}

  function stripTone(str) {
    return (str || "").toString().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/\s+/g, "");
  }

  function escHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getCanChiFromYear(year) {
    const y = parseInt(year, 10);
    if (isNaN(y)) return null;
    const idx = ((y - 4) % 60 + 60) % 60;
    return { index: idx, can: CAN[idx % 10], chi: CHI[idx % 12], label: CAN[idx % 10] + " " + CHI[idx % 12], key: CAN_CHI_KEYS[idx] };
  }

  function getYearDataStore() {
    const app = global.TraCuuApp;
    if (app && typeof app.getYearData === "function") return app.getYearData() || {};
    return global.NIENBIEU || {};
  }

  function findYearRecord(year, store) {
    const info = getCanChiFromYear(year);
    if (!info) return null;
    if (store[info.key]) return { key: info.key, data: store[info.key], canChi: info };
    const target = stripTone(info.label);
    for (const k of Object.keys(store)) {
      const rec = store[k];
      if (rec && stripTone(rec.name) === target) return { key: k, data: rec, canChi: info };
    }
    return { key: info.key, data: null, canChi: info };
  }

  function matchToken(rawStr, target) {
    if (!rawStr || !target) return false;
    const tokens = String(rawStr).split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok === target) return true;
      const sons = PHUONG_TO_SON[tok];
      if (sons && sons.indexOf(target) !== -1) return true;
    }
    return false;
  }

  function isDangerousHung(name) {
    const n = stripTone(name);
    return DANGEROUS_HUNG_KEYWORDS.some(k => n.indexOf(stripTone(k)) !== -1);
  }

  function getMonthStages(year) {
    const tc = global.TrachCat;
    if (tc && typeof tc.changCuaNam === "function") {
      const arr = tc.changCuaNam(year);
      if (Array.isArray(arr) && arr.length) {
        return arr.map((ch, i) => ({
          thang: ch.thang || (i + 1),
          tiet: ch.ten || ("Tiết " + (i + 1)),
          tu: ch.tu || null,
          den: ch.den || null
        }));
      }
    }
    const fallbackTiet = [
      "Lập Xuân", "Kinh Trập", "Thanh Minh", "Lập Hạ", "Mang Chủng", "Tiểu Thử",
      "Lập Thu", "Bạch Lộ", "Hàn Lộ", "Lập Đông", "Đại Tuyết", "Tiểu Hàn"
    ];
    return fallbackTiet.map((tiet, i) => ({ thang: i + 1, tiet, tu: null, den: null }));
  }

  function getDayCanChi(date) {
    const y0 = date.getFullYear(), m0 = date.getMonth() + 1, d0 = date.getDate();
    let y = y0, m = m0;
    if (m <= 2) { y--; m += 12; }
    const A = Math.floor(y / 100);
    const B = 2 - A + Math.floor(A / 4);
    const JD = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d0 + B - 1524.5;
    const canIdx = ((Math.floor(JD + 9.5) % 10) + 10) % 10;
    const chiIdx = ((Math.floor(JD + 1.5) % 12) + 12) % 12;
    return { can: CAN[canIdx], chi: CHI[chiIdx], label: CAN[canIdx] + " " + CHI[chiIdx] };
  }

  function getHourCanChi(date, dayCan) {
    const h = date.getHours(), m = date.getMinutes();
    const mins = h * 60 + m;
    const chiIdx = (mins >= 23 * 60 || mins < 60) ? 0 : Math.floor(((mins - 60) / 120) + 1) % 12;
    const chi = CHI[chiIdx];
    const canIdx0 = CAN.indexOf(dayCan);
    const startCan = canIdx0 >= 0 ? ((canIdx0 % 5) * 2) % 10 : 0;
    const can = CAN[(startCan + chiIdx) % 10];
    return { can, chi, label: can + " " + chi };
  }

  function extractSonListFromPvtt(entry) {
    if (!entry) return [];
    if (Array.isArray(entry)) return entry.slice();
    if (typeof entry === "string") return entry.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
    if (typeof entry === "object") {
      const out = [];
      Object.keys(entry).forEach(k => {
        const v = entry[k];
        if (Array.isArray(v)) v.forEach(x => out.push(x));
        else if (typeof v === "string") v.split(/[\s,]+/).forEach(x => { if (x.trim()) out.push(x.trim()); });
      });
      return out;
    }
    return [];
  }

  function queryPvtt(ageCanChiKey, ageLabel, monthIdx, yearRecord) {
    const pvtt = global.PVTT || global.pvttData || global.PvttData || (global.TraCuuApp && global.TraCuuApp.pvtt);
    const result = {
      available: false,
      hungTokens: [],
      catTokens: [],
      cleanRatio: null,
      note: ""
    };
    if (!pvtt) {
      result.note = "Chưa phát hiện dữ liệu/hàm từ pvtt.js.";
      return result;
    }

    let raw = null;
    if (typeof pvtt.traCuu === "function") raw = pvtt.traCuu({ tuoiKey: ageCanChiKey, tuoi: ageLabel, thang: monthIdx, nam: yearRecord && yearRecord.key });
    else if (typeof pvtt.getByAge === "function") raw = pvtt.getByAge(ageCanChiKey, monthIdx);
    else if (typeof pvtt === "object") {
      const map = pvtt.data || pvtt.byAge || pvtt;
      raw = map[ageCanChiKey] || map[ageLabel] || null;
    }

    if (!raw) {
      result.note = "pvtt.js không có bản ghi khớp cho " + ageLabel + ".";
      return result;
    }

    result.available = true;
    const mKey = "thang" + monthIdx;
    const hungSrc = raw.hungThang && raw.hungThang[mKey] ? raw.hungThang[mKey] : (raw.hung || raw.hungSon || raw.avoid || null);
    const catSrc = raw.catThang && raw.catThang[mKey] ? raw.catThang[mKey] : (raw.cat || raw.catSon || raw.clean || null);

    result.hungTokens = extractSonListFromPvtt(hungSrc);
    result.catTokens = extractSonListFromPvtt(catSrc);

    const total = result.catTokens.length + result.hungTokens.length;
    if (typeof raw.cleanRatio === "number") result.cleanRatio = raw.cleanRatio;
    else if (total > 0) result.cleanRatio = Math.round((result.catTokens.length / total) * 100);
    else if (result.catTokens.length > 0 && result.hungTokens.length === 0) result.cleanRatio = 95;
    else result.cleanRatio = 50;

    return result;
  }

  function evaluateYearMonthSons(yearData, monthIdx, nguyen, tietName) {
    const idx = Math.max(0, Math.min(11, (parseInt(monthIdx, 10) || 1) - 1));
    const tc = yearData.thangCat || {};
    const kh = (yearData.hung && yearData.hung.khaiSonHung) || {};
    const lh = (yearData.hung && yearData.hung.lapHuongHung) || {};
    const tp = (yearData.hung && yearData.hung.tuPhuongHung) || {};
    const hc = (yearData.hung && yearData.hung.chung) || {};
    const khT = yearData.khaiSonHungThang || {};
    const tpT = yearData.tuPhuongHungThang || {};

    const yearDangerTokens = [];
    Object.keys(hc).forEach(k => {
      if (isDangerousHung(k)) yearDangerTokens.push({ label: k, raw: hc[k] });
    });
    if (kh["Niên khắc sơn gia"]) yearDangerTokens.push({ label: "Niên khắc sơn gia", raw: kh["Niên khắc sơn gia"] });

    const tamKyMap = (tc["Tam Kỳ"] && tietName) ? (tc["Tam Kỳ"][tietName] || null) : null;

    const perSon = {};
    const goodSons = [];
    const extremeDangerTokens = new Set();
    const yearAvoidStems = new Set();

    yearDangerTokens.forEach(item => {
      CAN.forEach(c => { if (matchToken(item.raw, c)) yearAvoidStems.add(c); });
    });

    ALL_24_SON.forEach(son => {
      const catHits = [];
      const hungHits = [];
      const dangerHits = [];

      Object.keys(yearData.cat || {}).forEach(k => { if (matchToken(yearData.cat[k], son)) catHits.push(k); });
      Object.keys(tc).forEach(k => {
        if (k === "Tam Kỳ") return;
        const arr = tc[k];
        if (Array.isArray(arr) && matchToken(arr[idx], son)) catHits.push(k + " (tháng)");
      });
      if (tamKyMap) {
        Object.keys(tamKyMap).forEach(ky => {
          if (matchToken(tamKyMap[ky], son)) catHits.push("Tam Kỳ " + ky);
        });
      }
      if (yearData.tamNguyenTuBach && yearData.tamNguyenTuBach[nguyen]) {
        const tb = yearData.tamNguyenTuBach[nguyen];
        Object.keys(tb).forEach(s => { if (matchToken(tb[s], son)) catHits.push("Tử Bạch " + s); });
      }

      Object.keys(hc).forEach(k => {
        if (matchToken(hc[k], son)) {
          hungHits.push(k);
          if (isDangerousHung(k)) dangerHits.push(k);
        }
      });
      Object.keys(kh).forEach(k => {
        if (matchToken(kh[k], son)) {
          hungHits.push(k);
          if (isDangerousHung(k)) dangerHits.push(k);
        }
      });
      Object.keys(lh).forEach(k => {
        if (matchToken(lh[k], son)) {
          hungHits.push(k);
          if (isDangerousHung(k)) dangerHits.push(k);
        }
      });
      Object.keys(tp).forEach(k => {
        if (matchToken(tp[k], son)) {
          hungHits.push(k);
          if (isDangerousHung(k)) dangerHits.push(k);
        }
      });
      Object.keys(khT).forEach(k => {
        const arr = khT[k];
        if (Array.isArray(arr) && matchToken(arr[idx], son)) {
          hungHits.push(k + " (tháng)");
          if (isDangerousHung(k)) dangerHits.push(k);
        }
      });
      Object.keys(tpT).forEach(k => {
        const arr = tpT[k];
        if (Array.isArray(arr) && matchToken(arr[idx], son)) {
          hungHits.push(k + " (tháng)");
          if (isDangerousHung(k)) dangerHits.push(k);
        }
      });

      const total = catHits.length + hungHits.length;
      const cleanPct = total === 0 ? 100 : Math.round((catHits.length / total) * 100);
      const hasUndefeatedDanger = dangerHits.length > 0 && catHits.length <= dangerHits.length;

      if (hasUndefeatedDanger) {
        extremeDangerTokens.add(son);
      }

      const isGood = cleanPct >= 80 && !hasUndefeatedDanger;
      if (isGood) goodSons.push(son);

      perSon[son] = {
        son,
        catHits,
        hungHits,
        dangerHits,
        cleanPct,
        hasUndefeatedDanger,
        isGood,
        hasTamKy: catHits.some(x => x.indexOf("Tam Kỳ") === 0)
      };
    });

    return {
      perSon,
      goodSons,
      extremeDangerTokens: Array.from(extremeDangerTokens),
      yearAvoidStems: Array.from(yearAvoidStems),
      tamKyMap
    };
  }

  // ====================== TÌM CAN CHI THỦ CÔNG (NIÊN CHUNG + 12 THÁNG TIẾT KHÍ) ======================
  function calcRatio(catCount, hungCount) {
    const total = catCount + hungCount;
    if (total === 0) {
      return { catPct: 50, hungPct: 50, verdict: "Không có dữ liệu cát/hung", winner: "none" };
    }
    const catPct = Math.round((catCount / total) * 100);
    const hungPct = 100 - catPct;
    let verdict = "Cân bằng";
    let winner = "draw";
    if (catCount > hungCount) {
      verdict = "Cát thắng thế";
      winner = "cat";
    } else if (hungCount > catCount) {
      verdict = "Hung thắng thế";
      winner = "hung";
    }
    return { catPct, hungPct, verdict, winner };
  }

  function extractYearGeneralForTarget(yearData, target, nguyen) {
    const cat = [];
    const hung = [];

    Object.keys(yearData.cat || {}).forEach(k => {
      if (matchToken(yearData.cat[k], target)) cat.push("Năm: " + k);
    });
    if (yearData.tamNguyenTuBach && yearData.tamNguyenTuBach[nguyen]) {
      const tb = yearData.tamNguyenTuBach[nguyen];
      Object.keys(tb).forEach(s => {
        if (matchToken(tb[s], target)) cat.push("Tử Bạch " + nguyen + ": " + s);
      });
    }

    const h = yearData.hung || {};
    ["chung", "khaiSonHung", "lapHuongHung", "tuPhuongHung"].forEach(grp => {
      const obj = h[grp] || {};
      Object.keys(obj).forEach(k => {
        if (matchToken(obj[k], target)) hung.push("Năm/" + grp + ": " + k);
      });
    });

    return { target, cat, hung, ratio: calcRatio(cat.length, hung.length) };
  }

  function extractMonthTarget(yearData, target, monthIdx) {
    const idx = Math.max(0, Math.min(11, (parseInt(monthIdx, 10) || 1) - 1));
    const tc = yearData.thangCat || {};
    const khT = yearData.khaiSonHungThang || {};
    const tpT = yearData.tuPhuongHungThang || {};

    const cat = [];
    const hung = [];

    Object.keys(tc).forEach(k => {
      if (k === "Tam Kỳ") return;
      const arr = tc[k];
      if (Array.isArray(arr) && matchToken(arr[idx], target)) cat.push(k);
    });
    Object.keys(khT).forEach(k => {
      const arr = khT[k];
      if (Array.isArray(arr) && matchToken(arr[idx], target)) hung.push("KS: " + k);
    });
    Object.keys(tpT).forEach(k => {
      const arr = tpT[k];
      if (Array.isArray(arr) && matchToken(arr[idx], target)) hung.push("TP: " + k);
    });

    return { target, cat, hung, ratio: calcRatio(cat.length, hung.length) };
  }

  function analyzeManualCanChi(opts) {
    const cfg = opts || {};
    const targetYear = Math.max(1950, parseInt(cfg.targetYear, 10) || 2028);
    const can = CAN.indexOf(cfg.can) !== -1 ? cfg.can : "Đinh";
    const chi = CHI.indexOf(cfg.chi) !== -1 ? cfg.chi : "Sửu";
    const nguyen = cfg.nguyen || "Hạ";

    const store = getYearDataStore();
    const yearRec = findYearRecord(targetYear, store);
    if (!yearRec || !yearRec.data || yearRec.data.status === "input here") {
      return {
        ok: false,
        error: "Chưa có dữ liệu niên biểu cho năm " + targetYear + (yearRec ? " (" + yearRec.canChi.label + ")" : "") + "."
      };
    }

    const d = yearRec.data;
    const stages = getMonthStages(targetYear);

    const yearCan = extractYearGeneralForTarget(d, can, nguyen);
    const yearChi = extractYearGeneralForTarget(d, chi, nguyen);
    const yearCombinedRatio = calcRatio(
      yearCan.cat.length + yearChi.cat.length,
      yearCan.hung.length + yearChi.hung.length
    );

    const months = stages.map((st, i) => {
      const mNum = st.thang || (i + 1);
      const canRes = extractMonthTarget(d, can, mNum);
      const chiRes = extractMonthTarget(d, chi, mNum);

      const tamKyHits = [];
      const tkTable = d.thangCat && d.thangCat["Tam Kỳ"];
      if (tkTable && st.tiet) {
        const map = tkTable[st.tiet];
        if (map) {
          Object.keys(map).forEach(ky => {
            if (matchToken(map[ky], can)) tamKyHits.push(ky + " Kỳ (" + can + ")");
            if (matchToken(map[ky], chi)) tamKyHits.push(ky + " Kỳ (" + chi + ")");
          });
        }
      }

      const totalCat = canRes.cat.length + chiRes.cat.length + tamKyHits.length;
      const totalHung = canRes.hung.length + chiRes.hung.length;
      const combinedRatio = calcRatio(totalCat, totalHung);

      return {
        thang: mNum,
        thangName: THANG_NAMES[mNum] || mNum,
        tiet: st.tiet,
        tamKyHits,
        can: canRes,
        chi: chiRes,
        totalCat,
        totalHung,
        combinedRatio
      };
    });

    return {
      ok: true,
      meta: {
        targetYear,
        targetYearCanChi: yearRec.canChi.label,
        can,
        chi,
        pair: can + " " + chi,
        nguyen
      },
      yearSummary: {
        can: yearCan,
        chi: yearChi,
        combinedRatio: yearCombinedRatio
      },
      months
    };
  }

  function renderManualCanChiHtml(res) {
    if (!res || !res.ok) {
      return '<div class="empty-notice">' + escHtml(res && res.error ? res.error : "Không có dữ liệu niên biểu.") + '</div>';
    }
    const m = res.meta;
    const ys = res.yearSummary;

    let h = '<p><strong>Năm xét:</strong> ' + m.targetYear + ' (' + escHtml(m.targetYearCanChi) + ') | <strong>Can Chi thủ công:</strong> ' + escHtml(m.pair) + ' | <strong>Nguyên:</strong> ' + escHtml(m.nguyen) + '</p>';

    h += '<div class="section-box ks"><h4>Niên biểu năm chung (' + escHtml(m.targetYearCanChi) + ') — Tỷ lệ gộp: ' + ys.combinedRatio.catPct + '% Cát / ' + ys.combinedRatio.hungPct + '% Hung (' + escHtml(ys.combinedRatio.verdict) + ')</h4>';
    [ys.can, ys.chi].forEach(item => {
      h += '<div style="margin-bottom:6px;"><strong>' + escHtml(item.target) + '</strong> (' + item.ratio.catPct + '% Cát / ' + item.ratio.hungPct + '% Hung — <em>' + escHtml(item.ratio.verdict) + '</em>):<br>';
      h += (item.cat.length ? item.cat.map(x => '<span class="tag tag-cat">' + escHtml(x) + '</span>').join('') : '<span class="note">Không có cát năm</span>') + ' ';
      h += (item.hung.length ? item.hung.map(x => '<span class="tag tag-hung">' + escHtml(x) + '</span>').join('') : '<span class="note">Không có hung năm</span>');
      h += '</div>';
    });
    h += '</div>';

    h += '<div class="nb-table-wrap"><table class="nb-table"><thead><tr>' +
      '<th>Tháng / Tiết Khí</th>' +
      '<th>' + escHtml(m.can) + ' (Cát / Hung)</th>' +
      '<th>' + escHtml(m.chi) + ' (Cát / Hung)</th>' +
      '<th>Tam Kỳ</th>' +
      '<th>Tỷ lệ % (Cát / Hung)</th>' +
      '<th>Kết luận</th>' +
      '</tr></thead><tbody>';

    res.months.forEach(mo => {
      const r = mo.combinedRatio;
      const cls = r.winner === "cat" ? "tag-cat" : (r.winner === "hung" ? "tag-hung" : "tag-neutral");
      h += '<tr>' +
        '<td class="row-label">T.' + escHtml(mo.thangName) + '<br><span class="note">' + escHtml(mo.tiet) + '</span></td>' +
        '<td><strong>Cát:</strong> ' + escHtml(mo.can.cat.join(", ") || "—") + '<br><strong>Hung:</strong> ' + escHtml(mo.can.hung.join(", ") || "—") + '</td>' +
        '<td><strong>Cát:</strong> ' + escHtml(mo.chi.cat.join(", ") || "—") + '<br><strong>Hung:</strong> ' + escHtml(mo.chi.hung.join(", ") || "—") + '</td>' +
        '<td>' + escHtml(mo.tamKyHits.join(", ") || "—") + '</td>' +
        '<td><strong>' + r.catPct + '%</strong> / <strong>' + r.hungPct + '%</strong><br><span class="note">(' + mo.totalCat + ' cát / ' + mo.totalHung + ' hung)</span></td>' +
        '<td><span class="tag ' + cls + '">' + escHtml(r.verdict) + '</span></td>' +
        '</tr>';
    });

    h += '</tbody></table></div>';
    return h;
  }

  function setManualCanChiEnabled(enabled) {
    manualCanChiEnabled = !!enabled;
    try {
      if (global.localStorage) global.localStorage.setItem(MANUAL_TOGGLE_STORAGE_KEY, manualCanChiEnabled ? "1" : "0");
    } catch (e) {}

    const body = document.getElementById("manualCanChiBody");
    const cb = document.getElementById("manualCanChiToggle");
    const badge = document.getElementById("manualCanChiBadge");
    if (body) body.style.display = manualCanChiEnabled ? "block" : "none";
    if (cb) cb.checked = manualCanChiEnabled;
    if (badge) {
      badge.textContent = manualCanChiEnabled ? "ON" : "OFF";
      badge.className = "nb-state-badge";
    }
  }

  // ====================== PHÂN TÍCH CŨ (GIỮ NGUYÊN) ======================
  function buildDayHourPairs(monthEval, pvttInfo, targetDate) {
    const baseDate = targetDate instanceof Date && !isNaN(targetDate.getTime()) ? targetDate : new Date();
    const dayCC = getDayCanChi(baseDate);
    const hourCC = getHourCanChi(baseDate, dayCC.can);

    const avoidTokens = new Set(monthEval.extremeDangerTokens.concat(pvttInfo.hungTokens || []));
    const avoidStems = new Set(monthEval.yearAvoidStems || []);
    const goodStems = new Set(monthEval.goodSons.filter(s => CAN.indexOf(s) !== -1));
    const goodBranches = new Set(monthEval.goodSons.filter(s => CHI.indexOf(s) !== -1));

    const candidates = [dayCC, hourCC];
    const matched = [];
    const avoided = [];

    candidates.forEach(cc => {
      const hitDanger = avoidTokens.has(cc.can) || avoidTokens.has(cc.chi);
      const hitYearStem = avoidStems.has(cc.can);
      if (hitDanger || hitYearStem) {
        avoided.push({
          pair: cc.label,
          reason: hitYearStem ? "Phạm can hung chung của năm (" + cc.can + ")" : "Trùng phương tối nguy / hung tuổi"
        });
      } else {
        let bonus = 0;
        if (goodStems.has(cc.can)) bonus += 10;
        if (goodBranches.has(cc.chi)) bonus += 10;
        matched.push({ pair: cc.label, can: cc.can, chi: cc.chi, bonus });
      }
    });

    return { dayCC, hourCC, matched, avoided };
  }

  function findSuggestedWindows(ageCanChi, startYear, endYear, nguyen, store) {
    const suggestions = [];
    const yStart = Math.max(1950, parseInt(startYear, 10) || 2026);
    const yEnd = Math.max(yStart, parseInt(endYear, 10) || (yStart + 10));

    for (let y = yStart; y <= Math.min(yEnd, yStart + 30); y++) {
      const rec = findYearRecord(y, store);
      if (!rec || !rec.data || rec.data.status === "input here") continue;
      const stages = getMonthStages(y);
      stages.forEach(st => {
        const ev = evaluateYearMonthSons(rec.data, st.thang, nguyen, st.tiet);
        const tamKySons = [];
        Object.keys(ev.perSon).forEach(s => {
          if (ev.perSon[s].hasTamKy && ev.perSon[s].isGood) tamKySons.push(s);
        });
        if (ev.goodSons.length >= 3 && tamKySons.length > 0) {
          suggestions.push({
            year: y,
            yearCanChi: rec.canChi.label,
            thang: st.thang,
            thangName: THANG_NAMES[st.thang] || st.thang,
            tiet: st.tiet,
            goodCount: ev.goodSons.length,
            tamKySons: tamKySons.slice(0, 6)
          });
        }
      });
      if (suggestions.length >= 12) break;
    }
    return suggestions;
  }

  function analyze(opts) {
    const cfg = opts || {};
    const birthYear = Math.max(1950, parseInt(cfg.birthYear, 10) || 1997);
    const targetYear = Math.max(1950, parseInt(cfg.targetYear, 10) || 2028);
    const monthIdx = Math.max(1, Math.min(12, parseInt(cfg.month, 10) || 1));
    const nguyen = cfg.nguyen || "Hạ";
    const dateObj = cfg.date ? new Date(cfg.date) : new Date(targetYear, monthIdx, 10, 9, 0);

    const store = getYearDataStore();
    const ageInfo = getCanChiFromYear(birthYear);
    const yearRec = findYearRecord(targetYear, store);
    const stages = getMonthStages(targetYear);
    const stage = stages[monthIdx - 1] || { thang: monthIdx, tiet: "Lập Xuân" };

    if (!yearRec || !yearRec.data || yearRec.data.status === "input here") {
      return {
        ok: false,
        error: "Chưa có dữ liệu niên biểu cho năm " + targetYear + (yearRec ? " (" + yearRec.canChi.label + ")" : "") + "."
      };
    }

    const monthEval = evaluateYearMonthSons(yearRec.data, monthIdx, nguyen, stage.tiet);
    const pvttAge = queryPvtt(ageInfo.key, ageInfo.label, monthIdx, yearRec);
    const pvttYear = queryPvtt(yearRec.canChi.key, yearRec.canChi.label, monthIdx, yearRec);

    const ageCleanSons = pvttAge.catTokens.filter(s => (pvttAge.cleanRatio || 0) >= 90);
    const overlapCalmSons = monthEval.goodSons.filter(s => ageCleanSons.indexOf(s) !== -1);
    const clashButGoodSons = monthEval.goodSons.filter(s => pvttAge.hungTokens.indexOf(s) !== -1);

    const pairCheck = buildDayHourPairs(monthEval, pvttAge, dateObj);
    const suggestions = findSuggestedWindows(ageInfo, targetYear, targetYear + 12, nguyen, store);

    let stabilityBonus = overlapCalmSons.length * 5;
    if (clashButGoodSons.length > 0) stabilityBonus = Math.max(0, stabilityBonus - clashButGoodSons.length * 4);

    return {
      ok: true,
      meta: {
        birthYear,
        ageCanChi: ageInfo.label,
        targetYear,
        targetYearCanChi: yearRec.canChi.label,
        month: monthIdx,
        monthName: THANG_NAMES[monthIdx],
        tiet: stage.tiet,
        nguyen,
        warning: "Cảnh báo độ khớp: rất khó đạt 100% hoàn hảo; nếu phương cát hiện hành chỏi tuổi thì độ êm giảm, cần cân nhắc."
      },
      goodSons: monthEval.goodSons,
      monthEval,
      pvttAge,
      pvttYear,
      balance: {
        ageCleanSons,
        overlapCalmSons,
        clashButGoodSons,
        stabilityBonus
      },
      dayHourPairs: pairCheck,
      suggestions
    };
  }

  function renderHtml(res) {
    if (!res || !res.ok) {
      return '<div class="empty-notice">' + (res && res.error ? res.error : "Không có dữ liệu phân tích.") + '</div>';
    }
    const m = res.meta;
    const p = res.dayHourPairs;
    const b = res.balance;
    let h = '';
    h += '<p><strong>Tuổi:</strong> ' + m.birthYear + ' (' + m.ageCanChi + ') | <strong>Năm xét:</strong> ' + m.targetYear + ' (' + m.targetYearCanChi + ') | <strong>Tháng:</strong> ' + m.monthName + ' (' + m.tiet + ') | <strong>Nguyên:</strong> ' + m.nguyen + '</p>';
    h += '<div class="nien-khac-banner">' + m.warning + '</div>';
    h += '<div class="section-box ks"><h4>1. Phương vị tốt (sạch ≥ 80%, không hung nguy hiểm lấn át)</h4><div>' + (res.goodSons.length ? res.goodSons.map(s => '<span class="tag tag-cat">' + s + '</span>').join('') : '<span class="note">Không có</span>') + '</div></div>';
    h += '<div class="section-box lh"><h4>2. Cân đối PVTT tuổi (' + m.ageCanChi + ') &amp; Cặp Can Chi ngày/giờ</h4>';
    h += '<p><strong>Cát sạch ≥ 90% theo tuổi trùng phương cát tháng:</strong> ' + (b.overlapCalmSons.length ? b.overlapCalmSons.join(', ') : 'Không có') + ' (điểm êm +' + b.stabilityBonus + ')</p>';
    h += '<p><strong>Phương cát tháng nhưng chỏi hung tuổi (giảm độ êm):</strong> ' + (b.clashButGoodSons.length ? b.clashButGoodSons.join(', ') : 'Không có') + '</p>';
    h += '<p><strong>Ngày/Giờ xét:</strong> ' + p.dayCC.label + ' / ' + p.hourCC.label + '</p>';
    h += '<p><strong>Khớp dùng:</strong> ' + (p.matched.length ? p.matched.map(x => x.pair + ' (+' + x.bonus + ')').join(', ') : 'Không có') + '</p>';
    h += '<p><strong>Cần tránh:</strong> ' + (p.avoided.length ? p.avoided.map(x => x.pair + ' (' + x.reason + ')').join('; ') : 'Không có') + '</p></div>';
    h += '<div class="section-box tp"><h4>3. Gợi ý mốc tháng/tiết có Tam Kỳ &amp; phương cát</h4>';
    if (!res.suggestions.length) {
      h += '<p class="note">Chưa tìm thấy mốc nổi bật trong phạm vi quét.</p>';
    } else {
      h += '<ul>' + res.suggestions.map(s => '<li><strong>' + s.year + ' (' + s.yearCanChi + ') – Tháng ' + s.thangName + ' (' + s.tiet + '):</strong> ' + s.goodCount + ' phương tốt, Tam Kỳ: ' + s.tamKySons.join(', ') + '</li>').join('') + '</ul>';
    }
    h += '</div>';
    return h;
  }

  function mountUi(containerId) {
    const host = document.getElementById(containerId);
    if (!host) return;
    host.innerHTML =
      '<div class="card" id="dungPvtgCard">' +
      '<h2>Dụng Phương Vị &amp; Thời Gian (dung_pvtg.js)</h2>' +
      '<div class="row">' +
      '<div class="form-group"><label for="pvtgBirthYear">Năm sinh (≥ 1950):</label><input type="number" id="pvtgBirthYear" min="1950" value="1997" inputmode="numeric"></div>' +
      '<div class="form-group"><label for="pvtgTargetYear">Năm xét (≥ 1950):</label><input type="number" id="pvtgTargetYear" min="1950" value="2028" inputmode="numeric"></div>' +
      '<div class="form-group"><label for="pvtgMonth">Tháng theo tiết khí:</label><select id="pvtgMonth">' +
      THANG_NAMES.slice(1).map((n, i) => '<option value="' + (i + 1) + '">Tháng ' + n + '</option>').join('') +
      '</select></div>' +
      '<div class="form-group"><label for="pvtgNguyen">Nguyên:</label><select id="pvtgNguyen"><option value="Thượng">Thượng</option><option value="Trung">Trung</option><option value="Hạ" selected>Hạ</option></select></div>' +
      '<button type="button" id="pvtgRunBtn">Phân tích PV &amp; TG</button>' +
      '</div>' +
      '<div id="pvtgOutput" style="margin-top:12px;"></div>' +
      '</div>' +
      '<div class="card" id="manualCanChiCard">' +
      '<div class="nb-header-bar">' +
      '<h2>Tìm Can Chi (Thủ công – 12 Tháng Tiết Khí)</h2>' +
      '<label class="nb-toggle-wrap" title="Bật/Tắt khu vực Tìm Can Chi thủ công">' +
      '<span>Menu Can Chi</span>' +
      '<input type="checkbox" id="manualCanChiToggle">' +
      '<span class="nb-switch"></span>' +
      '<span class="nb-state-badge" id="manualCanChiBadge">' + (manualCanChiEnabled ? "ON" : "OFF") + '</span>' +
      '</label>' +
      '</div>' +
      '<div id="manualCanChiBody" style="display:' + (manualCanChiEnabled ? "block" : "none") + ';">' +
      '<div class="row">' +
      '<div class="form-group"><label for="manualCanChiYear">Năm xét (≥ 1950):</label><input type="number" id="manualCanChiYear" min="1950" value="2027" inputmode="numeric"></div>' +
      '<div class="form-group"><label for="manualCanSelect">Chọn Can:</label><select id="manualCanSelect">' +
      CAN.map(c => '<option value="' + c + '"' + (c === "Đinh" ? " selected" : "") + '>' + c + '</option>').join('') +
      '</select></div>' +
      '<div class="form-group"><label for="manualChiSelect">Chọn Chi:</label><select id="manualChiSelect">' +
      CHI.map(c => '<option value="' + c + '"' + (c === "Sửu" ? " selected" : "") + '>' + c + '</option>').join('') +
      '</select></div>' +
      '<div class="form-group"><label for="manualNguyenSelect">Nguyên:</label><select id="manualNguyenSelect"><option value="Thượng">Thượng</option><option value="Trung">Trung</option><option value="Hạ" selected>Hạ</option></select></div>' +
      '<button type="button" id="manualCanChiRunBtn">Tra Can Chi 12 Tháng</button>' +
      '</div>' +
      '<div id="manualCanChiOutput" style="margin-top:12px;"></div>' +
      '</div>' +
      '</div>';

    document.getElementById("pvtgRunBtn").addEventListener("click", function () {
      const birthYear = parseInt(document.getElementById("pvtgBirthYear").value, 10) || 1997;
      const targetYear = parseInt(document.getElementById("pvtgTargetYear").value, 10) || 2028;
      const month = parseInt(document.getElementById("pvtgMonth").value, 10) || 1;
      const nguyen = document.getElementById("pvtgNguyen").value || "Hạ";
      const out = analyze({ birthYear, targetYear, month, nguyen });
      document.getElementById("pvtgOutput").innerHTML = renderHtml(out);
    });

    const toggleEl = document.getElementById("manualCanChiToggle");
    if (toggleEl) {
      toggleEl.checked = manualCanChiEnabled;
      toggleEl.addEventListener("change", function () {
        setManualCanChiEnabled(toggleEl.checked);
      });
    }

    document.getElementById("manualCanChiRunBtn").addEventListener("click", function () {
      const targetYear = parseInt(document.getElementById("manualCanChiYear").value, 10) || 2027;
      const can = document.getElementById("manualCanSelect").value || "Đinh";
      const chi = document.getElementById("manualChiSelect").value || "Sửu";
      const nguyen = document.getElementById("manualNguyenSelect").value || "Hạ";
      const out = analyzeManualCanChi({ targetYear, can, chi, nguyen });
      document.getElementById("manualCanChiOutput").innerHTML = renderManualCanChiHtml(out);
    });
  }

  const api = {
    moduleId: "dung_pvtg",
    getCanChiFromYear,
    getMonthStages,
    evaluateYearMonthSons,
    queryPvtt,
    analyze,
    renderHtml,
    analyzeManualCanChi,
    renderManualCanChiHtml,
    setManualCanChiEnabled,
    isManualCanChiEnabled: function () { return manualCanChiEnabled; },
    mountUi
  };

  global.DungPVTG = api;
  if (global.TraCuuApp) global.TraCuuApp.dungPvtg = api;

  function onReady() {
    const anchor = document.getElementById("dungPvtgRoot");
    if (anchor) mountUi("dungPvtgRoot");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady);
  } else {
    onReady();
  }
  document.addEventListener("nienbieu:ready", onReady);
})(window);
