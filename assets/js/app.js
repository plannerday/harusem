/* 하루셈 — 계산기 동작 스크립트 (외부 라이브러리 없음) */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function D(s) {
    if (!s) return null;
    var p = s.split("-").map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    var d = new Date(p[0], p[1] - 1, p[2]);
    return isNaN(d.getTime()) ? null : d;
  }
  function dayDiff(a, b) { return Math.round((b.getTime() - a.getTime()) / 86400000); }
  function addMonths(d, n) {
    var x = new Date(d.getTime()), day = x.getDate();
    x.setDate(1);
    x.setMonth(x.getMonth() + n);
    var last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    x.setDate(Math.min(day, last));
    return x;
  }
  function fullYears(a, b) {
    var y = b.getFullYear() - a.getFullYear();
    var m = b.getMonth() - a.getMonth();
    if (m < 0 || (m === 0 && b.getDate() < a.getDate())) y -= 1;
    return Math.max(0, y);
  }
  function fullMonths(a, b) {
    var m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    if (b.getDate() < a.getDate()) m -= 1;
    return Math.max(0, m);
  }
  function fmt(n) {
    if (!isFinite(n)) n = 0;
    return Math.round(n).toLocaleString("ko-KR");
  }
  function won(n) { return fmt(n) + "원"; }
  function pct1(n) { return (Math.round(n * 10) / 10).toLocaleString("ko-KR") + "%"; }
  function num(f, name) {
    var el = f.elements[name];
    var v = el ? parseFloat(String(el.value).replace(/,/g, "")) : 0;
    return isFinite(v) ? v : 0;
  }
  function val(f, name) {
    var el = f.elements[name];
    return el ? el.value : "";
  }
  function checked(f, name) {
    var el = f.elements[name];
    return !!(el && el.checked);
  }
  function floor10(n) { return Math.floor(n / 10 + 1e-7) * 10; }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function hhmm(mins) {
    mins = Math.round(mins);
    var m = ((mins % 1440) + 1440) % 1440;
    return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
  }
  function hhmmKo(mins) {
    mins = Math.round(mins);
    var m = ((mins % 1440) + 1440) % 1440;
    var h = Math.floor(m / 60), mm = m % 60;
    var ap = h < 12 ? "오전" : "오후";
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return ap + " " + h12 + "시" + (mm ? " " + mm + "분" : "");
  }
  function duration(mins) {
    mins = Math.round(mins);
    var h = Math.floor(mins / 60), m = mins % 60;
    if (h && m) return h + "시간 " + m + "분";
    if (h) return h + "시간";
    return m + "분";
  }

  /* 억·만원 단위로 짧게 표시합니다(예: 3억 2,000만원). */
  function manwon(n) {
    n = Math.round(n);
    if (n === 0) return "0원";
    if (n >= 100000000) {
      var eok = Math.floor(n / 100000000);
      var man = Math.round((n % 100000000) / 10000);
      return eok + "억" + (man ? " " + fmt(man) + "만원" : "원");
    }
    if (n >= 1000000) return fmt(Math.round(n / 10000)) + "만원";
    return fmt(n) + "원";
  }

  function paint(result, map) {
    if (!result) return;
    Object.keys(map).forEach(function (k) {
      var el = result.querySelector('[data-out="' + k + '"]');
      if (!el) return;
      var v = map[k];
      if (v && typeof v === "object" && v.html !== undefined) el.innerHTML = v.html;
      else if (v && typeof v === "object" && v.cls !== undefined) { el.textContent = v.text; el.className = v.cls; }
      else el.textContent = v === null || v === undefined ? "—" : String(v);
    });
  }
  function showError(result, msg) {
    if (!result) return;
    result.classList.add("is-error");
    paint(result, { total: "—", note: msg });
  }
  function ok(result) { if (result) result.classList.remove("is-error"); }

  /* data-when 값을 가진 입력칸이나 결과 줄은, 지금 선택값에 해당할 때만 보입니다. */
  function showWhen(root, active) {
    if (!root || !active) return;
    var els = root.querySelectorAll("[data-when]");
    for (var i = 0; i < els.length; i++) {
      var want = els[i].getAttribute("data-when").split(/\s+/);
      var on = false;
      for (var j = 0; j < want.length; j++) {
        if (active.indexOf(want[j]) >= 0) { on = true; break; }
      }
      els[i].style.display = on ? "" : "none";
    }
  }

  /* ---------------- 1. 퇴직금 ---------------- */
  function calcSeverance(f, r) {
    var hire = D(val(f, "hire")), quit = D(val(f, "quit"));
    if (!hire || !quit) return showError(r, "입사일과 퇴사일을 모두 입력해 주세요.");
    if (quit <= hire) return showError(r, "퇴사일이 입사일보다 앞설 수 없습니다.");
    ok(r);
    var service = dayDiff(hire, quit) + 1;
    var from = addMonths(quit, -3);
    var totalDays = dayDiff(from, quit);
    var bonus = num(f, "bonus"), leavePay = num(f, "leavePay");
    var base = num(f, "pay") + bonus * 3 / 12 + leavePay * 3 / 12;
    var avg = totalDays > 0 ? base / totalDays : 0;
    var severanceDays = 30 * service / 365;
    var total = avg * severanceDays;
    var eligible = service >= 365;

    paint(r, {
      total: eligible ? fmt(total) : "0",
      sub: eligible ? "세전 · 재직 " + fmt(service) + "일 기준" : "1년 미만은 법정 퇴직금이 없습니다",
      avg: won(avg),
      base: won(base),
      totalDays: fmt(totalDays) + "일",
      service: fmt(service) + "일 (" + (service / 365).toFixed(1) + "년)",
      days: severanceDays.toFixed(1) + "일분",
      note: eligible
        ? "상여금 " + won(bonus * 3 / 12) + ", 연차수당 " + won(leavePay * 3 / 12) + "을 3개월분으로 환산해 포함했습니다."
        : "계속근로기간이 1년 미만이면 「근로자퇴직급여 보장법」상 퇴직금 지급 대상이 아닙니다. 수습기간도 계속근로기간에 포함됩니다."
    });
  }

  /* ---------------- 2. 실업급여 ---------------- */
  function calcUnemployment(f, r) {
    var monthly = num(f, "monthly"), hours = num(f, "hours") || 8;
    if (monthly <= 0) return showError(r, "퇴직 전 평균 월급을 입력해 주세요.");
    ok(r);
    var ageOver50 = val(f, "age") === "over50";
    var idx = parseInt(val(f, "tenure"), 10);
    var tableUnder = [120, 150, 180, 210, 240];
    var tableOver = [120, 180, 210, 240, 270];
    if (!(idx >= 0 && idx < 5)) idx = 0;
    var days = ageOver50 ? tableOver[idx] : tableUnder[idx];

    var baseDaily = monthly / 30;
    var raw = baseDaily * 0.6;
    var floor = Math.floor(10320 * hours * 0.8);
    var cap = 68100;
    var daily = Math.min(Math.max(raw, floor), cap);
    var applied = raw >= cap ? "상한액 적용" : (raw <= floor ? "하한액 적용" : "평균임금의 60% 적용");
    var total = daily * days;

    paint(r, {
      total: fmt(total),
      sub: "1일 " + won(daily) + " × " + days + "일 (세전, 비과세)",
      daily: won(daily),
      days: days + "일",
      base: won(raw),
      applied: applied,
      range: won(floor) + " ~ " + won(cap),
      monthly: won(daily * 30),
      note: "2026년 1월 1일 이후 이직자 기준입니다. 실제 수급액은 이직확인서의 임금과 관할 고용센터 심사로 확정됩니다."
    });
  }

  /* ---------------- 3. 육아휴직 급여 ---------------- */
  function calcParental(f, r) {
    var monthly = num(f, "monthly");
    var months = Math.max(1, Math.min(18, Math.round(num(f, "months"))));
    if (monthly <= 0) return showError(r, "월 통상임금을 입력해 주세요.");
    ok(r);
    var together = val(f, "mode") === "together";
    var caps = together ? [250, 250, 300, 350, 400, 450] : [250, 250, 250, 200, 200, 200];
    var rows = "<table><thead><tr><th>개월</th><th>지급률</th><th>지급액</th></tr></thead><tbody>";
    var total = 0;
    for (var i = 1; i <= months; i++) {
      var rate = i <= 6 ? 1 : 0.8;
      var cap = i <= 6 ? caps[i - 1] : 160;
      var calc = monthly * rate;
      var pay = Math.min(calc, cap * 10000);
      pay = Math.max(pay, 700000);
      total += pay;
      rows += "<tr><td>" + i + "개월</td><td>" + (rate === 1 ? "100%" : "80%") + "</td><td>" + fmt(pay) + "원</td></tr>";
    }
    rows += "</tbody></table>";
    paint(r, {
      total: fmt(total),
      sub: (together ? "부모 함께 육아휴직(6+6)" : "일반 육아휴직") + " · " + months + "개월, 세전",
      first: won(Math.max(700000, Math.min(monthly, (together ? 250 : 250) * 10000))),
      cap: together ? "250 → 450만원 (1~6개월)" : "250 → 200 → 160만원",
      rate: "1~6개월 100%, 7개월~ 80%",
      table: { html: rows },
      note: "월 상한액과 하한액(70만원)을 적용한 금액입니다. 휴직 기간 중 회사에서 받은 금품은 통상임금을 넘는 부분만큼 감액됩니다."
    });
  }

  /* ---------------- 4. 연차·연차수당 ---------------- */
  function calcAnnual(f, r) {
    var hire = D(val(f, "hire")), ref = D(val(f, "ref"));
    var monthly = num(f, "monthly"), used = Math.max(0, num(f, "used"));
    if (!hire || !ref) return showError(r, "입사일과 기준일을 입력해 주세요.");
    if (ref < hire) return showError(r, "기준일이 입사일보다 앞설 수 없습니다.");
    if (monthly <= 0) return showError(r, "월 통상임금을 입력해 주세요.");
    ok(r);
    var years = fullYears(hire, ref);
    var accrued, basis;
    if (years >= 1) {
      accrued = Math.min(25, 15 + Math.floor((years - 1) / 2));
      basis = "입사 " + years + "년차 · 15일 + 가산 " + (accrued - 15) + "일";
    } else {
      var months = Math.min(11, fullMonths(hire, ref));
      accrued = months;
      basis = "1년 미만 · 개근 " + months + "개월";
    }
    var daily = monthly / 209 * 8;
    var remain = Math.max(0, accrued - used);
    var allowance = remain * daily;
    var over = used > accrued;

    paint(r, {
      total: fmt(allowance),
      sub: over ? "사용일수가 발생일수보다 많습니다" : "잔여 " + remain + "일 × 1일 통상임금",
      accrued: accrued + "일",
      used: used + "일",
      remain: remain + "일",
      daily: won(daily),
      basis: basis,
      note: over
        ? "발생 연차보다 많이 사용한 경우 남은 연차수당은 없습니다. 회사 규정에 따라 초과 사용분을 정산할 수 있습니다."
        : "1일 통상임금은 월 통상임금 ÷ 209시간 × 8시간으로 계산했습니다. 실제 통상임금은 기본급과 고정수당을 기준으로 산정합니다."
    });
  }

  /* ---------------- 5. 4시간 반차 휴게 ---------------- */
  function calcHalfday(f, r) {
    var start = val(f, "start") || "09:00";
    var sp = start.split(":");
    var startMin = parseInt(sp[0], 10) * 60 + parseInt(sp[1], 10);
    var hours = num(f, "hours");
    if (!isFinite(startMin) || hours <= 0) return showError(r, "출근 시각과 근무시간을 입력해 주세요.");
    var request = checked(f, "request");
    var eligible = Math.abs(hours - 4) < 0.001;
    var breakMin = 0, note = "";
    if (hours < 4) {
      breakMin = 0;
      note = "4시간 미만 근무는 법정 휴게시간 의무가 없습니다.";
    } else if (eligible) {
      breakMin = request ? 0 : 30;
      note = request
        ? "2026년 12월 10일 시행 개정 근로기준법 제54조 단서에 따라, 명시적으로 요청하면 30분 휴게 없이 4시간 근무 후 퇴근할 수 있습니다."
        : "휴게 면제를 요청하지 않으면 근로시간 도중 30분 이상의 휴게시간이 부여됩니다.";
    } else if (hours < 8) {
      breakMin = 30;
      note = "실근로시간이 4시간을 초과하면 개정 단서가 적용되지 않습니다. 30분 이상 휴게시간을 부여해야 합니다.";
    } else {
      breakMin = 60;
      note = "8시간 이상 근무는 1시간 이상의 휴게시간이 필요합니다.";
    }
    var endMin = startMin + hours * 60 + breakMin;
    var compareMin = startMin + hours * 60 + (eligible ? 30 : breakMin);
    var msg = "안녕하세요. 오늘 반차(4시간 근무)를 사용하는데, 2026년 12월 10일 시행된 개정 근로기준법 제54조 단서에 따라 휴게시간을 이용하지 않고 4시간 근무 후 바로 퇴근하고자 합니다. 휴게시간 미사용 의사를 명시적으로 요청드립니다. 감사합니다.";

    paint(r, {
      total: hhmm(endMin),
      sub: "실근로 " + duration(hours * 60) + (breakMin ? " + 휴게 " + duration(breakMin) : " · 휴게 없음"),
      stay: duration(hours * 60 + breakMin),
      breakTime: breakMin ? duration(breakMin) : "없음",
      compare: "휴게 부여 시 " + hhmm(compareMin) + " (" + hhmmKo(compareMin) + ")",
      status: eligible ? (request ? "휴게 면제 요청 가능" : "요청 시 면제 가능") : "면제 요청 대상 아님",
      statusCls: "status-pill " + (eligible ? (request ? "is-ok" : "is-ready") : "is-no"),
      note: note + (eligible ? " 요청은 구두·서면·전산 모두 가능하지만, 기록을 남겨 두는 편이 안전합니다." : ""),
      msg: msg
    });
  }

  /* ---------------- 6. 마켓 마진 ---------------- */
  function calcMarket(f, r) {
    var price = num(f, "price"), cost = num(f, "cost"), feeRate = num(f, "fee");
    var ship = num(f, "ship"), ad = num(f, "ad"), etc = num(f, "etc");
    if (price <= 0) return showError(r, "판매가를 입력해 주세요.");
    ok(r);
    var fee = price * feeRate / 100;
    var vat = checked(f, "vat") ? (price - cost) / 11 : 0;
    var profit = price - cost - fee - ship - ad - etc - vat;
    var margin = profit / price * 100;
    var fixed = cost + fee + ship + etc + vat;
    var contribution = price - fixed;
    var bep = contribution > 0 ? price / contribution * 100 : 0;

    paint(r, {
      total: fmt(profit),
      sub: margin >= 0 ? "마진율 " + pct1(margin) : "마이너스 마진 " + pct1(margin),
      price: won(price),
      fee: won(fee),
      cost: won(cost),
      ship: won(ship + etc),
      vat: checked(f, "vat") ? won(vat) : "미반영",
      profit: won(profit),
      margin: pct1(margin),
      bep: contribution > 0 ? Math.round(bep) + "%" : "—",
      maxAd: contribution > 0 ? won(contribution) : "광고비 0원",
      note: contribution > 0
        ? "광고비를 개당 " + won(contribution) + " 넘게 쓰면 이 상품은 손해입니다. 손익분기 ROAS는 매출 ÷ 광고비가 " + Math.round(bep) + "%가 되는 지점입니다."
        : "원가·수수료·배송비를 빼면 남는 금액이 없습니다. 판매가를 올리거나 원가를 낮춰야 합니다."
    });
  }

  /* ---------------- 7. 배달앱 마진 ---------------- */
  function calcDelivery(f, r) {
    var price = num(f, "price"), cost = num(f, "cost");
    var commission = num(f, "commission"), payment = num(f, "payment");
    var delivery = num(f, "delivery"), etc = num(f, "etc");
    if (price <= 0) return showError(r, "음식 판매가를 입력해 주세요.");
    ok(r);
    var cFee = price * commission / 100;
    var pFee = price * payment / 100;
    var profit = price - cost - cFee - pFee - delivery - etc;
    var margin = profit / price * 100;
    var totalFee = cFee + pFee + delivery + etc;

    paint(r, {
      total: fmt(profit),
      sub: margin >= 0 ? "주문금액 대비 " + pct1(margin) : "건당 " + won(Math.abs(profit)) + " 손해",
      price: won(price),
      commission: won(cFee) + " (" + commission + "%)",
      payment: won(pFee) + " (" + payment + "%)",
      delivery: won(delivery),
      cost: won(cost),
      totalFee: won(totalFee),
      margin: pct1(margin),
      note: profit >= 0
        ? "재료비와 앱 수수료, 사장님 부담 배달비를 모두 뺀 금액입니다. 여기에 광고비·포장비·인건비는 별도로 계산해야 합니다."
        : "지금 조건에서는 한 건 팔 때마다 손해가 납니다. 배달비 부담 구간이나 메뉴 가격을 다시 확인해 보세요."
    });
  }

  /* ---------------- 8. 부가세 ---------------- */
  function calcVat(f, r) {
    var amount = num(f, "amount");
    if (amount <= 0) return showError(r, "금액을 입력해 주세요.");
    ok(r);
    var mode = val(f, "mode");
    var supply, vat, total;
    if (mode === "total") {
      total = amount;
      supply = amount / 1.1;
      vat = total - supply;
    } else {
      supply = amount;
      vat = amount * 0.1;
      total = amount + vat;
    }
    paint(r, {
      total: fmt(total),
      sub: "부가세 " + won(vat) + " 포함",
      supply: won(supply),
      vat: won(vat),
      total2: won(total),
      note: "일반과세자는 매출세액에서 매입세액을 뺀 금액을 납부합니다. 위 금액은 매출 한 건 기준의 부가세입니다."
    });
  }

  function calcSimpleVat(f, r) {
    var revenue = num(f, "revenue");
    var rate = num(f, "industry");
    if (revenue <= 0) return showError(r, "연 매출(공급대가)을 입력해 주세요.");
    ok(r);
    var tax = revenue * rate / 100 * 0.1;
    paint(r, {
      total: fmt(tax),
      sub: "공제 전 예상 부가세",
      revenue: won(revenue),
      rate: rate + "%",
      effective: (rate / 10).toFixed(1) + "%",
      note: "간이과세자는 매입 공급대가의 0.5%, 카드·현금영수증 발행분의 1.3%(연 1천만원 한도)를 공제받을 수 있습니다. 연 매출 4,800만원 미만이면 납부가 면제됩니다."
    });
  }

  /* ---------------- 9. 원천징수 ---------------- */
  function calcWithholding(f, r) {
    var amount = num(f, "amount");
    if (amount <= 0) return showError(r, "금액을 입력해 주세요.");
    ok(r);
    var rate = val(f, "type") === "other" ? 0.088 : 0.033;
    var mode = val(f, "mode");
    var gross, tax, net;
    if (mode === "net") {
      net = amount;
      gross = amount / (1 - rate);
      tax = gross - net;
    } else {
      gross = amount;
      tax = gross * rate;
      net = gross - tax;
    }
    var incomeRate = rate === 0.088 ? 0.08 : 0.03;
    paint(r, {
      total: fmt(net),
      sub: "원천징수 " + won(tax) + " 차감 후",
      gross: won(gross),
      tax: won(tax),
      net: won(net),
      income: won(gross * incomeRate),
      local: won(gross * incomeRate * 0.1),
      rate: rate === 0.088 ? "8.8% (기타소득)" : "3.3% (사업소득)",
      note: "원천징수는 미리 내는 세금입니다. 다음 해 5월 종합소득세 신고에서 다른 소득과 합산해 정산합니다."
    });
  }

  /* ---------------- 10. 연봉 실수령액 ---------------- */
  var GANI_ROWS = null;
  function ganiRows() {
    if (GANI_ROWS) return GANI_ROWS;
    var d = window.HARUSEM_GANI;
    if (!d) return null;
    GANI_ROWS = d.split(";").map(function (row) {
      return row.split("|").map(Number);
    });
    return GANI_ROWS;
  }

  /* 2026년 근로소득 간이세액표(소득세법 시행령 별표 2)에서 월 소득세를 찾습니다. */
  function ganiLookup(monthly, family) {
    var rows = ganiRows();
    if (!rows) return { tax: 0, source: "표 없음" };
    var fam = Math.max(1, Math.min(11, Math.round(family) || 1));
    var col = fam + 1; /* 행 배열: [하한, 상한, 가족1 ... 가족11] */
    if (monthly < 770000) return { tax: 0, source: "과세액 77만원 미만" };
    var lastRow = rows[rows.length - 1];
    if (monthly > 10000000) {
      var base = lastRow[col];
      var over = monthly - 10000000;
      var add;
      if (monthly <= 14000000) add = over * 0.98 * 0.35 + 25000;
      else if (monthly <= 28000000) add = 1397000 + over * 0.98 * 0.38;
      else if (monthly <= 30000000) add = 6610600 + over * 0.98 * 0.40;
      else if (monthly <= 45000000) add = 7394600 + over * 0.40;
      else if (monthly <= 87000000) add = 13394600 + over * 0.42;
      else add = 31034600 + over * 0.45;
      return { tax: floor10(base + add), source: "1,000만원 초과 계산식" };
    }
    var k = monthly / 1000; /* 표의 구간 단위는 천원 */
    var lo = 0, hi = rows.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (k < rows[mid][0]) hi = mid - 1;
      else if (mid < rows.length - 1 && k >= rows[mid + 1][0]) lo = mid + 1;
      else return { tax: rows[mid][col], source: "간이세액표" };
    }
    return { tax: 0, source: "간이세액표" };
  }

  /* 월 세전 급여에서 4대보험·간이세액표 공제를 계산합니다(연봉 실수령액·역산·초과근무 공용). */
  function salaryParts(monthlyGross, nontax, family, child) {
    var taxable = Math.max(0, monthlyGross - nontax);
    if (taxable <= 0) {
      return { taxable: 0, pension: 0, health: 0, care: 0, employ: 0, insurance: 0, tax: 0, localTax: 0, childCut: 0, deduction: 0, net: monthlyGross, source: "과세 대상 없음" };
    }
    var pensionBase = Math.min(Math.max(Math.floor(taxable / 1000) * 1000, 410000), 6590000);
    var pension = floor10(pensionBase * 0.0475);
    var healthTotal = Math.min(Math.max(Math.floor(taxable * 0.0719), 20160), 9183480);
    var health = Math.floor(healthTotal / 2);
    var care = floor10(health * 0.9448 / 7.19);
    var employ = floor10(taxable * 0.009);
    var found = ganiLookup(taxable, family);
    var tax = found.tax;
    var childCut = 0;
    if (child === 1) childCut = 20830;
    else if (child === 2) childCut = 45830;
    else if (child >= 3) childCut = 45830 + (child - 2) * 33330;
    tax = Math.max(0, tax - childCut);
    var localTax = Math.floor(tax * 0.1);
    var insurance = pension + health + care + employ;
    var deduction = insurance + tax + localTax;
    return { taxable: taxable, pension: pension, health: health, care: care, employ: employ, insurance: insurance, tax: tax, localTax: localTax, childCut: childCut, deduction: deduction, net: monthlyGross - deduction, source: found.source };
  }

  function calcSalary(f, r) {
    var amount = num(f, "amount");
    if (amount <= 0) return showError(r, "연봉 또는 월급을 입력해 주세요.");
    var monthlyGross = val(f, "mode") === "monthly" ? amount : amount / 12;
    var nontax = Math.min(Math.max(0, num(f, "nontax")), 200000);
    var taxable = Math.max(0, monthlyGross - nontax);
    if (taxable <= 0) return showError(r, "비과세액이 급여보다 클 수 없습니다.");
    ok(r);

    var family = Math.max(1, Math.min(11, Math.round(num(f, "family")) || 1));
    var child = Math.max(0, Math.round(num(f, "child")) || 0);

    /* 국민연금: 기준소득월액(천원 미만 절사, 41만~659만) × 4.75% */
    var pensionBase = Math.min(Math.max(Math.floor(taxable / 1000) * 1000, 410000), 6590000);
    var pension = floor10(pensionBase * 0.0475);

    /* 건강보험: 보수월액 × 7.19%의 절반(근로자), 보험료액 상·하한 적용 */
    var healthTotal = Math.min(Math.max(Math.floor(taxable * 0.0719), 20160), 9183480);
    var health = Math.floor(healthTotal / 2);
    /* 장기요양: 건강보험료(근로자분) × 0.9448 ÷ 7.19 */
    var care = floor10(health * 0.9448 / 7.19);

    /* 고용보험(실업급여): 보수월액 × 0.9% */
    var employ = floor10(taxable * 0.009);

    /* 소득세: 간이세액표 − 8~20세 자녀 공제 */
    var found = ganiLookup(taxable, family);
    var tax = found.tax;
    var childCut = 0;
    if (child === 1) childCut = 20830;
    else if (child === 2) childCut = 45830;
    else if (child >= 3) childCut = 45830 + (child - 2) * 33330;
    tax = Math.max(0, tax - childCut);
    var localTax = Math.floor(tax * 0.1);

    var insurance = pension + health + care + employ;
    var deduction = insurance + tax + localTax;
    var net = monthlyGross - deduction;
    var rate = deduction / monthlyGross * 100;

    paint(r, {
      total: fmt(net),
      sub: "세전 " + won(monthlyGross) + " · 공제 " + won(deduction) + " (" + pct1(rate) + ")",
      gross: won(monthlyGross),
      nontax: nontax ? won(nontax) : "없음",
      pension: won(pension),
      health: won(health),
      care: won(care),
      employ: won(employ),
      insurance: won(insurance),
      tax: tax ? won(tax) : "0원",
      local: localTax ? won(localTax) : "0원",
      deduction: won(deduction),
      net: won(net),
      annual: won(net * 12),
      annualDeduction: won(deduction * 12),
      note: "2026년 4대보험 요율과 " + found.source + "로 계산했습니다. 부양가족 " + family + "명" + (childCut ? ", 8~20세 자녀 " + child + "명 공제 " + won(childCut) + " 반영" : "") + ". 실제 급여명세서는 상여·수당 구성과 연말정산에 따라 달라질 수 있습니다."
    });
  }

  /* ---------------- 11. 주휴수당 ---------------- */
  function calcWeeklyHoliday(f, r) {
    var pay = num(f, "pay"), hours = num(f, "hours"), days = Math.max(1, Math.round(num(f, "days")) || 5);
    if (pay <= 0) return showError(r, "시급을 입력해 주세요.");
    if (hours <= 0) return showError(r, "주 소정근로시간을 입력해 주세요.");
    ok(r);
    var eligible = hours >= 15;
    var holidayHours = Math.min(hours, 40) / 40 * 8;
    var holidayPay = eligible ? Math.floor(holidayHours * pay) : 0;
    var weekPay = Math.floor(hours * pay) + holidayPay;
    var converted = weekPay / hours;
    var monthly = Math.floor(weekPay * 4.345);
    /* 근무일수가 5일 미만이면 1일 소정근로시간을 근무일수로 나눈 값(대법원 2022다291153)도 참고로 보여 줍니다. */
    var byDays = days < 5 ? Math.floor((hours / days) * pay) : null;
    var minimum = 10320;
    var note = eligible
      ? "주 소정근로시간이 15시간 이상이고 그 주의 소정근로일을 개근하면 주휴수당이 발생합니다. 4주 평균이 15시간 미만이면 적용되지 않습니다."
      : "4주 평균 주 소정근로시간이 15시간 미만이면 근로기준법 제55조의 유급주휴일이 적용되지 않아 주휴수당이 없습니다.";
    if (pay < minimum) note += " 입력한 시급 " + fmt(pay) + "원은 2026년 최저임금 " + fmt(minimum) + "원보다 낮습니다.";

    paint(r, {
      total: fmt(holidayPay),
      sub: eligible ? "주휴 " + (Math.round(holidayHours * 100) / 100) + "시간 × 시급 " + won(pay) : "주 15시간 미만 · 주휴수당 없음",
      status: eligible ? "주휴수당 대상" : "주휴수당 대상 아님",
      statusCls: "status-pill " + (eligible ? "is-ok" : "is-no"),
      holidayHours: (Math.round(holidayHours * 100) / 100) + "시간",
      weekPay: won(weekPay),
      converted: won(converted),
      monthly: won(monthly),
      minwage: pay >= minimum ? "최저임금 이상" : "최저임금 미달",
      byDays: byDays === null ? "해당 없음 (주 5일 이상)" : won(byDays) + " (" + (Math.round(hours / days * 100) / 100) + "시간 기준)",
      note: note
    });
  }

  /* ---------------- 12. 대출 이자·월 상환금 ---------------- */
  function loanSchedule(P, monthlyRate, n, method) {
    var rows = [], bal = P, i, pay, principalPart, interest;
    for (i = 1; i <= n; i++) {
      if (method === "equalPrincipal") {
        principalPart = P / n;
        interest = bal * monthlyRate;
        pay = principalPart + interest;
        bal -= principalPart;
      } else if (method === "bullet") {
        interest = P * monthlyRate;
        principalPart = i === n ? P : 0;
        pay = interest + principalPart;
        bal = i === n ? 0 : P;
      } else {
        pay = monthlyRate > 0 ? P * monthlyRate / (1 - Math.pow(1 + monthlyRate, -n)) : P / n;
        interest = bal * monthlyRate;
        principalPart = pay - interest;
        bal -= principalPart;
      }
      rows.push({ n: i, pay: pay, interest: interest, principal: principalPart, balance: Math.max(0, bal) });
    }
    return rows;
  }

  function calcLoan(f, r) {
    var P = num(f, "principal"), rate = num(f, "rate");
    var n = Math.round(num(f, "term"));
    if (val(f, "unit") === "years") n = n * 12;
    if (P <= 0) return showError(r, "대출금액을 입력해 주세요.");
    if (n <= 0) return showError(r, "대출기간을 입력해 주세요.");
    if (n > 600) n = 600;
    ok(r);
    var method = val(f, "method");
    var mr = rate / 100 / 12;
    var sched = loanSchedule(P, mr, n, method);
    var first = sched[0].pay, lastPay = sched[sched.length - 1].pay;
    var total = sched.reduce(function (a, x) { return a + x.pay; }, 0);
    var interestSum = sched.reduce(function (a, x) { return a + x.interest; }, 0);
    var name = method === "equalPrincipal" ? "원금균등분할상환" : method === "bullet" ? "만기일시상환" : "원리금균등분할상환";

    var html = "<table><thead><tr><th>회차</th><th>상환금</th><th>이자</th><th>남은 원금</th></tr></thead><tbody>";
    var marks = [];
    for (var k = 0; k < sched.length; k++) {
      if (k === 0 || (k + 1) % 12 === 0 || k === sched.length - 1) marks.push(k);
    }
    if (marks.length > 8) {
      marks = marks.filter(function (k) { return k === 0 || k === sched.length - 1 || ((k + 1) % 24 === 0); });
    }
    marks.forEach(function (k) {
      var x = sched[k];
      html += "<tr><td>" + x.n + "회</td><td>" + fmt(x.pay) + "원</td><td>" + fmt(x.interest) + "원</td><td>" + fmt(x.balance) + "원</td></tr>";
    });
    html += "</tbody></table>";

    var note;
    if (interestSum <= 0) {
      note = "금리가 0%라 이자가 없습니다. " + (method === "bullet"
        ? "만기일시는 매달 내는 돈이 없고 만기에 원금 " + won(P) + "을 갚습니다."
        : "매달 원금만 나눠 갚습니다.");
    } else if (method === "bullet") {
      note = "만기일시상환은 매달 이자만 내다가 마지막 달에 원금 " + won(P) + "을 함께 갚습니다. 마지막 달 상환액은 " + won(P + lastPay) + "입니다.";
    } else {
      note = "중도상환수수료, 변동금리, 거치기간은 반영하지 않았습니다. 실제 상환액은 금융기관 약정과 다를 수 있습니다.";
    }

    paint(r, {
      total: fmt(first),
      sub: name + " · " + n + "개월 · 연 " + rate + "%",
      first: won(first),
      last: method === "equalPrincipal" ? won(lastPay) : (method === "bullet" ? won(P + lastPay) : won(lastPay)),
      monthly: method === "equalPrincipal" ? won(first) + " → " + won(lastPay) : (method === "bullet" ? won(first) + " (이자만)" : won(first)),
      interest: won(interestSum),
      totalPay: won(total),
      principal: won(P),
      avgInterest: won(interestSum / n),
      table: { html: html },
      note: note
    });
  }

  /* ---------------- 13. 예금·적금 만기 수령액 ---------------- */
  var DEP_TAX = [
    { key: "general", label: "일반과세 15.4%" },
    { key: "ts95", label: "세금우대 9.5%" },
    { key: "ts59", label: "세금우대 5.9%" },
    { key: "ts14", label: "세금우대 1.4%" },
    { key: "exempt", label: "비과세 0%" }
  ];

  /* 이자에 붙는 세금. 일반과세는 소득세 14% + 그 10%의 지방소득세, 나머지는 분리과세라 한 번에 뗍니다. */
  function depTax(interest, key) {
    if (key === "exempt") return { tax: 0, income: 0, local: 0 };
    if (key === "general") {
      var it = floor10(interest * 0.14);
      var lt = floor10(it * 0.1);
      return { tax: it + lt, income: it, local: lt };
    }
    var rate = key === "ts95" ? 0.095 : key === "ts59" ? 0.059 : 0.014;
    var t = floor10(interest * rate);
    return { tax: t, income: t, local: 0 };
  }

  function depFigures(f) {
    var savings = val(f, "kind") === "savings";
    var amount = num(f, "amount");
    var months = Math.round(num(f, "months"));
    if (months > 600) months = 600;
    var annual = num(f, "rate");
    var r = annual / 100 / 12;
    var compound = val(f, "rateMode") === "compound";
    var principal, interest;
    if (savings) {
      principal = amount * months;
      if (compound) interest = r > 0 ? amount * (1 + r) * (Math.pow(1 + r, months) - 1) / r - principal : 0;
      else interest = amount * r * months * (months + 1) / 2;
    } else {
      principal = amount;
      interest = compound ? amount * (Math.pow(1 + r, months) - 1) : amount * annual / 100 * months / 12;
    }
    return { savings: savings, amount: amount, months: months, annual: annual, compound: compound, principal: principal, interest: Math.max(0, interest) };
  }

  function calcDeposit(f, r) {
    var d = depFigures(f);
    if (d.amount <= 0) return showError(r, "금액을 입력해 주세요.");
    if (d.months <= 0) return showError(r, "가입 기간을 1개월 이상으로 입력해 주세요.");
    if (d.annual < 0) return showError(r, "이자율을 확인해 주세요.");
    ok(r);
    var mode = val(f, "tax");
    var t = depTax(d.interest, mode);
    var net = d.interest - t.tax;
    var total = d.principal + net;
    var afterRate = d.principal > 0 ? net / d.principal * 12 / d.months * 100 : 0;

    var rows = "<table><thead><tr><th>과세 방식</th><th>세금</th><th>세후 이자</th><th>만기 수령액</th></tr></thead><tbody>";
    DEP_TAX.forEach(function (m) {
      var mt = depTax(d.interest, m.key);
      var mn = d.interest - mt.tax;
      var on = m.key === mode;
      rows += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + m.label + "</td><td>" + fmt(mt.tax) + "원</td><td>" + fmt(mn) + "원</td><td>" + fmt(d.principal + mn) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var note;
    if (mode === "general") {
      note = "일반과세는 이자에 소득세 14%와 지방소득세 1.4%를 뗍니다. 이자·배당이 연 2,000만원을 넘으면 금융소득종합과세 대상이 되어 다음 해 5월에 다른 소득과 합산해 신고합니다.";
    } else if (mode === "ts95") {
      note = "9.5%는 소득세 9%와 농어촌특별세 0.5%를 합한 세율입니다(지방소득세 없음). 2014년 12월 31일까지 가입한 세금우대종합저축과 2027년 이후 가입하는 상호금융 조합예탁금에 적용되고, 한도는 1인 3,000만원입니다.";
    } else if (mode === "ts59") {
      note = "2026년에 새로 가입하는 상호금융(농협·수협·신협·새마을금고·산림조합) 조합예탁금은 소득세 5%와 농특세 0.9%를 합쳐 5.9%로 분리과세됩니다. 1인 3,000만원 한도이고, 직전 3년 안에 금융소득종합과세 대상이었던 사람은 가입할 수 없습니다.";
    } else if (mode === "ts14") {
      note = "1.4%는 농어촌특별세만 내는 세율로, 2025년 12월 31일까지 가입한 상호금융 조합예탁금에만 남아 있습니다. 2026년 신규 가입분부터는 5.9%, 2027년 이후 가입분은 9.5%로 올라갑니다.";
    } else {
      note = "비과세종합저축은 1인 원금 5,000만원까지 이자에 세금을 매기지 않습니다. 65세 이상은 기초연금 수급자여야 하고, 등록 장애인·국가유공 상이자·기초생활수급자 등도 가입할 수 있습니다.";
    }
    note += d.savings
      ? " 적금은 매달 넣은 돈의 예치기간이 달라, 은행의 일수 계산에 따라 몇백 원 차이가 날 수 있습니다."
      : " 만기 전에 중도해지하면 약정금리가 아니라 훨씬 낮은 중도해지이율이 적용됩니다.";

    paint(r, {
      total: fmt(total),
      sub: (d.savings ? "적금 월 " + won(d.amount) + " × " + d.months + "개월" : "예금 " + won(d.amount) + " · " + d.months + "개월")
        + (d.compound ? " · 월복리" : " · 단리") + " · 세후",
      interest: won(d.interest),
      tax: won(t.tax) + (mode === "general" ? " (소득세 " + fmt(t.income) + " + 지방세 " + fmt(t.local) + ")" : mode === "exempt" ? " (비과세)" : " (분리과세)"),
      net: won(net),
      principal: won(d.principal),
      rate: mode === "general" ? "15.4%" : mode === "ts95" ? "9.5%" : mode === "ts59" ? "5.9%" : mode === "ts14" ? "1.4%" : "0% (비과세)",
      afterRate: (Math.round(afterRate * 100) / 100) + "% (연 환산)",
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 14. 월세 세액공제 ---------------- */
  function calcRentTax(f, r) {
    var rent = num(f, "rent");
    var months = Math.round(num(f, "months"));
    var gross = num(f, "gross");
    var totalIncome = num(f, "totalIncome");
    if (rent <= 0) return showError(r, "한 달 월세를 입력해 주세요.");
    if (months <= 0) return showError(r, "납부 개월 수를 입력해 주세요.");
    ok(r);

    var annual = rent * months;
    var incomeOk = gross > 0 && gross <= 80000000 && totalIncome <= 70000000;
    var high = gross <= 55000000 && totalIncome <= 45000000;
    var rate = incomeOk ? (high ? 0.17 : 0.15) : 0;
    var base = Math.min(annual, 10000000);
    var credit = Math.floor(base * rate);
    var withLocal = Math.floor(credit * 1.1);

    var missing = [];
    if (!checked(f, "noHouse")) missing.push("12월 31일 기준 무주택 세대주(또는 요건을 갖춘 세대원)여야 합니다.");
    if (!checked(f, "addr")) missing.push("임대차계약서 주소와 주민등록 주소가 같아야 합니다(전입신고 필요).");
    if (!checked(f, "house")) missing.push("국민주택규모(85㎡) 이하이거나 기준시가 4억원 이하 주택이어야 합니다.");
    var eligible = incomeOk && missing.length === 0;

    var sub, note;
    if (!incomeOk) {
      sub = "총급여 " + won(gross) + " · 공제 대상이 아닙니다";
      note = "총급여가 8,000만원을 넘거나 종합소득금액이 7,000만원을 넘으면 월세 세액공제를 받을 수 없습니다. 대신 주택임차료 현금영수증으로 신용카드 등 사용금액 소득공제(30%)를 받을 수 있고, 두 제도는 함께 쓸 수 없습니다.";
    } else if (!eligible) {
      sub = "요건을 채워야 공제받을 수 있습니다";
      note = "공제 요건에서 걸리는 항목: " + missing.join(" ") + " 요건을 모두 채우면 " + won(credit) + "을 공제받을 수 있습니다.";
    } else {
      sub = "적용 " + Math.round(rate * 100) + "% · 지방소득세 포함 " + won(withLocal) + " 절감";
      note = "세액공제는 낸 세금에서 직접 빼는 방식이라, 결정세액이 공제액보다 적으면 남는 금액은 환급되지 않습니다. 월세 세액공제를 받으면 표준세액공제 13만원은 받을 수 없고, 월세 현금영수증으로 신용카드 등 소득공제를 받은 경우에는 중복해서 받을 수 없습니다.";
      if (annual > 10000000) note += " 연간 월세 " + won(annual) + " 중 1,000만원까지만 공제 대상입니다.";
    }

    paint(r, {
      total: eligible ? fmt(credit) : "0",
      sub: sub,
      rate: incomeOk ? Math.round(rate * 100) + "%" : "해당 없음",
      base: incomeOk ? won(base) + (annual > 10000000 ? " (한도 적용)" : "") : "—",
      annual: won(annual) + " (" + won(rent) + " × " + months + "개월)",
      withLocal: eligible ? won(withLocal) : "—",
      room: incomeOk ? won(Math.max(0, 10000000 - annual)) : "—",
      status: eligible ? "공제 가능" : incomeOk ? "요건 확인 필요" : "소득 초과",
      statusCls: "status-pill " + (eligible ? "is-ok" : incomeOk ? "is-ready" : "is-no"),
      note: note
    });
  }

  /* ---------------- 15. 건강보험 피부양자 ---------------- */
  function pill(okFlag) {
    return { text: okFlag ? "충족" : "미충족", cls: "status-pill " + (okFlag ? "is-ok" : "is-no") };
  }

  function calcInsureDep(f, r) {
    var relation = val(f, "relation");
    var income = num(f, "income");
    var biz = num(f, "bizIncome");
    var prop = num(f, "property");
    var spouse = num(f, "spouseIncome");
    var bizReg = val(f, "bizReg") === "yes";
    var special = checked(f, "disabled");
    var rental = checked(f, "rental");
    var senior = checked(f, "senior");
    var married = checked(f, "married");
    var fails = [];

    /* 소득 */
    var incomeOk = income <= 20000000;
    if (!incomeOk) fails.push("연간 소득 합계 " + manwon(income) + "이 기준(2,000만원)을 넘습니다.");

    /* 사업소득 */
    var bizLimit = (special || !bizReg) ? 5000000 : 0;
    var bizOk, bizText;
    if (rental) {
      bizOk = false;
      bizText = "주택임대소득이 있으면 사업자등록 여부와 관계없이 탈락합니다.";
      fails.push("주택임대소득이 있습니다. 등록 여부와 관계없이 사업소득 요건을 채우지 못합니다.");
    } else {
      bizOk = biz <= bizLimit;
      bizText = "사업소득 " + manwon(biz) + " / 기준 " + (bizLimit ? manwon(bizLimit) + " 이하" : "0원");
      if (!bizOk) fails.push("사업자등록이 있으면 사업소득이 없어야 합니다. 지금은 " + manwon(biz) + "입니다.");
    }

    /* 재산 */
    var propOk, propText, propLimit;
    if (relation === "sibling") {
      propLimit = 180000000;
      propOk = prop <= propLimit;
      propText = "과표 " + manwon(prop) + " / 형제·자매 기준 1억 8,000만원 이하";
      if (!propOk) fails.push("형제·자매는 재산세 과세표준이 1억 8,000만원을 넘으면 자격이 없습니다.");
    } else if (prop <= 540000000) {
      propLimit = 540000000;
      propOk = true;
      propText = "과표 " + manwon(prop) + " / 기준 5억 4,000만원 이하";
    } else if (prop <= 900000000) {
      propLimit = 900000000;
      propOk = income <= 10000000;
      propText = "과표 " + manwon(prop) + " / 이 구간은 소득 1,000만원 이하일 때 유지";
      if (!propOk) fails.push("재산 과표가 5억 4,000만원을 넘는 구간에서는 연 소득이 1,000만원 이하여야 합니다.");
    } else {
      propLimit = 900000000;
      propOk = false;
      propText = "과표 " + manwon(prop) + " / 기준 9억원 초과";
      fails.push("재산 과표가 9억원을 넘으면 소득과 관계없이 탈락합니다.");
    }

    /* 부부 */
    var marriedOk = true, marriedText = "해당 없음(미혼)";
    if (married) {
      marriedOk = spouse <= 20000000;
      marriedText = "배우자 소득 " + manwon(spouse) + " / 기준 2,000만원";
      if (!marriedOk) fails.push("기혼자는 부부 모두 소득 요건을 채워야 합니다. 배우자 소득이 2,000만원을 넘습니다.");
    }

    /* 부양 */
    var supportOk = true, supportText;
    if (relation === "sibling") {
      supportOk = senior || special;
      supportText = supportOk ? "형제·자매 인정 요건 충족" : "형제·자매는 만 65세 이상·만 30세 미만·장애인·국가유공 상이자만 인정";
      if (!supportOk) fails.push("형제·자매는 나이 요건(만 65세 이상, 만 30세 미만)이나 장애·국가유공 요건이 있어야 합니다.");
    } else {
      supportText = "관계 요건 충족";
    }

    var eligible = fails.length === 0;
    var note = eligible
      ? "소득·재산·부양 요건을 모두 채웠습니다. 실제 자격은 공단이 국세청·지방자치단체 자료로 확인해 정하므로, 여유가 크지 않다면 공단 모의계산과 자격변동 조회로 한 번 더 확인하세요."
      : "탈락 사유: " + fails.join(" ");
    note += " 소득·재산 자료는 해마다 바뀝니다. 2026년 11월부터는 2025년 소득과 2026년 6월 1일 기준 재산으로 판정합니다.";

    paint(r, {
      verdict: eligible ? "자격 유지" : "자격 탈락",
      sub: eligible ? "세 요건을 모두 채웠습니다" : "걸리는 요건 " + fails.length + "가지",
      incomePill: pill(incomeOk),
      incomeText: manwon(income) + " / 기준 2,000만원 이하",
      bizPill: pill(bizOk),
      bizText: bizText,
      propertyPill: pill(propOk),
      propertyText: propText,
      marriedPill: pill(marriedOk),
      marriedText: marriedText,
      supportPill: pill(supportOk),
      supportText: supportText,
      room: eligible ? "소득 " + manwon(Math.max(0, 20000000 - income)) + " · 재산 " + manwon(Math.max(0, propLimit - prop)) : "—",
      note: note
    });
  }

  /* ---------------- 16. 4대보험료 ---------------- */
  function calcInsurance4(f, r) {
    var pay = num(f, "pay");
    if (pay <= 0) return showError(r, "월 보수액을 입력해 주세요.");
    ok(r);

    var size = val(f, "size");
    var stableRate = size === "priority" ? 0.0045 : size === "mid" ? 0.0065 : size === "large" ? 0.0085 : 0.0025;
    var stableName = size === "priority" ? "0.45%" : size === "mid" ? "0.65%" : size === "large" ? "0.85%" : "0.25%";
    var sanRate = num(f, "industry");

    /* 국민연금: 기준소득월액(千원 미만 절사, 41만~659만)의 4.75% */
    var rawBase = Math.floor(pay / 1000) * 1000;
    var pensionBase = Math.min(Math.max(rawBase, 410000), 6590000);
    var pension = floor10(pensionBase * 0.0475);

    /* 건강보험: 보수월액 × 7.19%를 노사가 절반씩. 보험료액에 상·하한(20,160~9,183,480원) */
    var healthRaw = Math.floor(pay * 0.0719);
    var healthTotal = Math.min(Math.max(healthRaw, 20160), 9183480);
    var health = Math.floor(healthTotal / 2);
    /* 장기요양: 각자의 건강보험료 × 13.14% (급여 대비 0.9448%) */
    var care = Math.floor(health * 0.1314);

    var employ = floor10(pay * 0.009);
    var stable = floor10(pay * stableRate);
    var industrial = floor10(pay * sanRate);

    var worker = pension + health + care + employ;
    var employer = pension + health + care + employ + stable + industrial;
    var both = worker + employer;
    var rate = worker / pay * 100;

    var rows = "<table><thead><tr><th>항목</th><th>근로자</th><th>사업주</th><th>합계</th></tr></thead><tbody>";
    function row(name, w, e) {
      rows += "<tr><td>" + name + "</td><td>" + (w ? fmt(w) : "—") + "</td><td>" + (e ? fmt(e) : "—") + "</td><td>" + fmt(w + e) + "</td></tr>";
    }
    row("국민연금 4.75%", pension, pension);
    row("건강보험 3.595%", health, health);
    row("장기요양 13.14%", care, care);
    row("고용보험 실업급여 0.9%", employ, employ);
    row("고용안정·직능 " + stableName, 0, stable);
    row("산재보험 " + (Math.round(sanRate * 10000) / 100) + "%", 0, industrial);
    rows += "</tbody><tfoot><tr><td>합계</td><td>" + fmt(worker) + "</td><td>" + fmt(employer) + "</td><td>" + fmt(both) + "</td></tr></tfoot></table>";

    var capNote = [];
    if (pensionBase !== rawBase) capNote.push("국민연금 기준소득월액 " + (pensionBase < rawBase ? "하한" : "상한") + " 적용");
    if (healthTotal !== healthRaw) capNote.push("건강보험료 " + (healthTotal < healthRaw ? "하한" : "상한") + " 적용");

    var note = "근로자 부담은 급여명세서에서 빠지는 금액입니다. 사업주 부담에는 근로자와 같은 국민연금·건강보험·장기요양·실업급여에 고용안정·직능 " + stableName + "과 산재보험 " + (Math.round(sanRate * 10000) / 100) + "%를 더했습니다.";
    if (capNote.length) note += " " + capNote.join(", ") + ".";
    note += " 국민연금은 기준소득월액 41만~659만원, 건강보험료는 노사 합산 20,160~9,183,480원 범위에서 계산합니다. 기준소득월액은 7월에 1년치가 정해지고, 고용안정 요율은 상시 근로자 수와 우선지원대상기업 해당 여부로 갈립니다.";

    paint(r, {
      total: fmt(worker),
      sub: "월 보수 " + won(pay) + " · 노사 합계 " + won(both),
      employer: won(employer),
      both: won(both),
      rate: (Math.round(rate * 100) / 100) + "%",
      pensionBase: won(pensionBase) + (pensionBase !== rawBase ? " (상·하한 적용)" : ""),
      annual: won(worker * 12),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 17. 신용카드·체크카드 소득공제 ---------------- */
  function calcCardTax(f, r) {
    var gross = num(f, "gross");
    if (gross <= 0) return showError(r, "총급여를 입력해 주세요.");
    ok(r);

    var credit = Math.max(0, num(f, "credit"));
    var debit = Math.max(0, num(f, "debit"));
    var market = Math.max(0, num(f, "market"));
    var transit = Math.max(0, num(f, "transit"));
    var cultureInput = Math.max(0, num(f, "culture"));
    var kids = Math.min(2, Math.max(0, Math.round(num(f, "children"))));

    /* 문화체육사용분은 총급여 7천만원 이하만 인정합니다(조특법 제126조의2 제2항). */
    var under70 = gross <= 70000000;
    var culture = under70 ? cultureInput : 0;

    var threshold = Math.floor(gross * 0.25);
    var total = credit + debit + market + transit + culture;

    /* 공제율을 적용한 금액에서 최저사용금액을 신용카드 → 직불·현금 → 전통시장·대중교통 순으로 차감합니다. */
    var applied = credit * 0.15 + debit * 0.30 + culture * 0.30 + market * 0.40 + transit * 0.40;
    var cut = 0.15 * Math.min(threshold, credit);
    var left = Math.max(0, threshold - credit);
    cut += 0.30 * Math.min(left, debit + culture);
    left = Math.max(0, left - debit - culture);
    cut += 0.40 * Math.min(left, market + transit);
    var raw = Math.max(0, applied - cut);

    /* 기본한도: 2026년 사용분부터 자녀등 1명 350·275만원, 2명 이상 400·300만원 */
    var capBase = under70
      ? (kids === 0 ? 3000000 : kids === 1 ? 3500000 : 4000000)
      : (kids === 0 ? 2500000 : kids === 1 ? 2750000 : 3000000);
    var capExtra = under70 ? 3000000 : 2000000;
    var extraAvail = market * 0.40 + transit * 0.40 + culture * 0.30;
    var extra = Math.min(Math.max(raw - capBase, 0), Math.min(capExtra, extraAvail));
    var deduction = Math.floor(Math.min(raw, capBase) + extra);

    var over = Math.max(0, total - threshold);
    var sub, note;
    if (total <= threshold) {
      sub = "최저사용금액 " + won(threshold) + "에 " + won(threshold - total) + " 모자랍니다";
      note = "신용카드 등 사용액이 총급여의 25%를 넘어야 소득공제가 시작됩니다. 지금은 " + won(total) + "이라 공제액이 0원입니다. 남은 기간에 체크카드나 현금영수증으로 " + won(threshold - total) + "을 더 쓰면 그때부터 공제가 생깁니다.";
    } else {
      sub = "총 사용액 " + won(total) + " · 최저사용금액 " + won(threshold) + " 차감 후";
      note = "총급여의 25%(" + won(threshold) + ")를 넘는 사용액부터 공제합니다. 최저사용금액은 공제율이 낮은 신용카드 사용분에서 먼저 채운 것으로 계산합니다. 소득공제는 세금을 바로 깎는 세액공제와 달라서, 실제로 줄어드는 세금은 과세표준 구간에 따라 다릅니다. 이 공제를 받으면 표준세액공제(13만원)와는 함께 받을 수 없습니다.";
      if (raw > capBase) {
        note += " 한도 " + won(capBase) + "을 넘는 " + won(Math.min(raw - capBase, extraAvail)) + "은 전통시장·대중교통" + (under70 ? "·문화체육" : "") + " 추가한도에서 " + won(extra) + "만큼 더 공제했습니다.";
      }
      if (cultureInput > 0 && !under70) {
        note += " 총급여가 7,000만원을 넘어 문화체육사용분 " + won(cultureInput) + "은 공제에서 빠졌습니다.";
      }
    }

    paint(r, {
      total: fmt(deduction),
      sub: sub,
      usage: won(total),
      threshold: won(threshold),
      over: won(over),
      applied: won(raw) + (raw > capBase ? " (한도 초과)" : ""),
      baseCap: won(capBase) + (kids ? " (자녀등 " + kids + "명)" : ""),
      extra: extra > 0 ? won(extra) + " (추가한도 " + won(capExtra) + ")" : "없음 (추가한도 " + won(capExtra) + ")",
      saving: "6% " + fmt(deduction * 0.06) + " · 15% " + fmt(deduction * 0.15) + " · 24% " + fmt(deduction * 0.24) + "원",
      note: note
    });
  }

  /* ---------------- 18. 연금저축·IRP 세액공제 ---------------- */
  function calcIrpTax(f, r) {
    var gross = num(f, "gross");
    var totalIncome = num(f, "totalIncome");
    if (gross <= 0 && totalIncome <= 0) return showError(r, "총급여를 입력해 주세요.");
    ok(r);

    var pension = Math.max(0, num(f, "pension"));
    var irp = Math.max(0, num(f, "irp"));
    var isa = Math.max(0, num(f, "isa"));

    var pensionOk = Math.min(pension, 6000000);
    var isaExtra = Math.min(Math.floor(isa * 0.1), 3000000);
    var cap = 9000000 + isaExtra;
    var irpOk = Math.min(irp, Math.max(0, cap - pensionOk));
    var eligible = pensionOk + irpOk;

    var low = totalIncome > 0 ? totalIncome <= 45000000 : gross <= 55000000;
    var rate = low ? 0.15 : 0.12;
    var tax = Math.floor(eligible * rate);
    var local = Math.floor(tax * 0.1);
    var sum = tax + local;
    var room = Math.max(0, cap - eligible);
    var lost = Math.max(0, pension - 6000000) + Math.max(0, pensionOk + irp - cap);
    var maxCredit = Math.floor(cap * rate * 1.1);

    var rows = "<table><thead><tr><th>계좌</th><th>납입액</th><th>공제 대상</th></tr></thead><tbody>";
    rows += "<tr><td>연금저축</td><td>" + fmt(pension) + "</td><td>" + fmt(pensionOk) + "</td></tr>";
    rows += "<tr><td>IRP·퇴직연금</td><td>" + fmt(irp) + "</td><td>" + fmt(irpOk) + "</td></tr>";
    if (isa > 0) rows += "<tr><td>ISA 전환 추가한도</td><td>" + fmt(isa) + "</td><td>" + fmt(isaExtra) + "</td></tr>";
    rows += "</tbody><tfoot><tr><td>합계</td><td>" + fmt(pension + irp) + "</td><td>" + fmt(eligible) + "</td></tr></tfoot></table>";

    var note = "공제율은 소득세 15%·12%에 지방소득세 10%를 더한 " + (low ? "16.5%" : "13.2%") + "입니다. 세액공제는 다른 공제를 적용하고 남은 결정세액 안에서만 받을 수 있어, 낼 세금이 적으면 이 금액이 모두 돌아오지 않습니다. 2026년 귀속분은 2026년 12월 31일까지 입금한 금액이 대상이고, 900만원을 넘겨 넣은 돈은 그해 공제에서 빠집니다(납입연도 전환 신청으로 다음 해에 쓸 수는 있습니다).";
    if (low && totalIncome > 0) note += " 종합소득금액이 4,500만원을 넘으면 공제율이 12%로 내려갑니다.";
    if (lost > 0) note += " 한도 밖으로 밀린 납입액은 " + won(lost) + "입니다.";

    paint(r, {
      total: fmt(sum),
      sub: (low ? "16.5%" : "13.2%") + " (지방소득세 포함) · 공제 대상 " + won(eligible),
      eligible: won(eligible),
      rate: (low ? "16.5" : "13.2") + "% (소득세 " + (low ? "15" : "12") + "% + 지방 10%)",
      tax: won(tax),
      local: won(local),
      room: won(room) + (isaExtra ? " (ISA 전환 " + won(isaExtra) + " 포함)" : ""),
      max: won(maxCredit),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 19. 고향사랑기부제 ---------------- */
  function calcHometown(f, r) {
    var input = num(f, "amount");
    if (input <= 0) return showError(r, "기부한 금액을 입력해 주세요.");
    ok(r);

    var limit = 20000000;
    var amount = Math.min(input, limit);
    var disaster = checked(f, "disaster");
    var t1 = Math.min(amount, 100000);
    var t2 = Math.min(Math.max(amount - 100000, 0), 100000);
    var t3 = Math.max(amount - 200000, 0);
    var r3 = disaster ? 0.33 : 0.165;
    var credit = Math.floor(t1 + t2 * 0.44 + t3 * r3);
    var gift = Math.floor(amount * 0.3);
    var benefit = credit + gift;
    var net = amount - benefit;
    var incomeTax = Math.round(credit / 1.1);
    var localTax = credit - incomeTax;

    var rows = "<table><thead><tr><th>구간</th><th>기부금</th><th>공제율</th><th>공제액</th></tr></thead><tbody>";
    rows += "<tr><td>10만원 이하</td><td>" + fmt(t1) + "</td><td>100%</td><td>" + fmt(t1) + "</td></tr>";
    if (t2 > 0) rows += "<tr><td>10만~20만원</td><td>" + fmt(t2) + "</td><td>44%</td><td>" + fmt(Math.floor(t2 * 0.44)) + "</td></tr>";
    if (t3 > 0) rows += "<tr><td>20만원 초과</td><td>" + fmt(t3) + "</td><td>" + (disaster ? "33%" : "16.5%") + "</td><td>" + fmt(Math.floor(t3 * r3)) + "</td></tr>";
    rows += "</tbody><tfoot><tr><td>합계</td><td>" + fmt(amount) + "</td><td>—</td><td>" + fmt(credit) + "</td></tr></tfoot></table>";

    var note = "세액공제는 산출세액에서 바로 빼는 방식이라 낼 세금이 모자라면 그만큼만 돌아옵니다. 공제받지 못한 금액은 다음 해로 넘어가지 않습니다. 답례품은 지자체가 기부금의 30% 이내에서 정하므로, 실제 고를 수 있는 금액은 지역마다 다를 수 있습니다.";
    if (input > limit) note += " 1인당 연간 한도가 2,000만원이라 " + won(input - limit) + "은 계산에서 뺐습니다.";

    paint(r, {
      total: fmt(benefit),
      sub: "세액공제 " + won(credit) + " + 답례품 최대 " + won(gift),
      amount: won(amount),
      credit: won(credit) + " (소득세 " + fmt(incomeTax) + " + 지방세 " + fmt(localTax) + ")",
      gift: won(gift) + " (기부금의 30%)",
      net: won(net) + (net <= 0 ? " · 기부금보다 혜택이 큽니다" : ""),
      applyRate: (Math.round(credit / amount * 1000) / 10) + "%",
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 20. 의료비·교육비 세액공제 ---------------- */
  function calcMedicalTax(f, r) {
    var gross = num(f, "gross");
    if (gross <= 0) return showError(r, "총급여를 입력해 주세요.");
    ok(r);

    var genPeople = Math.max(1, Math.round(num(f, "genPeople")) || 1);
    var glassPeople = Math.max(1, Math.round(num(f, "glassPeople")) || 1);
    var schoolPeople = Math.max(1, Math.round(num(f, "schoolPeople")) || 1);
    var univPeople = Math.max(1, Math.round(num(f, "univPeople")) || 1);

    /* 한도 적용 */
    var gen = Math.min(Math.max(0, num(f, "genMed")), 7000000 * genPeople);
    var glass = Math.min(Math.max(0, num(f, "glasses")), 500000 * glassPeople);
    var post = Math.min(Math.max(0, num(f, "postpartum")), 2000000);
    var self = Math.max(0, num(f, "selfMed"));
    var premature = Math.max(0, num(f, "premature"));
    var infertility = Math.max(0, num(f, "infertility"));

    /* 총급여 3% 문턱은 공제율이 낮은 15% 구분에서 먼저 뺍니다. */
    var floorAmt = Math.floor(gross * 0.03);
    var group15 = gen + glass + post;
    var cut = Math.min(floorAmt, group15);
    var left = floorAmt - cut;
    var selfCut = Math.min(left, self);
    left -= selfCut;
    var premCut = Math.min(left, premature);
    left -= premCut;
    var infCut = Math.min(left, infertility);

    var medBase = (group15 - cut) + (self - selfCut) + (premature - premCut) + (infertility - infCut);
    var medCredit = Math.floor((group15 - cut) * 0.15 + (self - selfCut) * 0.15 + (premature - premCut) * 0.20 + (infertility - infCut) * 0.30);

    /* 교육비 */
    var eduSelf = Math.max(0, num(f, "eduSelf"));
    var eduSchool = Math.min(Math.max(0, num(f, "eduSchool")), 3000000 * schoolPeople);
    var eduUniv = Math.min(Math.max(0, num(f, "eduUniv")), 9000000 * univPeople);
    var eduSpecial = Math.max(0, num(f, "eduSpecial"));
    var eduBase = eduSelf + eduSchool + eduUniv + eduSpecial;
    var eduCredit = Math.floor(eduBase * 0.15);

    var tax = medCredit + eduCredit;
    var local = Math.floor(tax * 0.1);
    var sum = tax + local;

    var note = "의료비는 1년 지출액에서 총급여의 3%(" + won(floorAmt) + ")를 뺀 금액에 공제율을 곱합니다. 한도가 있는 일반 부양가족 의료비에서 문턱을 먼저 빼고, 모자라면 본인·6세 이하·65세 이상·장애인 의료비에서 뺐습니다. 실손보험금으로 돌려받은 금액은 빼고 넣어야 합니다.";
    if (medBase === 0) note += " 지금 입력값으로는 의료비가 3% 문턱을 넘지 못해 의료비 공제가 0원입니다.";
    if (eduSchool > 0 || eduUniv > 0) note += " 2026년 귀속분부터 자녀의 소득이 있어도(대학생 자녀 소득요건 폐지) 교육비 공제를 받을 수 있고, 9세 미만·초등 2학년 이하 자녀의 예체능 학원비와 체육시설 이용료도 300만원 한도에 들어갑니다.";

    paint(r, {
      total: fmt(tax),
      sub: "지방소득세 포함 " + won(sum) + " · 의료비 " + won(medCredit) + " + 교육비 " + won(eduCredit),
      floor: won(floorAmt),
      medBase: won(medBase),
      medCredit: won(medCredit),
      eduBase: won(eduBase),
      eduCredit: won(eduCredit),
      local: won(local),
      sum: won(sum),
      note: note
    });
  }

  /* ---------------- 21. 자동차 취득세(취등록세) ---------------- */
  var AQ_RATE = { passenger: 0.07, passenger7: 0.07, compact: 0.04, van: 0.05, truck: 0.05 };
  var AQ_NAME = { passenger: "승용(6인승 이하)", passenger7: "승용(7~10인승)", compact: "경차", van: "승합(11~15인승)", truck: "화물(1톤 이하)" };

  function calcCarAcqTax(f, r) {
    var buy = val(f, "buy");
    showWhen(f, [buy]);
    var used = buy === "used";
    var kind = val(f, "kind"), fuel = val(f, "fuel"), use = val(f, "use");
    var price = num(f, "price"), stdPrice = num(f, "stdPrice");
    var children = Math.round(num(f, "children"));
    if (price <= 0) return showError(r, "차량 가격을 입력해 주세요.");
    var base = Math.round(used ? Math.max(price, stdPrice) : (checked(f, "vat") ? price / 1.1 : price));
    if (base <= 0) return showError(r, "차량 가격을 확인해 주세요.");
    ok(r);

    var business = use === "business";
    var rate = business ? 0.04 : AQ_RATE[kind];
    var tax0 = floor10(base * rate);
    var six = kind === "passenger" || kind === "compact";
    var cands = [];
    if (kind === "compact" && !business) cands.push({ name: "경차 75만원 감면", amt: Math.min(tax0, 750000) });
    if (fuel === "ev") cands.push({ name: "전기차 140만원 감면", amt: Math.min(tax0, 1400000) });
    if (fuel === "hydrogen") {
      cands.push(kind === "truck"
        ? { name: "수소 화물차 50% 경감", amt: floor10(tax0 * 0.5) }
        : { name: "수소차 140만원 감면", amt: Math.min(tax0, 1400000) });
    }
    if (children >= 2) {
      var amt;
      if (children === 3) amt = six ? Math.min(tax0, 1400000) : (tax0 <= 2000000 ? tax0 : floor10(tax0 * 0.85));
      else amt = six ? (tax0 <= 1400000 ? floor10(tax0 * 0.5) : 700000) : floor10(tax0 * 0.5);
      cands.push({ name: children === 3 ? "다자녀 3자녀 이상 면제" : "다자녀 2자녀 50% 경감", amt: amt });
    }
    var best = null;
    cands.forEach(function (c) { if (c.amt > 0 && (!best || c.amt > best.amt)) best = c; });
    var relief = best ? Math.min(best.amt, tax0) : 0;
    var tax = tax0 - relief;

    var bondRate = num(f, "bondRate"), discRate = num(f, "discRate");
    var bondAmt = kind === "compact" ? 0 : floor10(base * bondRate / 100);
    var bondCost = floor10(bondAmt * discRate / 100);

    var rows = '<table><thead><tr><th>감면</th><th>감면액</th><th>납부 취득세</th></tr></thead><tbody>';
    var list = [{ name: "감면 없음", amt: 0 }].concat(cands);
    list.forEach(function (c) {
      var a = Math.min(c.amt, tax0);
      var on = best ? c.name === best.name : c.amt === 0;
      rows += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + c.name + "</td><td>" + fmt(a) + "원</td><td>" + fmt(tax0 - a) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var note = "";
    if (used && stdPrice > price) note += "시가표준액(" + won(stdPrice) + ")이 매매가보다 높아 시가표준액으로 과세했습니다. ";
    if (fuel === "hybrid") note += "하이브리드 40만원 감면은 2024년 12월 31일 취득분으로 종료되어 감면이 없습니다. ";
    if (fuel === "ev") note += "전기차 감면은 2026년 12월 31일 취득분까지입니다. ";
    if (best) note += "감면은 ‘" + best.name + "’을 적용했습니다. 감면이 겹치면 감면액이 큰 것 하나만 적용합니다. ";
    if (kind === "compact") note += "경차는 공채 매입 대상이 아니어서 공채 부담을 0원으로 계산했습니다. ";
    note += "취득세는 취득일부터 60일 안에 신고·납부해야 하고, 번호판·인지대 같은 실비는 포함하지 않았습니다.";

    paint(r, {
      total: fmt(tax + bondCost),
      sub: AQ_NAME[kind] + " · " + (used ? "중고차" : "신차") + " · " + (business ? "영업용" : "자가용") + (used ? " · 시가표준액 비교" : (checked(f, "vat") ? " · 부가세 제외 과세표준" : " · 부가세 별도 입력")),
      base: won(base),
      rate: (Math.round(rate * 1000) / 10) + "%" + (business ? " (영업용)" : ""),
      grossTax: won(tax0),
      relief: relief > 0 ? "-" + won(relief) + " (" + best.name + ")" : "없음",
      tax: won(tax),
      bond: bondAmt > 0 ? won(bondAmt) : "해당 없음",
      bondCost: bondCost > 0 ? won(bondCost) : "—",
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 22. 자동차세·연납 ---------------- */
  function calcCarTax(f, r) {
    var kind = val(f, "kind");
    showWhen(f, [kind]);
    var business = val(f, "use") === "business";
    var cc = num(f, "cc"), age = num(f, "age");
    if (kind === "cc" && cc <= 0) return showError(r, "배기량을 입력해 주세요.");
    if (age < 0) age = 0;
    ok(r);

    var base, rateText;
    if (kind === "ev") {
      base = business ? 20000 : 100000;
      rateText = "1대당 " + fmt(base) + "원 정액";
    } else {
      var perCc = business ? (cc <= 1600 ? 18 : (cc <= 2500 ? 19 : 24)) : (cc <= 1000 ? 80 : (cc <= 1600 ? 140 : 200));
      base = Math.round(cc) * perCc;
      rateText = "cc당 " + fmt(perCc) + "원";
    }
    var years = Math.min(12, Math.floor(age));
    var reliefRate = (!business && kind === "cc" && years >= 3) ? Math.min(0.5, (years - 2) * 0.05) : 0;
    var relief = floor10(base * reliefRate);
    var main = base - relief;
    var edu = business ? 0 : floor10(main * 0.3);
    var annual = main + edu;
    var first, second;
    if (annual <= 100000) { first = annual; second = 0; }
    else { first = Math.floor(annual / 2); second = annual - first; }

    var today = new Date(), year = today.getFullYear();
    var leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    var daysInYear = leap ? 366 : 365;
    /* 연납 공제는 자동차세 본세에 산식으로 적용하고, 지방교육세는 줄어든 본세의 30%로 다시 계산합니다. */
    var halfMain = Math.floor(main / 2);
    var janDays = Math.round((new Date(year + 1, 0, 1).getTime() - new Date(year, 1, 1).getTime()) / 86400000);
    var marDays = Math.round((new Date(year + 1, 0, 1).getTime() - new Date(year, 3, 1).getTime()) / 86400000);
    var dedMap = {
      jan: floor10(main * janDays / daysInYear * 0.05),
      mar: floor10(main * marDays / daysInYear * 0.05),
      jun: floor10(halfMain * 0.05),
      sep: floor10(halfMain * 92 / 184 * 0.05)
    };
    var paidMap = {};
    Object.keys(dedMap).forEach(function (k) {
      var nm = main - dedMap[k];
      paidMap[k] = nm + (business ? 0 : floor10(nm * 0.3));
    });
    var prepay = val(f, "prepay");
    var deduct = prepay === "none" ? 0 : dedMap[prepay];
    var saved = prepay === "none" ? 0 : annual - paidMap[prepay];

    var labels = { jan: "1월 연납", mar: "3월 연납", jun: "6월 연납", sep: "9월 연납" };
    var rows = '<table><thead><tr><th>연납 시기</th><th>공제액</th><th>1년 합계</th></tr></thead><tbody>';
    rows += "<tr" + (prepay === "none" ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>연납 안 함</td><td>—</td><td>" + fmt(annual) + "원</td></tr>";
    ["jan", "mar", "jun", "sep"].forEach(function (k) {
      rows += "<tr" + (prepay === k ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + labels[k] + "</td><td>" + fmt(dedMap[k]) + "원</td><td>" + fmt(paidMap[k]) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var note = "";
    if (annual <= 100000) note += "연세액이 10만원 이하라 6월에 전액이 부과됩니다. 12월 고지서가 없는 것이 정상입니다. ";
    if (!business && kind === "cc" && years < 3) note += "차령이 3년 미만이라 경감이 없습니다. ";
    if (kind === "ev") note += "전기·수소 승용차는 배기량이 없어 1대당 정액으로 매기고, 차령 경감은 적용되지 않습니다. ";
    if (business) note += "영업용에는 차령 경감과 지방교육세 30%가 적용되지 않습니다. ";
    if (prepay !== "none" && annual > 0) note += "선택한 " + labels[prepay] + "으로 연세액의 " + (Math.round(saved / annual * 10000) / 100) + "%를 아납니다. ";
    else note += "1월에 연납하면 " + fmt(annual - paidMap.jan) + "원을 아낄 수 있습니다. ";
    note += "연납 공제율은 5%이고, 납부기한 다음 날부터 연말까지 남은 일수에 비례합니다. 6월·9월 연납은 제2기분만 미리 내는 것이라 신청할 때 내는 돈은 연세액보다 적고 1기분은 따로 냅니다. 연납은 자동이체가 되지 않아 직접 신청해야 합니다.";

    paint(r, {
      total: fmt(annual),
      sub: (kind === "ev" ? "전기·수소 승용" : fmt(cc) + "cc") + " · " + years + "년차 · " + (business ? "영업용" : "비영업용"),
      main: won(main),
      edu: edu > 0 ? won(edu) : "없음",
      rate: rateText,
      relief: relief > 0 ? "-" + won(relief) + " (" + Math.round(reliefRate * 100) + "%)" : "없음",
      first: first === 0 ? "—" : won(first),
      second: second === 0 ? "6월에 전액 부과" : won(second),
      deduct: saved > 0 ? "-" + won(saved) : "—",
      prepay: prepay === "none" ? won(annual) : won(paidMap[prepay]),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 23. 전월세 전환율 ---------------- */
  function calcJeonseRent(f, r) {
    var dir = val(f, "dir"), mode = val(f, "mode");
    showWhen(f, [dir, mode]);
    showWhen(r, [dir]);
    var baseRate = num(f, "baseRate");
    var legal = Math.min(10, baseRate + 2);
    var rate = mode === "manual" ? num(f, "manualRate") : legal;
    var jeonse = num(f, "jeonse"), deposit = num(f, "deposit"), monthly = num(f, "monthly"), offered = num(f, "offered");
    if (mode === "legal" && baseRate <= 0) return showError(r, "한국은행 기준금리를 입력해 주세요.");
    if (rate <= 0) return showError(r, "전환율을 확인해 주세요.");
    var toM = dir === "toMonthly";
    if (toM) {
      if (jeonse <= 0) return showError(r, "지금 전세보증금을 입력해 주세요.");
      if (jeonse <= deposit) return showError(r, "바꿀 보증금은 전세보증금보다 작아야 합니다.");
    } else if (monthly <= 0) {
      return showError(r, "월세를 입력해 주세요.");
    }
    ok(r);

    var diff = 0, calcMonthly = 0, capMonthly = 0, annual = 0, annualRent = 0, jeonseEq = 0, increase = 0, total, eyebrow, sub;
    if (toM) {
      diff = jeonse - deposit;
      calcMonthly = Math.floor(diff * rate / 1200 + 1e-6);
      capMonthly = Math.floor(diff * legal / 1200 + 1e-6);
      annual = calcMonthly * 12;
      total = calcMonthly;
      eyebrow = "적정 월세";
      sub = "보증금 " + manwon(deposit) + " + 월세 · 전환금액 " + manwon(diff);
    } else {
      annualRent = monthly * 12;
      jeonseEq = deposit + Math.round(annualRent / (rate / 100));
      increase = jeonseEq - deposit;
      capMonthly = Math.floor(increase * legal / 1200 + 1e-6);
      total = jeonseEq;
      eyebrow = "전세 환산액";
      sub = "보증금 " + manwon(deposit) + " + 월세 " + won(monthly) + " · 연 " + manwon(annualRent);
    }
    var check = "제시 월세 미입력";
    if (offered > 0 && diff > 0) {
      var offRate = Math.round(offered * 12 / diff * 100 * 100) / 100;
      var over = offered - capMonthly;
      check = over > 0 ? "상한 초과 " + won(over) + " (" + offRate + "%)" : "상한 이내 (" + offRate + "%)";
    }

    var sameRate = Math.abs(rate - legal) < 1e-9;
    var rows = sameRate
      ? '<table><thead><tr><th>바꾸는 금액</th><th>월세 (법정 상한)</th></tr></thead><tbody>'
      : '<table><thead><tr><th>바꾸는 금액</th><th>이 전환율</th><th>법정 상한</th></tr></thead><tbody>';
    [50000000, 100000000, 200000000, 300000000, 500000000].forEach(function (amt) {
      var m = fmt(Math.floor(amt * rate / 1200 + 1e-6)) + "원";
      rows += sameRate
        ? "<tr><td>" + manwon(amt) + "</td><td>" + m + "</td></tr>"
        : "<tr><td>" + manwon(amt) + "</td><td>" + m + "</td><td>" + fmt(Math.floor(amt * legal / 1200 + 1e-6)) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var note = "";
    if (mode === "legal") note += "법정 상한은 ‘연 10%’와 ‘한국은행 기준금리 + 연 2%’ 중 낮은 비율입니다(주택임대차보호법 제7조의2·시행령 제9조). ";
    if (toM && offered > 0 && offered - capMonthly > 0) note += "제시 월세가 법정 상한을 넘습니다. 넘는 부분은 임차인에게 불리한 약정이라 효력이 없고, 이미 낸 초과분은 반환을 청구할 수 있습니다(같은 법 제10조의2). ";
    if (!toM) note += "월세를 전세로 되돌리는 방향에는 법정 상한이 직접 적용되지 않습니다. 같은 전환율을 가정한 참고값입니다. ";
    note += "기준금리는 계약을 체결한 날의 금리를 적용하고, 갱신계약이면 갱신계약 체결일이 기준입니다.";

    paint(r, {
      total: fmt(total),
      eyebrow: eyebrow,
      sub: sub,
      rate: (Math.round(rate * 100) / 100) + "%" + (mode === "legal" ? " (기준금리 + 2%p)" : " (직접 입력)"),
      legalRate: (Math.round(legal * 100) / 100) + "%",
      diff: won(diff),
      capMonthly: won(capMonthly),
      annual: won(annual),
      check: check,
      annualRent: won(annualRent),
      increase: won(increase),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 24. 부동산 중개수수료 ---------------- */
  var BK_SALE = [[50000000, 0.006, 250000], [200000000, 0.005, 800000], [900000000, 0.004, 0], [1200000000, 0.005, 0], [1500000000, 0.006, 0], [Infinity, 0.007, 0]];
  var BK_RENT = [[50000000, 0.005, 200000], [100000000, 0.004, 300000], [600000000, 0.003, 0], [1200000000, 0.004, 0], [1500000000, 0.005, 0], [Infinity, 0.006, 0]];
  var BK_SALE_LABEL = ["5,000만원 미만", "5,000만~2억원 미만", "2억~9억원 미만", "9억~12억원 미만", "12억~15억원 미만", "15억원 이상"];
  var BK_RENT_LABEL = ["5,000만원 미만", "5,000만~1억원 미만", "1억~6억원 미만", "6억~12억원 미만", "12억~15억원 미만", "15억원 이상"];

  function bkBand(amount, table) {
    for (var i = 0; i < table.length; i++) { if (amount < table[i][0]) return i; }
    return table.length - 1;
  }

  function calcBrokerage(f, r) {
    var deal = val(f, "deal"), target = val(f, "target");
    showWhen(f, [deal]);
    var amount = num(f, "amount"), deposit = num(f, "deposit"), monthly = num(f, "monthly");
    var dealAmount = 0, basis = "";
    if (deal === "monthly") {
      if (monthly <= 0) return showError(r, "월세를 입력해 주세요.");
      dealAmount = deposit + monthly * 100;
      basis = "보증금 + 월세×100";
      if (dealAmount < 50000000) { dealAmount = deposit + monthly * 70; basis = "보증금 + 월세×70"; }
    } else {
      if (amount <= 0) return showError(r, "거래 금액을 입력해 주세요.");
      dealAmount = amount;
      basis = deal === "sale" ? "매매가 기준" : "전세보증금 기준";
    }
    ok(r);

    var rate, limit = 0, labels = null, tb = null, band = -1;
    if (target === "house") {
      tb = deal === "sale" ? BK_SALE : BK_RENT;
      labels = deal === "sale" ? BK_SALE_LABEL : BK_RENT_LABEL;
      band = bkBand(dealAmount, tb);
      rate = tb[band][1];
      limit = tb[band][2];
    } else if (target === "office") {
      rate = deal === "sale" ? 0.005 : 0.004;
    } else {
      rate = 0.009;
    }
    var cap = Math.floor((limit > 0 ? Math.min(dealAmount * rate, limit) : dealAmount * rate) + 1e-6);
    var agreed = num(f, "agreed");
    var fee = agreed > 0 ? Math.floor(Math.min(dealAmount * agreed / 100, cap) + 1e-6) : cap;
    var vatRate = num(f, "vat") / 100;
    var vat = Math.floor(fee * vatRate);
    var total = fee + vat;

    var rows = "";
    if (labels) {
      rows = '<table><thead><tr><th>거래금액</th><th>요율</th><th>한도</th></tr></thead><tbody>';
      for (var i = 0; i < labels.length; i++) {
        rows += "<tr" + (i === band ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + labels[i] + "</td><td>" + (Math.round(tb[i][1] * 1000) / 10) + "%</td><td>" + (tb[i][2] > 0 ? fmt(tb[i][2]) + "원" : "—") + "</td></tr>";
      }
      rows += "</tbody></table>";
    }

    var note = "";
    if (target === "house") {
      note += "주택 중개보수는 공인중개사법 시행규칙 별표 1의 상한요율과 시·도 조례를 따릅니다. 요율은 협의의 출발점이고 최대치입니다. ";
      if (limit > 0) note += "이 구간은 한도액 " + won(limit) + "이 있어 " + won(cap) + "이 상한입니다. ";
    } else if (target === "office") {
      note += "전용 85㎡ 이하 주거용 오피스텔은 매매 0.5%, 임대차 0.4%가 상한입니다. 요건을 갖추지 못하면 상가 요율(0.9% 이내 협의)이 적용됩니다. ";
    } else {
      note += "상가·토지는 거래금액의 0.9% 이내에서 중개사와 협의해 정합니다. 사무소에 게시된 요율표를 확인하세요. ";
    }
    if (agreed > 0 && dealAmount * agreed / 100 > cap) note += "입력한 " + agreed + "%가 상한을 넘어 상한 금액으로 계산했습니다. ";
    note += vatRate > 0
      ? "부가세는 중개사무소 과세유형에 따른 금액입니다. "
      : "부가세를 받을 근거가 없는 사무소(직전 연도 공급대가 4,800만원 미만 등)는 중개보수만 청구합니다. ";
    note += "매매는 매도인·매수인, 임대차는 임대인·임차인이 각각 같은 기준으로 냅니다.";

    paint(r, {
      total: fmt(total),
      sub: (deal === "sale" ? "매매" : deal === "jeonse" ? "전세" : "월세") + " · " + (target === "house" ? "주택" : target === "office" ? "오피스텔" : "상가·토지") + " · " + basis,
      dealAmount: won(dealAmount),
      rate: (Math.round(rate * 10000) / 100) + "%" + (limit > 0 ? " (한도 " + fmt(limit) + "원)" : ""),
      cap: won(cap),
      fee: won(fee),
      vat: vat > 0 ? won(vat) + " (" + (vatRate * 100) + "%)" : "없음",
      both: won(total * 2),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 25. 주택 취득세 ---------------- */
  function haRateText(rate) {
    var p = Math.round(rate * 1000000) / 10000;
    return (p % 1 === 0 ? String(p) : p.toFixed(4).replace(/0+$/, "").replace(/\.$/, "")) + "%";
  }
  function haStdRate(price) {
    if (price <= 600000000) return 0.01;
    if (price <= 900000000) {
      var pct = Math.round((price / 100000000 * 2 / 3 - 3) * 10000) / 10000;
      return pct / 100;
    }
    return 0.03;
  }
  function calcHouseAcqTax(f, r) {
    var count = val(f, "count");
    showWhen(f, [count]);
    var price = num(f, "price");
    if (price <= 0) return showError(r, "취득가액을 입력해 주세요.");
    ok(r);

    var adj = val(f, "region") === "adj";
    var area = val(f, "area");
    var first = val(f, "first");
    var tempo = count === "2" && checked(f, "temp2");
    var corp = count === "corp";
    var n = corp ? 4 : Math.round(num(f, "count"));
    var std = haStdRate(price);
    var firstOk = first !== "none" && price <= 1200000000;
    var rate, why, key, heavy = false;

    if (firstOk) { rate = std; why = "생애최초 · 1주택 표준세율"; key = "c1"; }
    else if (corp) { rate = 0.12; why = "법인 12%"; key = "corp"; heavy = true; }
    else if (n >= 4) { rate = 0.12; why = "4주택 이상 12%"; key = "c4"; heavy = true; }
    else if (n === 3) {
      rate = adj ? 0.12 : 0.08; heavy = true;
      why = adj ? "조정대상지역 3주택 12%" : "3주택 8%";
      key = adj ? "c3a" : "c3n";
    } else if (n === 2) {
      if (tempo) { rate = std; why = "일시적 2주택 · 1주택 표준세율"; key = "c1"; }
      else if (adj) { rate = 0.08; heavy = true; why = "조정대상지역 2주택 8%"; key = "c2a"; }
      else { rate = std; why = "2주택 · 중과 없음"; key = "c2n"; }
    } else { rate = std; why = "1주택"; key = "c1"; }

    var tax0 = floor10(price * rate);
    var relief = 0, relName = "";
    if (firstOk) {
      var cap = first === "small" ? 3000000 : 2000000;
      relief = Math.min(tax0, cap);
      relName = first === "small" ? "생애최초 300만원 한도" : "생애최초 200만원 한도";
    }
    var tax = tax0 - relief;
    var edu = heavy ? floor10(price * 0.004) : floor10(tax * 0.1);
    var agri = 0;
    if (heavy) agri = floor10(price * (rate >= 0.1199 ? 0.01 : 0.006));
    else if (area === "big") agri = floor10(price * 0.002);
    if (relief > 0 && agri > 0) agri += floor10(relief * 0.2);
    var total = tax + edu + agri;

    var cases = [
      { k: "c1", name: "1주택", r: std },
      { k: "c2a", name: "2주택 · 조정대상지역", r: 0.08 },
      { k: "c2n", name: "2주택 · 그 밖의 지역", r: std },
      { k: "c3a", name: "3주택 · 조정대상지역", r: 0.12 },
      { k: "c3n", name: "3주택 · 그 밖의 지역", r: 0.08 },
      { k: "c4", name: "4주택 이상", r: 0.12 },
      { k: "corp", name: "법인", r: 0.12 }
    ];
    var rows = '<table><thead><tr><th>조건</th><th>세율</th><th>취득세</th></tr></thead><tbody>';
    cases.forEach(function (c) {
      var on = c.k === key;
      rows += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + c.name + "</td><td>" + haRateText(c.r) + "</td><td>" + fmt(floor10(price * c.r)) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var cntName = corp ? "법인" : (n >= 4 ? "4주택 이상" : n + "주택");
    var sub = cntName + " · " + (adj ? "조정대상지역" : "그 밖의 지역") + " · " +
      (area === "big" ? "85㎡ 초과" : area === "rural" ? "읍·면 100㎡ 이하" : "85㎡ 이하");

    var note = "";
    if (tempo) note += "일시적 2주택 특례로 1주택 세율을 적용했습니다. 기한 안에 종전 주택을 처분하지 않으면 중과세율과의 차액을 추징합니다. ";
    if (firstOk) {
      note += relName + "을 적용했습니다. ";
      if (tax === 0) note += "산출세액이 한도 이하라 취득세가 0원입니다. ";
      note += "취득일부터 3년 안에 팔거나 임대하면 감면액을 추징합니다. ";
    }
    if (first !== "none" && !firstOk) note += "취득가액이 12억원을 넘어 생애최초 감면을 적용하지 않았습니다. ";
    if (heavy) note += "중과 주택은 지방교육세가 0.4%로 고정되고, 농어촌특별세가 면적과 무관하게 붙습니다. ";
    else if (area === "big") note += "85㎡ 초과 농어촌특별세 0.2%를 반영했습니다. ";
    else if (area === "rural") note += "수도권 밖 읍·면 100㎡ 이하라 농어촌특별세가 없습니다. ";
    note += "취득세는 취득일부터 60일 안에 신고·납부해야 합니다.";

    paint(r, {
      total: fmt(total),
      sub: sub,
      rate: haRateText(rate) + " (" + why + ")",
      gross: won(tax0),
      relief: relief > 0 ? "-" + won(relief) : "없음",
      tax: won(tax),
      edu: won(edu) + (heavy ? " · 0.4%" : " · " + haRateText(rate / 10)),
      agri: agri > 0 ? won(agri) : "해당 없음",
      ratio: pct1(total / price * 100),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 26. 증여세 ---------------- */
  var GT_TABLE = [
    { max: 100000000, rate: 0.10, ded: 0, label: "10%" },
    { max: 500000000, rate: 0.20, ded: 10000000, label: "20%" },
    { max: 1000000000, rate: 0.30, ded: 60000000, label: "30%" },
    { max: 3000000000, rate: 0.40, ded: 160000000, label: "40%" },
    { max: Infinity, rate: 0.50, ded: 460000000, label: "50%" }
  ];
  function gtBr(base) {
    for (var i = 0; i < GT_TABLE.length; i++) { if (base <= GT_TABLE[i].max) return GT_TABLE[i]; }
    return GT_TABLE[4];
  }
  function gtTax(base) {
    if (base < 500000) return 0;
    var br = gtBr(base);
    return Math.max(0, Math.round(base * br.rate - br.ded));
  }
  function calcGiftTax(f, r) {
    var rel = val(f, "rel");
    showWhen(f, [rel]);
    var minor = checked(f, "minor");
    var amount = num(f, "amount");
    var prior = Math.max(0, num(f, "prior"));
    if (amount <= 0) return showError(r, "증여재산 가액을 입력해 주세요.");
    ok(r);

    var baseLimit = rel === "spouse" ? 600000000
      : rel === "ancestor" ? (minor ? 20000000 : 50000000)
        : rel === "descendant" ? 50000000
          : rel === "other" ? 10000000 : 0;
    var add = rel === "ancestor" && checked(f, "marriage") ? 100000000 : 0;
    var limit = baseLimit + add;
    var combined = amount + prior;
    var ded = Math.min(combined, limit);
    var base = combined - ded;
    var tax0 = gtTax(base);
    var br = gtBr(base);

    var skipOn = rel === "descendant" && checked(f, "skip");
    var skipAmt = skipOn ? Math.round(tax0 * (minor && amount > 2000000000 ? 0.4 : 0.3)) : 0;
    var priorTax = 0;
    if (prior > 0) priorTax = gtTax(Math.max(0, prior - Math.min(prior, limit)));
    var beforeCredit = Math.max(0, tax0 + skipAmt - priorTax);
    var credit = Math.round(beforeCredit * 0.03);
    var payable = beforeCredit - credit;

    var rows = '<table><thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th></tr></thead><tbody>';
    var caps = ["1억 이하", "1억~5억", "5억~10억", "10억~30억", "30억 초과"];
    GT_TABLE.forEach(function (b, i) {
      var on = br === b;
      rows += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + caps[i] + "</td><td>" + b.label + "</td><td>" + (b.ded ? fmt(b.ded) + "원" : "없음") + "</td></tr>";
    });
    rows += "</tbody></table>";

    var relName = rel === "spouse" ? "배우자" : rel === "ancestor" ? "직계존속" : rel === "descendant" ? "직계비속" : rel === "other" ? "기타 친족" : "그 외";
    var note = "";
    if (base < 500000) note += "과세표준이 50만원 미만이라 세금을 매기지 않습니다. ";
    if (ded === 0) note += "공제 한도가 없는 관계라 공제 없이 계산했습니다. ";
    if (prior > 0) note += "10년 안에 받은 증여 " + won(prior) + "을 합산하고, 그때 낸 세액을 빼서 계산했습니다. ";
    if (add > 0) note += "혼인·출산 증여재산공제 1억원을 더했습니다. ";
    if (skipOn) note += "세대생략 할증 " + (minor && amount > 2000000000 ? "40%" : "30%") + "를 반영했습니다. ";
    note += "증여일이 속한 달의 말일부터 3개월 안에 신고하면 산출세액의 3%를 공제받습니다.";

    paint(r, {
      total: fmt(payable),
      sub: relName + (minor ? " · 미성년" : "") + "에게 " + manwon(amount) + " 증여",
      combined: won(combined),
      ded: "-" + won(ded) + (limit > 0 ? " (한도 " + manwon(limit) + ")" : ""),
      base: won(base),
      rate: br.label + (br.ded ? " · 누진공제 " + fmt(br.ded) + "원" : ""),
      tax0: won(tax0),
      skip: skipOn ? "+" + won(skipAmt) : "없음",
      paid: priorTax > 0 ? "-" + won(priorTax) : "없음",
      credit: "-" + won(credit),
      eff: amount > 0 ? pct1(payable / amount * 100) : "—",
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 27. 청약가점 ---------------- */
  function hpUntaxed(m) {
    if (m <= 0) return 0;
    if (m < 12) return 2;
    return Math.min(32, 2 * (Math.floor(m / 12) + 1));
  }
  function hpFamily(n) { return Math.min(35, 5 * (n + 1)); }
  function hpAccount(m) {
    if (m < 6) return 1;
    if (m < 12) return 2;
    return Math.min(17, 2 + Math.floor(m / 12));
  }
  function calcHousingPoint(f, r) {
    var since = D(val(f, "since")), on = D(val(f, "on")), acc = D(val(f, "account"));
    if (!since || !on || !acc) return showError(r, "날짜를 모두 입력해 주세요.");
    if (on < since) return showError(r, "기준일이 무주택 기산일보다 빠릅니다. 날짜를 확인해 주세요.");
    if (on < acc) return showError(r, "기준일이 청약통장 가입일보다 빠릅니다. 날짜를 확인해 주세요.");
    ok(r);

    var uM = fullMonths(since, on), aM = fullMonths(acc, on);
    var fam = Math.round(num(f, "family"));
    var p1 = hpUntaxed(uM), p2 = hpFamily(fam), p3 = hpAccount(aM);
    var total = p1 + p2 + p3;

    function span(m) {
      var y = Math.floor(m / 12), mm = m % 12;
      if (y > 0) return y + "년" + (mm ? " " + mm + "개월" : "");
      return mm + "개월";
    }
    function nextSpan(m, step) {
      var left = step - m;
      if (left <= 0) return "만점";
      return span(left) + " 뒤";
    }
    var uNext, aNext;
    if (p1 >= 32) uNext = "만점";
    else uNext = nextSpan(uM, (Math.floor(uM / 12) + 1) * 12) + " +2점";
    if (p3 >= 17) aNext = "만점";
    else if (aM < 6) aNext = nextSpan(aM, 6) + " +1점";
    else if (aM < 12) aNext = nextSpan(aM, 12) + " +1점";
    else aNext = nextSpan(aM, (Math.floor(aM / 12) + 1) * 12) + " +1점";

    var rows = '<table><thead><tr><th>항목</th><th>지금</th><th>다음 점수</th></tr></thead><tbody>';
    rows += "<tr><td>무주택기간</td><td>" + p1 + "점</td><td>" + uNext + "</td></tr>";
    rows += "<tr><td>부양가족</td><td>" + p2 + "점</td><td>" + (p2 >= 35 ? "만점" : "1명 늘리면 +5점") + "</td></tr>";
    rows += "<tr><td>청약통장</td><td>" + p3 + "점</td><td>" + aNext + "</td></tr>";
    rows += "</tbody></table>";

    var note = "";
    if (uM < 12) note += "무주택기간이 1년 미만이라 2점입니다. 1년을 채우면 4점이 됩니다. ";
    if (uM >= 180) note += "무주택기간 15년 이상으로 만점(32점)입니다. ";
    if (aM >= 180) note += "통장 15년 이상으로 만점(17점)입니다. ";
    note += "배우자 통장은 가입기간의 50%를 최대 3점까지 더할 수 있고, 본인과 합쳐 17점을 넘을 수 없습니다. ";
    note += "최종 점수는 입주자모집공고일 기준으로 청약홈에서 자동 계산됩니다.";

    paint(r, {
      total: String(total),
      sub: "무주택 " + p1 + "점 + 부양가족 " + p2 + "점 + 통장 " + p3 + "점",
      untaxed: span(uM),
      p1: p1 + "점",
      family: fam >= 6 ? "6명 이상" : fam + "명",
      p2: p2 + "점",
      account: span(aM),
      p3: p3 + "점",
      left: (84 - total) + "점",
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 28. 국민연금 예상수령액 ---------------- */
  var NP_A = 3193511;
  function npBase(b, months) {
    var n = Math.max(0, months - 240);
    return 1.29 * (NP_A + b) * (1 + 0.05 * n / 12);
  }
  function npRate(months) {
    if (months < 120) return 0;
    return Math.min(1, 0.5 + (months - 120) * (0.05 / 12));
  }
  function calcNationalPension(f, r) {
    var mode = val(f, "mode");
    showWhen(f, [mode]);
    var income = num(f, "income"), premium = num(f, "premium");
    var months = Math.round(num(f, "years")) * 12 + Math.round(num(f, "mon"));
    var b = mode === "premium" ? premium / 0.0475 : income;
    if (b <= 0) return showError(r, "월 소득이나 월 보험료를 입력해 주세요.");
    if (months <= 0) return showError(r, "가입기간을 입력해 주세요.");
    ok(r);

    var baseY = npBase(b, months);
    var rate = npRate(months);
    var normal = baseY / 12 * rate;
    var fam = checked(f, "spouse") ? 306630 / 12 : 0;

    var when = val(f, "when");
    var m = 0, factor = 1, wname = "정상 수령";
    if (when.indexOf("early") === 0) {
      m = parseInt(when.replace("early", ""), 10) * 12;
      factor = 1 - 0.005 * m;
      wname = (m / 12) + "년 앞당김";
    } else if (when.indexOf("late") === 0) {
      m = parseInt(when.replace("late", ""), 10) * 12;
      factor = 1 + 0.006 * m;
      wname = (m / 12) + "년 미룸";
    }
    var monthly = normal * factor + fam;

    var rows = '<table><thead><tr><th>수령 시기</th><th>조정</th><th>월 수령액</th></tr></thead><tbody>';
    var opts = [
      { v: "early5", n: "5년 앞당김", f: 0.7 },
      { v: "early4", n: "4년 앞당김", f: 0.76 },
      { v: "early3", n: "3년 앞당김", f: 0.82 },
      { v: "early2", n: "2년 앞당김", f: 0.88 },
      { v: "early1", n: "1년 앞당김", f: 0.94 },
      { v: "normal", n: "정상 수령", f: 1 },
      { v: "late1", n: "1년 미룸", f: 1.072 },
      { v: "late2", n: "2년 미룸", f: 1.144 },
      { v: "late3", n: "3년 미룸", f: 1.216 },
      { v: "late4", n: "4년 미룸", f: 1.288 },
      { v: "late5", n: "5년 미룸", f: 1.36 }
    ];
    opts.forEach(function (o) {
      var on = o.v === when;
      var pctX = Math.round((o.f - 1) * 1000) / 10;
      rows += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + o.n + "</td><td>" + (pctX > 0 ? "+" : "") + pctX + "%</td><td>" + fmt(normal * o.f + fam) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var note = "";
    if (rate === 0) note += "가입기간이 10년(120개월) 미만이라 노령연금이 아니라 반환일시금으로 돌려받습니다. 반환일시금은 납입 보험료와 이자를 더해 정해지므로 이 계산기에서 산정하지 않았습니다. ";
    else {
      if (m > 0 && when.indexOf("early") === 0) note += "조기수령 감액은 평생 이어집니다. 받는 동안 소득이 A값(2026년 3,193,511원)을 넘으면 그 기간 지급이 정지됩니다. ";
      if (when.indexOf("late") === 0) note += "연기 기간에는 연금이 지급되지 않습니다. 60세 이상 65세 미만 노령연금 수급자가 전부 또는 50~90%를 일부만 미룰 수 있습니다. ";
      if (months < 240) note += "가입기간이 20년에 못 미쳐 지급률이 " + pct1(rate * 100) + "입니다. 20년을 채우면 100%가 됩니다. ";
      if (months > 240) note += "20년을 넘긴 " + Math.floor((months - 240) / 12) + "년분에 기본연금액 가산(연 5%)이 붙었습니다. ";
      else if (months === 240) note += "가입기간이 정확히 20년이라 20년 초과 가산은 없습니다. 1년을 더 넣으면 기본연금액이 5% 늘어납니다. ";
    }
    note += "실제 금액은 국민연금공단 ‘내 연금 알아보기’에서 조회하세요.";

    paint(r, {
      total: rate === 0 ? "—" : fmt(monthly),
      sub: wname + " · 가입 " + (Math.floor(months / 12) ? Math.floor(months / 12) + "년 " : "") + (months % 12) + "개월",
      normal: rate === 0 ? "가입 10년 미만" : won(normal),
      when: wname,
      factor: rate === 0 ? "—" : (factor > 1 ? "+" : "") + (Math.round((factor - 1) * 1000) / 10) + "%",
      family: fam > 0 ? won(fam) : "없음",
      b: won(b),
      rate: pct1(rate * 100),
      baseY: won(baseY),
      premium: won(b * 0.0475),
      yearly: rate === 0 ? "—" : won(monthly * 12),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 29. 양도소득세 ---------------- */
  var CG_TABLE = [
    { max: 14000000, rate: 0.06, ded: 0, label: "6%" },
    { max: 50000000, rate: 0.15, ded: 1260000, label: "15%" },
    { max: 88000000, rate: 0.24, ded: 5760000, label: "24%" },
    { max: 150000000, rate: 0.35, ded: 15440000, label: "35%" },
    { max: 300000000, rate: 0.38, ded: 19940000, label: "38%" },
    { max: 500000000, rate: 0.40, ded: 25940000, label: "40%" },
    { max: 1000000000, rate: 0.42, ded: 35940000, label: "42%" },
    { max: Infinity, rate: 0.45, ded: 65940000, label: "45%" }
  ];
  function cgBracket(base) {
    for (var i = 0; i < CG_TABLE.length; i++) { if (base <= CG_TABLE[i].max) return CG_TABLE[i]; }
    return CG_TABLE[7];
  }
  function cgTax(base) {
    if (base <= 0) return 0;
    var b = cgBracket(base);
    return Math.max(0, floor10(base * b.rate - b.ded));
  }
  function cgHouseTable(base) {
    var br = base > 0 ? cgBracket(base) : null;
    var caps = ["1,400만원 이하", "1,400만~5,000만원", "5,000만~8,800만원", "8,800만~1억 5,000만원", "1억 5,000만~3억원", "3억~5억원", "5억~10억원", "10억원 초과"];
    var html = '<table><thead><tr><th>과세표준</th><th>세율</th><th>누진공제</th></tr></thead><tbody>';
    CG_TABLE.forEach(function (b, i) {
      var on = br === b;
      html += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + caps[i] + "</td><td>" + b.label + "</td><td>" + (b.ded ? fmt(b.ded) + "원" : "없음") + "</td></tr>";
    });
    html += "</tbody></table>";
    return html;
  }
  function cgStockTable(activeKey) {
    var defs = [
      { k: "minor", n: "국내 상장 · 소액주주 장내", r: "비과세" },
      { k: "listed", n: "국내 상장 · 대주주 (3억 이하 / 초과)", r: "20% / 25%" },
      { k: "short", n: "대주주 · 1년 미만 (중소기업 제외)", r: "30%" },
      { k: "overseas", n: "해외주식", r: "20%" },
      { k: "small", n: "비상장 · 중소기업", r: "10%" },
      { k: "unlisted", n: "비상장 · 그 밖의 기업", r: "20%" }
    ];
    var html = '<table><thead><tr><th>구분</th><th>세율</th></tr></thead><tbody>';
    defs.forEach(function (d) {
      var on = d.k === activeKey;
      html += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + d.n + "</td><td>" + d.r + "</td></tr>";
    });
    html += "</tbody></table>";
    return html;
  }
  function calcCapitalGain(f, r) {
    var asset = val(f, "asset");
    var kind = val(f, "houseKind");
    var active = [asset];
    if (asset === "house") {
      active.push("house-dates");
      active.push(kind === "house" ? "house-only" : "land-only");
    }
    showWhen(f, active);

    var sale = num(f, "sale"), acq = num(f, "acq"), expense = Math.max(0, num(f, "expense"));
    if (sale <= 0 || acq <= 0) return showError(r, "양도가액과 취득가액을 입력해 주세요.");
    ok(r);

    var assetName = asset === "house" ? "주택·부동산"
      : asset === "stock-listed" ? "국내 상장주식 (대주주·장외)"
        : asset === "stock-overseas" ? "해외주식"
          : asset === "stock-unlisted" ? "국내 비상장주식" : "국내 상장주식 (소액주주·장내)";
    var gain = sale - acq - expense;

    if (gain <= 0) {
      paint(r, {
        total: "0",
        status: { text: "양도차익 없음", cls: "status-pill is-ok" },
        sub: assetName + " · 양도차익이 없어 세금이 0원입니다",
        asset: assetName,
        gain: won(gain),
        taxGain: "—", ltd: "—", income: "—", basic: "—", base: "—",
        rate: "과세 없음", tax: "0원", local: "0원", eff: "0%",
        table: { html: asset === "house" ? cgHouseTable(0) : cgStockTable(asset === "stock-minor" ? "minor" : "listed") },
        note: "양도가액이 취득가액과 필요경비를 넘지 않아 양도차익이 없습니다. 양도차손은 같은 해 같은 소득 구분(부동산 또는 주식)의 양도소득에서만 공제되고 다음 해로 넘어가지 않습니다."
      });
      return;
    }

    if (asset !== "house") {
      if (asset === "stock-minor") {
        paint(r, {
          total: "0",
          status: { text: "양도소득세 비과세", cls: "status-pill is-ok" },
          sub: "국내 상장주식 소액주주 · 거래소 장내 양도",
          asset: assetName,
          gain: won(gain),
          taxGain: "—", ltd: "주식은 장기보유특별공제 없음", income: "—", basic: "—", base: "—",
          rate: "비과세", tax: "0원", local: "0원", eff: "0%",
          table: { html: cgStockTable("minor") },
          note: "국내 상장주식 소액주주가 거래소 장내에서 양도한 차익은 양도소득세 과세 대상이 아닙니다. 매도할 때 증권거래세(코스피·코스닥 0.20%, 코넥스 0.10%)만 부담합니다. 대주주이거나 장외거래라면 위에서 ‘국내 상장주식 — 대주주·장외 양도’를 골라 계산하세요."
        });
        return;
      }
      var sBase = Math.max(0, gain - 2500000);
      var sBasic = Math.min(2500000, gain);
      var sTax = 0, sRate = "", sKey = "listed";
      if (asset === "stock-overseas") {
        sTax = floor10(sBase * 0.20);
        sRate = "20% (지방소득세 포함 22%)";
        sKey = "overseas";
      } else if (asset === "stock-listed") {
        if (checked(f, "smallBiz")) { sTax = floor10(sBase * 0.10); sRate = "10% (중소기업)"; sKey = "small"; }
        else if (checked(f, "short")) { sTax = floor10(sBase * 0.30); sRate = "30% (대주주 · 1년 미만)"; sKey = "short"; }
        else if (sBase <= 300000000) { sTax = floor10(sBase * 0.20); sRate = "20% (과세표준 3억원 이하)"; sKey = "listed"; }
        else { sTax = floor10(300000000 * 0.20 + (sBase - 300000000) * 0.25); sRate = "20% + 3억원 초과분 25%"; sKey = "listed"; }
      } else {
        if (checked(f, "smallBiz")) { sTax = floor10(sBase * 0.10); sRate = "10% (중소기업)"; sKey = "small"; }
        else if (checked(f, "short")) { sTax = floor10(sBase * 0.30); sRate = "30% (대주주 · 1년 미만)"; sKey = "short"; }
        else { sTax = floor10(sBase * 0.20); sRate = "20% (그 밖의 기업)"; sKey = "unlisted"; }
      }
      var sLocal = floor10(sTax * 0.1);
      var sTotal = sTax + sLocal;
      var sNote = "주식 양도소득은 장기보유특별공제 대상이 아닙니다. 부동산과 별도로 연 250만원 기본공제를 적용했습니다. ";
      if (sBase === 0) sNote = "양도차익이 기본공제 250만원을 넘지 않아 세금이 0원입니다. ";
      if (asset === "stock-listed") sNote += "대주주 요건은 직전 사업연도 말 기준 지분율(코스피 1%·코스닥 2%·코넥스 4% 이상) 또는 보유 시가총액 50억원 이상입니다. ";
      if (asset === "stock-unlisted") sNote += "비상장주식은 대주주의 과세표준 3억원 초과분에 25%가 적용됩니다(이 계산기는 20% 단일세율로 계산). ";
      if (asset === "stock-overseas") sNote += "해외주식은 국내 과세대상 주식과 손익을 통산해 250만원을 한 번만 공제하고, 다음 해 5월 종합소득세 신고 때 원화 환산 금액으로 신고합니다. 해외 중소기업 주식은 10%가 적용될 수 있습니다. ";
      sNote += "지방소득세 10%를 더했고, 실제 세액은 손익통산·외국납부세액공제·감면에 따라 달라질 수 있습니다.";

      paint(r, {
        total: fmt(sTotal),
        status: { text: sBase === 0 ? "공제로 세금 없음" : "과세", cls: "status-pill " + (sBase === 0 ? "is-ok" : "is-ready") },
        sub: assetName + " · 양도차익 " + manwon(gain),
        asset: assetName,
        gain: won(gain),
        taxGain: won(gain),
        ltd: "주식은 장기보유특별공제 없음",
        income: won(gain),
        basic: "-" + won(sBasic),
        base: won(sBase),
        rate: sRate,
        tax: won(sTax),
        local: won(sLocal),
        eff: pct1(sTotal / gain * 100),
        table: { html: cgStockTable(sKey) },
        note: sNote
      });
      return;
    }

    /* --- 부동산 --- */
    var acqD = D(val(f, "acqDate")), saleD = D(val(f, "saleDate"));
    if (!acqD || !saleD) return showError(r, "취득일과 양도일을 입력해 주세요.");
    if (saleD <= acqD) return showError(r, "양도일이 취득일보다 앞설 수 없습니다.");
    var isHouse = kind === "house";
    var count = val(f, "count");
    var adj = val(f, "region") === "adj";
    var years = fullYears(acqD, saleD);
    var resYears = Math.max(0, Math.floor(num(f, "resYears")));
    var saleStr = saleD.getFullYear() + "-" + pad(saleD.getMonth() + 1) + "-" + pad(saleD.getDate());
    var afterMay10 = saleStr >= "2026-05-10";

    if (isHouse && count === "1" && years >= 2 && sale <= 1200000000) {
      paint(r, {
        total: "0",
        status: { text: "1세대 1주택 비과세", cls: "status-pill is-ok" },
        sub: "양도가액 " + manwon(sale) + " (12억원 이하) · 보유 " + years + "년",
        asset: assetName,
        gain: won(gain),
        taxGain: "— (비과세)",
        ltd: "—",
        income: "—",
        basic: "—",
        base: "—",
        rate: "비과세",
        tax: "0원",
        local: "0원",
        eff: "0%",
        table: { html: cgHouseTable(0) },
        note: "1세대 1주택 비과세 요건(2년 이상 보유, 2017년 8월 3일 이후 조정대상지역에서 취득했다면 2년 이상 거주 추가)을 충족하고 양도가액이 12억원 이하라 양도소득세가 없습니다. 비과세 요건은 세대 주택 수, 취득 당시 조정대상지역 여부, 일시적 2주택·상속 등 특례에 따라 달라질 수 있으니 신고 전 관할 세무서나 세무사에게 확인하세요."
      });
      return;
    }

    var ratio = 1;
    if (isHouse && count === "1" && years >= 2 && sale > 1200000000) {
      ratio = (sale - 1200000000) / sale;
    }
    var taxGain = gain * ratio;

    var heavyPossible = isHouse && adj && afterMay10 && (count === "2" || count === "3");
    var shortRate = null;
    if (years < 2) shortRate = isHouse ? (years < 1 ? 0.70 : 0.60) : (years < 1 ? 0.50 : 0.40);
    var heavy = heavyPossible && years >= 2;
    var isOne = isHouse && (count === "1" || count === "1fail");

    var ltd = 0, ltdLabel = "없음";
    if (shortRate !== null) {
      ltdLabel = "보유 2년 미만 · 적용 없음";
    } else if (heavy) {
      ltdLabel = "다주택 중과 · 배제";
    } else if (isOne && years >= 3 && resYears >= 2) {
      var holdRate = Math.min(40, 4 * years);
      var resRate = Math.min(40, 4 * resYears);
      ltd = Math.floor(taxGain * (holdRate + resRate) / 100);
      ltdLabel = "표2 " + pct1(holdRate + resRate) + " (보유 " + pct1(holdRate) + " + 거주 " + pct1(resRate) + ")";
    } else if (years >= 3) {
      var ltdRate = Math.min(30, 6 + (years - 3) * 2);
      ltd = Math.floor(taxGain * ltdRate / 100);
      ltdLabel = "표1 " + pct1(ltdRate);
    }

    var incomeAmt = taxGain - ltd;
    var basicAmt = Math.min(2500000, Math.max(0, incomeAmt));
    var base = Math.max(0, incomeAmt - basicAmt);
    var bracket = base > 0 ? cgBracket(base) : null;
    var tax0 = 0, local = 0, total = 0, rateText = "";
    var sur = count === "2" ? 0.20 : 0.30;

    if (base <= 0) {
      rateText = "과세표준 없음";
    } else if (shortRate !== null) {
      var shortTax = floor10(base * shortRate);
      var heavyTax = 0;
      if (heavyPossible) heavyTax = floor10(base * bracket.rate - bracket.ded + base * sur);
      if (heavyTax > shortTax) {
        tax0 = heavyTax;
        rateText = "기본세율 " + bracket.label + " + 중과 " + Math.round(sur * 100) + "%p (단기 " + Math.round(shortRate * 100) + "%보다 큼)";
      } else {
        tax0 = shortTax;
        rateText = "단기 " + Math.round(shortRate * 100) + "% (" + (years < 1 ? "1년 미만" : "1~2년") + ")";
      }
    } else if (heavy) {
      tax0 = floor10(base * bracket.rate - bracket.ded + base * sur);
      rateText = "기본세율 " + bracket.label + " + 중과 " + Math.round(sur * 100) + "%p = " + Math.round((bracket.rate + sur) * 100) + "%";
    } else {
      tax0 = cgTax(base);
      rateText = bracket ? bracket.label + (bracket.ded ? " (누진공제 " + fmt(bracket.ded) + "원)" : "") : "과세표준 없음";
    }
    local = floor10(tax0 * 0.1);
    total = tax0 + local;

    var sub = assetName;
    if (isHouse) sub += " · " + (isOne ? "1주택" : count === "2" ? "2주택" : count === "3" ? "3주택 이상" : "1주택") + " · " + (adj ? "조정대상지역" : "그 밖의 지역");
    sub += " · 보유 " + years + "년";
    if (isHouse && isOne) sub += " · 거주 " + resYears + "년";

    var note = "";
    if (ratio < 1) note += "1세대 1주택 고가주택이라 전체 양도차익의 " + pct1(ratio * 100) + "만 과세했습니다(양도가액 12억원 초과 비율). ";
    if (isHouse && count === "1" && years < 2) note += "보유기간이 2년 미만이라 1세대 1주택 비과세를 받지 못하고 단기세율을 적용했습니다. ";
    if (isHouse && count === "1" && years >= 2 && sale > 1200000000 && resYears < 2) note += "거주기간이 2년 미만이라 1세대 1주택 장기보유특별공제(표2) 대신 일반 공제율(표1)을 적용했습니다. ";
    if (isHouse && count === "1fail") note += "1주택이지만 비과세 요건을 충족하지 못한 것으로 보고 과세했습니다. ";
    if (heavy) note += "조정대상지역 " + (count === "2" ? "2주택" : "3주택 이상") + " 중과로 기본세율에 " + Math.round(sur * 100) + "%p를 더하고 장기보유특별공제를 배제했습니다. ";
    if (isHouse && adj && !afterMay10 && (count === "2" || count === "3")) note += "양도일이 2026년 5월 9일 이전이라 다주택 중과 유예가 적용되어 기본세율로 계산했습니다. ";
    if (!isHouse) note += "토지·상가·건물은 1세대 1주택 비과세와 표2 공제가 적용되지 않습니다. ";
    note += "양도일이 속한 달의 말일부터 2개월 안에 예정신고해야 하고, 같은 해 다른 양도가 있으면 다음 해 5월 확정신고로 정산합니다. 2027~2028년 다주택 중과 한시 완화와 2028년 장기거주 소득공제 전환은 2026년 12월 2일 국회를 통과했지만 아직 공포 전이라 이 계산기에는 2026년 현행 법률만 반영했습니다.";

    paint(r, {
      total: fmt(total),
      status: { text: total === 0 ? "과세표준 없음" : heavy ? "다주택 중과" : shortRate !== null ? "단기 과세" : "과세", cls: "status-pill " + (total === 0 ? "is-ok" : "is-ready") },
      sub: sub,
      asset: assetName,
      gain: won(gain),
      taxGain: won(taxGain) + (ratio < 1 ? " (" + pct1(ratio * 100) + ")" : ""),
      ltd: ltd > 0 ? "-" + won(ltd) + " (" + ltdLabel + ")" : ltdLabel,
      income: won(incomeAmt),
      basic: "-" + won(basicAmt),
      base: won(base),
      rate: rateText,
      tax: won(tax0),
      local: won(local),
      eff: pct1(total / gain * 100),
      table: { html: cgHouseTable(base) },
      note: note
    });
  }

  /* ---------------- 30. 초과근무·야간·휴일수당 ---------------- */
  function calcOvertime(f, r) {
    var hourly = num(f, "hourly");
    if (hourly <= 0) return showError(r, "통상시급을 입력해 주세요.");
    ok(r);
    var otH = Math.max(0, num(f, "overtime"));
    var nightH = Math.max(0, num(f, "night"));
    var hdayH = Math.max(0, num(f, "holidayHours"));
    var hdayD = Math.max(0, Math.round(num(f, "holidayDays")));
    var otPay = hourly * 1.5 * otH;
    var nightPay = hourly * 0.5 * nightH;
    var hdayIn = hourly * 1.5 * Math.min(hdayH, 8) * hdayD;
    var hdayOver = hourly * 2.0 * Math.max(0, hdayH - 8) * hdayD;
    var extra = otPay + nightPay + hdayIn + hdayOver;

    var weekHours = Math.max(0, num(f, "weekHours"));
    var attend = checked(f, "attend");
    var holidayEligible = weekHours >= 15 && attend;
    var holidayHours = Math.min(weekHours, 40) / 40 * 8;
    var weeklyHoliday = holidayEligible ? Math.floor(hourly * holidayHours) : 0;
    var monthBase = Math.floor((hourly * weekHours + weeklyHoliday) * 4.345);
    var monthGross = monthBase + Math.floor(extra);

    var nontax = Math.min(Math.max(0, num(f, "nontax")), 200000);
    var family = Math.max(1, Math.min(11, Math.round(num(f, "family")) || 1));
    var p = salaryParts(monthGross, nontax, family, 0);
    var taxTotal = p.tax + p.localTax;

    var rows = '<table><thead><tr><th>구분</th><th>배율</th><th>시간당</th></tr></thead><tbody>';
    [
      { n: "연장근로", m: "1.5배", v: hourly * 1.5 },
      { n: "연장 + 야간", m: "2.0배", v: hourly * 2.0 },
      { n: "야간 가산만 (소정근로 중)", m: "0.5배", v: hourly * 0.5 },
      { n: "휴일 8시간 이내", m: "1.5배", v: hourly * 1.5 },
      { n: "휴일 8시간 초과", m: "2.0배", v: hourly * 2.0 },
      { n: "휴일 8시간 초과 + 야간", m: "2.5배", v: hourly * 2.5 }
    ].forEach(function (o) {
      rows += "<tr><td>" + o.n + "</td><td>" + o.m + "</td><td>" + fmt(o.v) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    function hoursTxt(h) { return (Math.round(h * 100) / 100) + "시간"; }
    var note = "";
    if (weekHours < 15) note += "주 소정근로시간이 15시간 미만이라 주휴수당은 없습니다. ";
    else if (!attend) note += "소정근로일을 개근하지 않아 주휴수당을 빼고 계산했습니다. ";
    if (otH > 52) note += "연장근로가 월 52시간(주 12시간)을 넘었습니다. 근로기준법 제53조의 연장 한도를 확인하세요. ";
    note += "근로기준법 제56조 가산수당은 상시 5인 이상 사업장에 적용됩니다. 5인 미만은 가산 없이 실제 근무시간만큼의 임금이 나옵니다. ";
    note += "월 기본급은 1개월을 4.345주로 환산했습니다(급여명세서의 209시간 기준과는 몇천 원 차이가 날 수 있음). ";
    note += "예상 실수령액은 2026년 4대보험 요율과 간이세액표(부양가족 " + family + "명)로 계산한 참고값이며, 상여·연말정산·회사 원천징수 비율에 따라 달라집니다.";

    paint(r, {
      total: fmt(extra),
      sub: "연장 " + won(otPay) + " · 야간 가산 " + won(nightPay) + " · 휴일 " + won(hdayIn + hdayOver),
      hourly: won(hourly),
      otPay: won(otPay) + " (" + hoursTxt(otH) + ")",
      nightPay: won(nightPay) + " (" + hoursTxt(nightH) + ")",
      hdayIn: won(hdayIn),
      hdayOver: won(hdayOver),
      weeklyHoliday: holidayEligible ? won(weeklyHoliday) + " (" + (Math.round(holidayHours * 100) / 100) + "시간)" : "없음",
      monthBase: won(monthBase),
      monthGross: won(monthGross),
      insurance: won(p.insurance),
      taxTotal: won(taxTotal),
      net: won(p.net),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 31. 실수령 기준 연봉·월급 역산 ---------------- */
  function calcReverseSalary(f, r) {
    var target = num(f, "net");
    if (target <= 0) return showError(r, "원하는 월 실수령액을 입력해 주세요.");
    ok(r);
    var nontax = Math.min(Math.max(0, num(f, "nontax")), 200000);
    var family = Math.max(1, Math.min(11, Math.round(num(f, "family")) || 1));
    var child = Math.max(0, Math.round(num(f, "child")) || 0);

    var gross = 0, exact = 0, p;
    if (target <= nontax) {
      gross = Math.max(10000, Math.ceil(target / 10000) * 10000);
      exact = target;
      p = salaryParts(gross, nontax, family, child);
    } else {
      var hiMax = 100000000;
      if (salaryParts(hiMax, nontax, family, child).net < target) return showError(r, "희망 실수령액이 너무 커서 계산할 수 없습니다.");
      var lo = 0, hi = hiMax;
      while (lo < hi) {
        var mid = Math.floor((lo + hi) / 2);
        if (salaryParts(mid, nontax, family, child).net >= target) hi = mid;
        else lo = mid + 1;
      }
      exact = lo;
      gross = Math.ceil(exact / 10000) * 10000;
      if (gross < 10000) gross = 10000;
      p = salaryParts(gross, nontax, family, child);
    }
    var diff = p.net - target;

    var html = '<table><thead><tr><th>세전 월급</th><th>연봉</th><th>예상 실수령</th><th>차이</th></tr></thead><tbody>';
    [-200000, -100000, 0, 100000, 200000].forEach(function (d) {
      var g = Math.max(10000, gross + d);
      var pp = salaryParts(g, nontax, family, child);
      var on = d === 0;
      html += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + fmt(g) + "원</td><td>" + fmt(g * 12) + "원</td><td>" + fmt(pp.net) + "원</td><td>" + (pp.net - target >= 0 ? "+" : "") + fmt(pp.net - target) + "원</td></tr>";
    });
    html += "</tbody></table>";

    var note = "희망 실수령액 " + won(target) + "을 맞추는 최소 세전 월급은 " + won(exact) + "이고, 만원 단위로 올린 금액을 보여 드립니다. ";
    note += "2026년 4대보험 요율과 근로소득 간이세액표(부양가족 " + family + "명" + (child ? ", 8~20세 자녀 " + child + "명" : "") + ")를 적용했습니다. ";
    if (p.childCut > 0) note += "자녀 세액 조정 " + won(p.childCut) + "을 반영했습니다. ";
    note += "상여·성과급, 비과세 항목 구성, 연말정산, 회사 원천징수 비율에 따라 실제 실수령액은 달라질 수 있습니다.";
    if (p.taxable <= 0) note = "희망 실수령액이 비과세 식대보다 작아 과세 대상 월급이 없는 것으로 계산했습니다.";

    paint(r, {
      total: fmt(gross),
      sub: "연봉 " + won(gross * 12) + " · 예상 월 실수령 " + won(p.net),
      target: won(target),
      gross: won(gross),
      annual: won(gross * 12),
      nontax: nontax ? won(nontax) : "없음",
      taxable: won(p.taxable),
      pension: won(p.pension),
      health: won(p.health),
      care: won(p.care),
      employ: won(p.employ),
      insurance: won(p.insurance),
      tax: p.tax ? won(p.tax) : "0원",
      local: p.localTax ? won(p.localTax) : "0원",
      deduction: won(p.deduction),
      net: won(p.net),
      diff: (diff >= 0 ? "+" : "") + fmt(diff) + "원",
      table: { html: html },
      note: note
    });
  }

  /* ---------------- 32. 배당·이자 금융소득세 ---------------- */
  function calcDividendTax(f, r) {
    var interest = Math.max(0, num(f, "interest"));
    var dividend = Math.max(0, num(f, "dividend"));
    var total = interest + dividend;
    if (total <= 0) return showError(r, "이자소득이나 배당소득을 입력해 주세요.");
    ok(r);
    var incomeTax = floor10(total * 0.14);
    var localTax = floor10(incomeTax * 0.1);
    var tax = incomeTax + localTax;
    var net = total - tax;
    var isOver = total > 20000000;
    var over = Math.max(0, total - 20000000);
    var remain = Math.max(0, 20000000 - total);
    var netInterest = interest > 0 ? interest - Math.round(tax * interest / total) : 0;
    var netDividend = net - netInterest;

    var rows = '<table><thead><tr><th>연간 금융소득</th><th>원천징수 15.4%</th><th>실수령</th><th>종합과세</th></tr></thead><tbody>';
    [10000000, 20000000, 30000000, 50000000, 100000000].forEach(function (amt) {
      var t = floor10(amt * 0.14);
      t += floor10(t * 0.1);
      rows += "<tr><td>" + fmt(amt) + "원</td><td>" + fmt(t) + "원</td><td>" + fmt(amt - t) + "원</td><td>" + (amt > 20000000 ? "신고 대상" : "이하 · 종결") + "</td></tr>";
    });
    rows += "</tbody></table>";

    var note = "일반과세 이자·배당은 소득세 14%와 지방소득세 1.4%를 합한 15.4%를 원천징수합니다. ";
    if (isOver) {
      note += "연간 금융소득이 2,000만원을 넘어 금융소득종합과세 대상입니다(초과 " + won(over) + "). 2,000만원까지는 14%로 끝나지만, 2,000만원을 넘는 금액은 다른 종합소득과 합산해 6~45% 기본세율로 정산합니다. 다음 해 5월 1~31일 종합소득세 신고 대상이고, 이미 뗀 15.4%는 기납부세액으로 차감합니다. 다른 소득이 적으면 추가로 낼 세금이 없을 수도 있습니다. ";
    } else {
      note += "연간 금융소득이 2,000만원 이하이고 원천징수된 소득이면 15.4% 원천징수로 과세가 종결됩니다. 2,000만원까지 남은 한도는 " + won(remain) + "입니다. 한도를 넘으면 그해 금융소득 전체가 종합소득에 합산 대상이 됩니다. ";
    }
    note += "원천징수되지 않은 소득(개인 간 차입 이자 등)과 출자공동사업자 배당은 2,000만원 이하여도 종합과세 대상입니다. ISA·비과세종합저축 같은 비과세·분리과세 소득과 배우자 소득은 합산하지 않습니다. 국내 배당은 종합과세 시 배당가산(2026년 배당 10%)과 배당세액공제가 적용됩니다.";

    paint(r, {
      total: fmt(net),
      status: isOver ? { text: "종합과세 대상", cls: "status-pill is-ready" } : { text: "2,000만원 이하", cls: "status-pill is-ok" },
      sub: "세전 " + won(total) + " · 원천징수 " + won(tax) + " (15.4%)",
      interest: won(interest),
      dividend: won(dividend),
      sum: won(total),
      incomeTax: won(incomeTax),
      localTax: won(localTax),
      tax: won(tax),
      netInterest: won(netInterest),
      netDividend: won(netDividend),
      limit: isOver ? "초과 " + won(over) : "남은 한도 " + won(remain),
      eff: pct1(total > 0 ? tax / total * 100 : 0),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 33. 스트레스 DSR 대출 한도 ---------------- */
  function dsrFactor(rate, n, method) {
    /* 원금 1원당 연 원리금 상환액(첫 1년) */
    var mr = rate / 100 / 12;
    if (method === "equalPrincipal") return 12 / n + mr;
    if (method === "bullet") return mr;
    if (mr <= 0) return 12 / n;
    return mr / (1 - Math.pow(1 + mr, -n)) * 12;
  }

  function calcDsr(f, r) {
    var income = num(f, "income");
    if (income <= 0) return showError(r, "연소득을 입력해 주세요.");
    var existing = Math.max(0, num(f, "existing"));
    var rate = num(f, "rate");
    var years = Math.max(1, Math.round(num(f, "term")) || 30);
    var n = years * 12;
    var method = val(f, "method") || "equal";
    var region = val(f, "region") || "metro";
    var lender = val(f, "lender") || "bank";
    ok(r);

    var stress = region === "metro" ? 3.0 : region === "local" ? 0.75 : 1.5;
    var dsrCap = lender === "nonbank" ? 50 : 40;
    var applyRate = rate + stress;
    var capAmount = income * dsrCap / 100;
    var capacity = capAmount - existing;

    var limit = capacity > 0 ? capacity / dsrFactor(applyRate, n, method) : 0;
    var limitNoStress = capacity > 0 ? capacity / dsrFactor(rate, n, method) : 0;
    var cutAmount = Math.max(0, limitNoStress - limit);

    var rows = loanSchedule(limit, rate / 100 / 12, n, method);
    var interest = 0;
    for (var i = 0; i < rows.length; i++) interest += rows[i].interest;
    var monthly = rows.length ? rows[0].pay : 0;
    var stressMonthly = limit * dsrFactor(applyRate, n, method) / 12;

    var usedAnnual = limit * dsrFactor(rate, n, method) + existing;
    var usedDsr = income > 0 ? usedAnnual / income * 100 : 0;

    var table = '<table><thead><tr><th>금리</th><th>산정금리</th><th>월 상환금</th><th>한도</th></tr></thead><tbody>';
    [rate - 0.5, rate, rate + 0.5, rate + 1].forEach(function (rt) {
      if (rt <= 0) return;
      var ar = rt + stress;
      var lim = capacity > 0 ? capacity / dsrFactor(ar, n, method) : 0;
      var sched = loanSchedule(lim, rt / 100 / 12, n, method);
      table += "<tr><td>" + (Math.round(rt * 100) / 100) + "%</td><td>" + (Math.round(ar * 100) / 100) + "%</td><td>" + fmt(sched.length ? sched[0].pay : 0) + "원</td><td>" + manwon(lim) + "</td></tr>";
    });
    table += "</tbody></table>";

    var note = "연소득 " + won(income) + "의 " + dsrCap + "%인 " + won(capAmount) + "에서 기존 대출 연 원리금 " + won(existing) + "을 빼 " + won(Math.max(0, capacity)) + "을 상환 여력으로 잡았습니다. ";
    note += "스트레스 가산금리 " + (Math.round(stress * 100) / 100) + "%p를 더한 " + (Math.round(applyRate * 100) / 100) + "%로 " + years + "년 " + (method === "equal" ? "원리금균등" : method === "equalPrincipal" ? "원금균등" : "만기일시") + " 상환을 가정했습니다. ";
    if (capacity <= 0) note += "기존 대출 원리금이 DSR 한도를 이미 넘어 신규 대출 여력이 없습니다. ";
    if (region === "local") note += "비수도권 주담대 0.75%p는 2026년 12월 31일까지 유예 적용입니다. ";
    if (region === "other") note += "신용대출은 총 잔액이 1억원을 넘을 때만 스트레스 금리가 붙습니다. 잔액이 1억원 이하면 실제 한도가 이보다 클 수 있습니다. ";
    note += "실제 한도는 LTV, 주담대 한도 상한(수도권·규제지역 6억·4억·2억원), 신용등급에 따라 더 낮아집니다.";

    paint(r, {
      total: fmt(limit),
      sub: "DSR " + dsrCap + "% · 산정금리 " + (Math.round(applyRate * 100) / 100) + "% · " + years + "년",
      stress: "+" + (Math.round(stress * 100) / 100) + "%p",
      applyRate: (Math.round(applyRate * 100) / 100) + "%",
      dsrCap: dsrCap + "% · " + won(capAmount),
      capacity: won(Math.max(0, capacity)),
      monthly: won(monthly),
      stressMonthly: won(stressMonthly),
      interest: won(interest),
      noStress: manwon(limitNoStress),
      cut: manwon(cutAmount) + " (" + pct1(limitNoStress > 0 ? cutAmount / limitNoStress * 100 : 0) + ")",
      usedDsr: pct1(usedDsr),
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 34. 상속세 ---------------- */
  function calcInheritanceTax(f, r) {
    var total = num(f, "total");
    if (total <= 0) return showError(r, "총상속재산을 입력해 주세요.");
    var debt = Math.max(0, num(f, "debt"));
    var spouse = val(f, "spouse") || "yes";
    var spouseAmount = Math.max(0, num(f, "spouseAmount"));
    var children = Math.max(0, Math.round(num(f, "children")) || 0);
    var elderly = Math.max(0, Math.round(num(f, "elderly")) || 0);
    var minor = Math.max(0, Math.round(num(f, "minor")) || 0);
    var minorAge = Math.max(0, Math.round(num(f, "minorAge")) || 0);
    var financial = Math.max(0, num(f, "financial"));
    showWhen(f, [spouse, String(minor)]);
    ok(r);

    var base = Math.max(0, total - debt);
    var minorYears = Math.max(0, 19 - minorAge);
    var personal = children * 50000000 + elderly * 50000000 + minor * 10000000 * minorYears;
    var basicSum = 200000000 + personal;
    var basic = Math.max(500000000, basicSum);
    var useBasic = basicSum >= 500000000;
    var basicLabel = useBasic ? "기초 2억 + 인적 " + manwon(personal) : "일괄공제 5억원";

    var spouseDed = 0;
    if (spouse === "yes") {
      spouseDed = spouseAmount >= 500000000 ? Math.min(spouseAmount, 3000000000) : 500000000;
      spouseDed = Math.min(spouseDed, base);
    }
    var finDed = 0;
    if (financial > 20000000) finDed = Math.min(200000000, Math.max(financial * 0.2, 20000000));
    else finDed = financial;

    var dedTotal = Math.min(base, basic + spouseDed + finDed);
    var taxBase = Math.max(0, base - dedTotal);
    var brackets = [
      [100000000, 0.10, 0],
      [500000000, 0.20, 10000000],
      [1000000000, 0.30, 60000000],
      [3000000000, 0.40, 160000000],
      [Infinity, 0.50, 460000000],
    ];
    var tax = 0, ratePct = 0, progressive = 0;
    for (var i = 0; i < brackets.length; i++) {
      if (taxBase <= brackets[i][0]) {
        ratePct = brackets[i][1] * 100;
        progressive = brackets[i][2];
        tax = taxBase * brackets[i][1] - progressive;
        break;
      }
    }
    if (taxBase <= 500000) tax = 0;
    tax = Math.max(0, Math.floor(tax));
    var credit = Math.floor(tax * 0.03);
    var payable = tax - credit;
    var eff = total > 0 ? payable / total * 100 : 0;

    var rows = '<table><thead><tr><th>구분</th><th>금액</th></tr></thead><tbody>';
    rows += "<tr><td>총상속재산</td><td>" + fmt(total) + "원</td></tr>";
    rows += "<tr><td>채무·공과금·장례비</td><td>−" + fmt(debt) + "원</td></tr>";
    rows += "<tr><td>과세가액</td><td>" + fmt(base) + "원</td></tr>";
    rows += "<tr><td>" + basicLabel + "</td><td>−" + fmt(basic) + "원</td></tr>";
    if (spouseDed) rows += "<tr><td>배우자상속공제</td><td>−" + fmt(spouseDed) + "원</td></tr>";
    if (finDed) rows += "<tr><td>금융재산 상속공제</td><td>−" + fmt(finDed) + "원</td></tr>";
    rows += "<tr><td>과세표준</td><td>" + fmt(taxBase) + "원</td></tr>";
    if (taxBase > 0) rows += "<tr><td>산출세액 (" + ratePct + "% − 누진 " + fmt(progressive) + ")</td><td>" + fmt(tax) + "원</td></tr>";
    rows += "<tr><td>신고세액공제 3%</td><td>−" + fmt(credit) + "원</td></tr>";
    rows += "</tbody><tfoot><tr><td>납부할 상속세</td><td>" + fmt(payable) + "원</td></tr></tfoot></table>";

    var note = "과세가액 " + won(base) + "에서 공제 " + won(dedTotal) + "을 빼 과세표준 " + won(taxBase) + "으로 계산했습니다. ";
    note += "자녀 " + children + "명·65세 이상 " + elderly + "명" + (minor ? "·미성년 " + minor + "명(19세까지 " + minorYears + "년)" : "") + "으로 인적공제 " + manwon(personal) + "을 계산했고, 기초공제 2억과 합친 금액과 일괄공제 5억 중 큰 쪽을 택했습니다. ";
    if (spouse === "yes") {
      if (spouseAmount >= 500000000) note += "배우자상속공제는 실제 상속액 " + manwon(spouseAmount) + "을 기준으로 30억 한도 안에서 계산했습니다. ";
      else note += "배우자가 실제로 받은 금액이 5억원 미만이어서 5억원을 공제했습니다. ";
      if (spouseDed >= base && base > 0) note += "공제가 과세가액을 넘어 과세표준이 0원이 되었습니다. ";
    }
    note += "9개월 안에 재산을 분할·신고해야 배우자공제를 받을 수 있고, 신고기한(6개월)을 넘기면 3% 공제가 사라지고 가산세가 붙습니다. 세대생략 할증(30%·미성년 40%)과 가업상속공제는 반영하지 않았습니다.";

    paint(r, {
      total: fmt(payable),
      sub: "과세표준 " + manwon(taxBase) + " · 총재산 대비 " + pct1(eff),
      base: won(base),
      deduction: won(dedTotal),
      basic: useBasic ? basicLabel + " = " + manwon(basic) : basicLabel,
      spouse: spouseDed ? won(spouseDed) : "해당 없음",
      financial: finDed ? won(finDed) : "없음",
      taxBase: won(taxBase),
      tax: won(tax),
      credit: tax ? "−" + won(credit) : "0원",
      rate: taxBase > 0 ? ratePct + "% (누진 " + manwon(progressive) + ")" : "과세표준 0원",
      eff: pct1(eff),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 35. 지역가입자 건강보험료 ---------------- */
  var NHIS_GRADE = [
    [450, 22], [900, 44], [1350, 66], [1800, 97], [2250, 122], [2700, 146], [3150, 171], [3600, 195],
    [4050, 219], [4500, 244], [5020, 268], [5590, 294], [6220, 320], [6930, 344], [7710, 365], [8590, 386],
    [9570, 412], [10700, 439], [11900, 465], [13300, 490], [14800, 516], [16400, 535], [18300, 559], [20400, 586],
    [22700, 611], [25300, 637], [28100, 659], [31300, 681], [34900, 706], [38800, 731], [43200, 757], [48100, 785],
    [53600, 812], [59700, 841], [66500, 881], [74000, 921], [82400, 961], [91800, 1001], [103000, 1041], [114000, 1091],
    [127000, 1141], [142000, 1191], [158000, 1241], [176000, 1291], [196000, 1341], [218000, 1391], [242000, 1451], [270000, 1511],
    [300000, 1571], [330000, 1641], [363000, 1711], [399300, 1781], [439230, 1851], [483153, 1921], [531468, 1991], [584615, 2061],
    [643077, 2131], [707385, 2201], [778124, 2271], [Infinity, 2341]
  ];

  function nhisGrade(manwonValue) {
    for (var i = 0; i < NHIS_GRADE.length; i++) {
      if (manwonValue <= NHIS_GRADE[i][0]) return { grade: i + 1, score: NHIS_GRADE[i][1] };
    }
    return { grade: 60, score: 2341 };
  }

  function calcNhisLocal(f, r) {
    var income = Math.max(0, num(f, "income"));
    var property = Math.max(0, num(f, "property"));
    var deposit = Math.max(0, num(f, "deposit"));
    var rent = Math.max(0, num(f, "rent"));
    if (income <= 0 && property <= 0 && deposit <= 0 && rent <= 0) {
      return showError(r, "소득이나 재산을 하나 이상 입력해 주세요. 둘 다 없으면 최저보험료가 적용됩니다.");
    }
    ok(r);
    var kind = val(f, "kind") || "business";
    var reflect = kind === "wage" ? 0.5 : 1;

    var incomeMonth = income * reflect / 12;
    var incomePremium = Math.floor(incomeMonth * 0.0719 / 10) * 10;
    var propertyBase = Math.max(0, property + (deposit + rent * 40) * 0.3 - 100000000);
    var g = propertyBase > 0 ? nhisGrade(propertyBase / 10000) : { grade: 0, score: 0 };
    var propertyPremium = Math.floor(g.score * 211.5 / 10) * 10;
    var rawHealth = incomePremium + propertyPremium;
    var health = Math.min(Math.max(rawHealth, 20160), 4591740);
    var care = Math.floor(health * 0.9448 / 7.19 / 10) * 10;
    var total = health + care;

    var applied = [];
    if (rawHealth < 20160) applied.push("최저보험료 적용");
    if (rawHealth > 4591740) applied.push("상한 적용");
    if (kind === "wage") applied.push("근로·연금소득 50% 반영");

    var compareText = incomeMonth > 0
      ? won(Math.floor(incomeMonth * 0.040674 / 10) * 10) + " (같은 소득 기준)"
      : "소득 없음 · 비교 불가";

    var note = "2026년 건강보험료율 7.19%, 장기요양보험료율 0.9448%, 재산 부과점수당 211.5원으로 계산했습니다. ";
    note += "소득월액 " + won(incomeMonth) + "의 7.19%인 " + won(incomePremium) + "과 재산 " + (g.score ? g.grade + "등급 " + fmt(g.score) + "점 × 211.5원인 " + won(propertyPremium) : "공제 후 0원(재산 보험료 없음)") + "을 더했습니다. ";
    note += "재산세 과세표준과 전월세 평가액에서 1억원을 공제한 뒤 등급을 매기고, 건강보험료는 월 20,160원에서 4,591,740원 사이로 맞춥니다. 장기요양보험료는 건강보험료의 13.14%입니다. ";
    note += "경감(노인·장애인·한부모·농어촌 22% 등)은 반영하지 않았으니 실제 고지액과 다를 수 있습니다.";

    paint(r, {
      total: fmt(total),
      sub: "건강보험료 " + won(health) + " + 장기요양 " + won(care) + " · 연 " + manwon(total * 12),
      incomeMonth: won(incomeMonth) + (kind === "wage" ? " (50% 반영)" : " (100% 반영)"),
      incomePremium: won(incomePremium),
      score: g.score ? fmt(g.score) + "점 (" + g.grade + "등급)" : "0점 (공제 후 재산 없음)",
      propertyPremium: g.score ? won(propertyPremium) : "0원",
      health: won(health),
      care: won(care),
      monthly: won(total),
      annual: won(total * 12),
      compare: compareText,
      applied: applied.length ? applied.join(" · ") : "기본 계산",
      note: note
    });
  }

  /* ---------------- 36. 사장님 인건비·4대보험 총액 ---------------- */
  function calcEmployerCost(f, r) {
    var type = val(f, "type") || "monthly";
    showWhen(f, [type]);
    var wage = 0, holidayPay = 0, holidayHours = 0;
    if (type === "hourly") {
      var pay = num(f, "pay"), hours = num(f, "hours");
      if (pay <= 0 || hours <= 0) return showError(r, "시급과 주 소정근로시간을 입력해 주세요.");
      holidayHours = Math.min(hours, 40) / 40 * 8;
      wage = Math.floor((hours + holidayHours) * pay * 4.345);
      holidayPay = Math.floor(holidayHours * pay * 4.345);
    } else {
      wage = num(f, "monthly");
      if (wage <= 0) return showError(r, "월급을 입력해 주세요.");
    }
    ok(r);

    var family = Math.max(1, Math.min(11, Math.round(num(f, "family")) || 1));
    var size = val(f, "size");
    var stableRate = size === "priority" ? 0.0045 : size === "mid" ? 0.0065 : size === "large" ? 0.0085 : 0.0025;
    var sanRate = num(f, "industry");
    var withSeverance = checked(f, "severance");

    /* 국민연금 4.75% (기준소득월액 41만~659만) */
    var rawBase = Math.floor(wage / 1000) * 1000;
    var pensionBase = Math.min(Math.max(rawBase, 410000), 6590000);
    var pension = floor10(pensionBase * 0.0475);
    /* 건강보험 3.595% (보험료액 상·하한) */
    var healthRaw = Math.floor(wage * 0.0719);
    var healthTotal = Math.min(Math.max(healthRaw, 20160), 9183480);
    var health = Math.floor(healthTotal / 2);
    var care = floor10(health * 0.9448 / 7.19);
    var employ = floor10(wage * 0.009);
    var stable = floor10(wage * stableRate);
    var industrial = floor10(wage * sanRate);

    var insurance = pension + health + care + employ + stable + industrial;
    var severance = withSeverance ? Math.floor(wage / 12) : 0;
    var totalCost = wage + insurance + severance;

    var workerParts = salaryParts(wage, 0, family, 0);
    var extraRate = wage > 0 ? (insurance + severance) / wage * 100 : 0;

    var rows = '<table><thead><tr><th>사업주 부담</th><th>요율</th><th>금액</th></tr></thead><tbody>';
    rows += "<tr><td>국민연금</td><td>4.75%</td><td>" + fmt(pension) + "원</td></tr>";
    rows += "<tr><td>건강보험</td><td>3.595%</td><td>" + fmt(health) + "원</td></tr>";
    rows += "<tr><td>장기요양</td><td>건보료의 13.14%</td><td>" + fmt(care) + "원</td></tr>";
    rows += "<tr><td>고용보험 실업급여</td><td>0.9%</td><td>" + fmt(employ) + "원</td></tr>";
    rows += "<tr><td>고용안정·직능</td><td>" + (Math.round(stableRate * 10000) / 100) + "%</td><td>" + fmt(stable) + "원</td></tr>";
    rows += "<tr><td>산재보험</td><td>" + (Math.round(sanRate * 10000) / 100) + "%</td><td>" + fmt(industrial) + "원</td></tr>";
    rows += "</tbody><tfoot><tr><td>사업주 4대보험 합계</td><td>" + pct1(wage > 0 ? insurance / wage * 100 : 0) + "</td><td>" + fmt(insurance) + "원</td></tr>";
    rows += "<tr><td>퇴직금 월 적립</td><td>8.33%</td><td>" + fmt(severance) + "원</td></tr></tfoot></table>";

    var caps = [];
    if (pensionBase !== rawBase) caps.push("국민연금 기준소득월액 " + (pensionBase < rawBase ? "상한(659만원)" : "하한(41만원)") + " 적용");
    if (healthTotal !== healthRaw) caps.push("건강보험료 " + (healthTotal < healthRaw ? "상한" : "하한") + " 적용");

    var note = "월 임금 " + won(wage) + " 기준으로 사업주 4대보험 " + won(insurance) + "과 " + (withSeverance ? "퇴직금 적립 " + won(severance) + "을 더해 " : "퇴직금 적립을 빼고 ") + "월 총 인건비 " + manwon(totalCost) + "을 계산했습니다. ";
    if (type === "hourly") note += "시급제로 주휴 " + (Math.round(holidayHours * 100) / 100) + "시간을 포함해 월 임금을 계산했고, 그중 주휴수당은 " + won(holidayPay) + "입니다. ";
    else note += "월급제는 주휴수당이 월급에 포함된 것으로 봤습니다. ";
    note += "근로자 실수령액은 같은 급여에서 4대보험 근로자 몫과 간이세액표 소득세를 뺀 금액(부양가족 " + family + "명)이라 회사가 추가로 내는 돈과는 다릅니다. ";
    if (caps.length) note += caps.join(", ") + ". ";
    note += "연차수당·상여·임금채권부담금·두루누리 지원은 반영하지 않았습니다.";

    paint(r, {
      total: fmt(totalCost),
      sub: "월급 " + won(wage) + " + 사업주 부담 " + won(insurance + severance) + " (" + pct1(extraRate) + ")",
      wage: won(wage),
      holiday: type === "hourly" ? won(holidayPay) + " (" + (Math.round(holidayHours * 100) / 100) + "시간)" : "월급에 포함",
      insurance: won(insurance),
      severance: withSeverance ? won(severance) : "적립 안 함",
      extra: pct1(extraRate) + " · " + won(insurance + severance),
      net: won(workerParts.net),
      deduction: won(workerParts.deduction),
      annual: won(totalCost * 12),
      annualInsurance: won(insurance * 12),
      annualSeverance: won(severance * 12),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 37. 대출 중도상환수수료 ---------------- */
  var PF_RATES = { "mortgage-fixed": 0.75, "mortgage-var": 0.55, "credit-var": 0.11, "credit-fixed": 0.18, "guarantee-var": 0.54 };

  function calcPrepayFee(f, r) {
    var type = val(f, "type") || "mortgage-fixed";
    if (f.dataset.pfType !== type) {
      f.dataset.pfType = type;
      if (PF_RATES[type] !== undefined && f.elements.rate) f.elements.rate.value = PF_RATES[type];
    }
    var start = D(val(f, "start")), payDate = D(val(f, "pay"));
    if (!start || !payDate) return showError(r, "대출 실행일과 상환 예정일을 모두 입력해 주세요.");
    if (payDate < start) return showError(r, "상환 예정일이 대출 실행일보다 앞설 수 없습니다.");
    var principal = num(f, "principal");
    if (principal <= 0) return showError(r, "대출 원금을 입력해 주세요.");
    var amount = Math.min(Math.max(0, num(f, "amount")), principal);
    if (amount <= 0) return showError(r, "중도상환 금액을 입력해 주세요.");
    var rate = Math.max(0, num(f, "rate"));
    var years = Math.max(1, Math.round(num(f, "term")) || 30);
    ok(r);

    var threeYears = addMonths(start, 36);
    var maturity = addMonths(start, years * 12);
    var feeEnd = threeYears < maturity ? threeYears : maturity;
    var period = dayDiff(start, feeEnd);
    var elapsed = dayDiff(start, payDate);
    var remain = dayDiff(payDate, feeEnd);
    var cap = amount * rate / 100;
    var fee = remain > 0 && period > 0 ? cap * remain / period : 0;
    fee = Math.round(fee / 10) * 10;
    var leftMonths = Math.max(0, remain) / 30.44;

    var subText;
    if (remain <= 0) subText = "부과기간 3년이 지나 수수료가 없습니다";
    else if (remain >= period) subText = "실행 직후 상환 기준 · 부과 상한 " + won(cap);
    else subText = "실행 후 " + fmt(elapsed) + "일 경과 · 잔존일수 " + fmt(remain) + "일 (" + pct1(remain / period * 100) + ")";

    var table = '<table><thead><tr><th>상환 시점</th><th>잔존일수</th><th>수수료</th><th>상한 대비</th></tr></thead><tbody>';
    [6, 12, 18, 24, 30, 36].forEach(function (m) {
      var when = addMonths(start, m);
      var rem = dayDiff(when, feeEnd);
      var amt = rem > 0 && period > 0 ? cap * rem / period : 0;
      var label = m < 12 ? m + "개월" : (m % 12 === 0 ? (m / 12) + "년" : Math.floor(m / 12) + "년 " + (m % 12) + "개월");
      table += "<tr><td>" + label + " 후</td><td>" + fmt(Math.max(0, rem)) + "일</td><td>" + won(Math.round(amt / 10) * 10) + "</td><td>" + pct1(cap > 0 ? amt / cap * 100 : 0) + "</td></tr>";
    });
    table += "</tbody></table>";

    var note = "중도상환금액 " + won(amount) + "의 " + rate + "%인 " + won(cap) + "이 부과 상한이고, 잔존일수 " + fmt(Math.max(0, remain)) + "일 ÷ 부과기간 " + fmt(period) + "일을 곱해 " + won(fee) + "을 계산했습니다. ";
    if (remain <= 0) note += "대출 실행일부터 3년이 지나 중도상환수수료 부과기간이 끝났습니다. 금융소비자보호법은 3년 이내 상환에만 수수료를 받을 수 있게 합니다. ";
    else note += "지금 갚지 않고 " + (Math.round(leftMonths * 10) / 10) + "개월만 더 지나면 수수료가 0원이 됩니다. ";
    note += "대출기간이 3년을 넘어 계산의 분모는 실제 만기가 아니라 3년(" + fmt(period) + "일)입니다. ";
    if (type !== "custom") note += "적용 요율은 2026년 공시된 은행권 예시이고, 은행·상품·약정 시점에 따라 다릅니다. ";
    note += "이미 받은 대출은 약정 당시 요율이 그대로 적용되고, 보금자리론 등 주택금융공사 상품은 0.5% 한도로 따로 계산합니다.";

    paint(r, {
      total: fmt(fee),
      sub: subText,
      amount: won(amount),
      rate: rate + "%",
      elapsed: fmt(elapsed) + "일",
      period: fmt(period) + "일 (3년)",
      remain: fmt(Math.max(0, remain)) + "일",
      cap: won(cap),
      exempt: remain <= 0 ? "부과기간 종료 · 면제" : "부과기간 진행 중",
      left: remain <= 0 ? "이미 3년 경과" : (Math.round(leftMonths * 10) / 10) + "개월",
      balance: won(Math.max(0, principal - amount)),
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 38. 보금자리론·정책 주담대 ---------------- */
  var BJ_BASE = { "10": 5.00, "15": 5.10, "20": 5.15, "30": 5.20, "40": 5.25, "50": 5.30 };

  function bjEqual(P, mr, n) {
    if (mr <= 0) return P / n;
    return P * mr / (1 - Math.pow(1 + mr, -n));
  }

  /* 체증식: 1회차는 이자만, 2회차는 원리금균등의 70%, 이후 매달 같은 금액씩 증가 */
  function bjGraduated(P, mr, n) {
    var equal = bjEqual(P, mr, n);
    var a1 = P * mr;
    var a2 = equal * 0.7;
    var v = 1 / (1 + mr);
    var pvA1 = a1 * v, pvA2 = 0, pvk = 0, k, p;
    for (k = 2; k <= n; k++) {
      p = Math.pow(v, k);
      pvA2 += a2 * p;
      pvk += (k - 2) * p;
    }
    var delta = pvk > 0 ? (P - pvA1 - pvA2) / pvk : 0;
    var bal = P, sumInterest = 0, last = a1;
    for (k = 1; k <= n; k++) {
      var pay = k === 1 ? a1 : a2 + (k - 2) * delta;
      var interest = bal * mr;
      bal -= (pay - interest);
      sumInterest += interest;
      last = pay;
    }
    return { first: a1, second: a2, delta: delta, last: last, interest: sumInterest, equal: equal };
  }

  function calcBogeumjari(f, r) {
    var term = val(f, "term") || "30";
    var product = val(f, "product") || "e";
    var key = term + "/" + product;
    if (f.dataset.bjKey !== key) {
      f.dataset.bjKey = key;
      var baseVal = BJ_BASE[term] + (product === "ut" ? 0.1 : 0);
      if (f.elements.rate) f.elements.rate.value = (Math.round(baseVal * 100) / 100).toFixed(2);
    }
    var house = num(f, "house");
    if (house <= 0) return showError(r, "집값을 입력해 주세요.");
    var loan = num(f, "loan");
    if (loan <= 0) return showError(r, "대출 금액을 입력해 주세요.");
    var income = num(f, "income");
    if (income <= 0) return showError(r, "연소득을 입력해 주세요.");
    if (loan > house) return showError(r, "대출 금액이 집값보다 클 수 없습니다.");
    ok(r);

    var years = Math.max(1, Math.round(Number(term)) || 30);
    var n = years * 12;
    var baseRate = num(f, "rate");
    var prefer = Math.min(1, Math.max(0, num(f, "prefer")));
    var region = val(f, "region") === "yes" ? 0.2 : 0;
    var rate = baseRate + region - prefer;
    if (rate <= 0) rate = 0.1;
    var method = val(f, "method") || "equal";
    var mr = rate / 100 / 12;

    var rows, first, last, interestSum, headline, subExtra;
    if (method === "equalPrincipal") {
      rows = loanSchedule(loan, mr, n, "equalPrincipal");
      first = rows[0].pay;
      last = rows[rows.length - 1].pay;
      interestSum = rows.reduce(function (a, x) { return a + x.interest; }, 0);
      headline = first;
      subExtra = "첫 달이 가장 많고 매달 줄어듭니다";
    } else if (method === "graduated") {
      var g = bjGraduated(loan, mr, n);
      first = g.first;
      last = g.last;
      interestSum = g.interest;
      headline = g.second;
      subExtra = "1회차 " + won(g.first) + "(이자만) · 매달 " + fmt(g.delta) + "원씩 증가";
    } else {
      rows = loanSchedule(loan, mr, n, "equal");
      first = rows[0].pay;
      last = first;
      interestSum = rows.reduce(function (a, x) { return a + x.interest; }, 0);
      headline = first;
      subExtra = "매달 같은 금액";
    }

    var capLtv = house * 0.70;
    var monthlyCap = income * 0.6 / 12;
    var capDti = mr > 0 ? monthlyCap * (1 - Math.pow(1 + mr, -n)) / mr : monthlyCap * n;
    var capProduct = 360000000;
    var capMin = Math.min(capProduct, capLtv, capDti);

    var table = '<table><thead><tr><th>상환방식</th><th>첫 달</th><th>마지막 달</th><th>총 이자</th></tr></thead><tbody>';
    [["원리금균등", loanSchedule(loan, mr, n, "equal")], ["원금균등", loanSchedule(loan, mr, n, "equalPrincipal")]].forEach(function (pair) {
      var sh = pair[1];
      table += "<tr><td>" + pair[0] + "</td><td>" + fmt(sh[0].pay) + "원</td><td>" + fmt(sh[sh.length - 1].pay) + "원</td><td>" + manwon(sh.reduce(function (a, x) { return a + x.interest; }, 0)) + "</td></tr>";
    });
    var gg = bjGraduated(loan, mr, n);
    table += "<tr><td>체증식</td><td>" + fmt(gg.second) + "원</td><td>" + fmt(gg.last) + "원</td><td>" + manwon(gg.interest) + "</td></tr>";
    table += "</tbody></table>";

    var methodName = method === "equalPrincipal" ? "원금균등(체감식)" : method === "graduated" ? "체증식" : "원리금균등";
    var note = "기본금리 " + (Math.round(baseRate * 100) / 100) + "%" + (region ? " + 규제지역 0.20%p" : "") + (prefer > 0 ? " − 우대 " + prefer + "%p" : "") + "로 적용금리 " + (Math.round(rate * 100) / 100) + "%를 계산했습니다. ";
    note += "만기 " + years + "년 " + methodName + " 기준으로 첫 달 " + won(first) + ", 마지막 달 " + won(last) + ", 총 이자 " + manwon(interestSum) + "입니다. ";
    if (loan > capMin) note += "입력한 대출금 " + manwon(loan) + "이 예상 한도 " + manwon(capMin) + "보다 큽니다. 이 금액대로는 심사를 통과하기 어렵습니다. ";
    else note += "입력한 대출금은 예상 한도 " + manwon(capMin) + " 안에 들어옵니다. ";
    note += "한도는 상품 한도 3.6억원(다자녀 4억·생애최초 4.2억원), LTV 70%, DTI 60% 중 가장 작은 값이고, 생애최초·실수요자는 규제지역에서도 LTV·DTI가 낮아지지 않습니다. ";
    if (method === "graduated") note += "체증식은 만 40세 미만이거나 공사 사전심사를 받은 경우에만 고를 수 있고 50년 만기에는 쓸 수 없습니다. ";
    note += "금리는 매월 공시되고 실행일 금리가 만기까지 고정되며, 중도상환수수료는 0.5%를 한도로 3년간 부과됩니다.";

    paint(r, {
      total: fmt(headline),
      methodBadge: methodName,
      sub: subExtra + " · " + years + "년 · 적용금리 " + (Math.round(rate * 100) / 100) + "%",
      applyRate: (Math.round(rate * 100) / 100) + "%",
      rateParts: (Math.round(baseRate * 100) / 100) + "%" + (region ? " + " + region + "%p" : "") + (prefer > 0 ? " − " + prefer + "%p" : ""),
      first: won(first),
      last: won(last),
      interest: won(interestSum),
      totalPay: won(loan + interestSum),
      capProduct: manwon(capProduct) + " (일반)",
      capLtv: manwon(capLtv) + " (집값의 70%)",
      capDti: manwon(capDti) + " (연소득의 60%)",
      capMin: manwon(capMin),
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 39. 경조휴가·법정 가족휴가 ---------------- */
  var FL_EVENTS = {
    "spouse-birth": { legal: 20, legalPaid: 20, company: 3, label: "배우자 출산전후휴가", split: "3회 분할 가능", law: "남녀고용평등법 제18조의2" },
    "own-birth": { legal: 90, legalPaid: 90, company: 0, label: "출산전후휴가", split: "분할 불가 (출산 후 45일 이상 확보)", law: "근로기준법 제74조" },
    "own-loss": { legal: 10, legalPaid: 10, company: 0, label: "유산·사산휴가", split: "분할 규정 없음", law: "근로기준법 제74조 제3항" },
    "spouse-loss": { legal: 5, legalPaid: 3, company: 3, label: "배우자 유산·사산휴가", split: "분할 규정 없음", law: "남녀고용평등법 제18조의4" },
    "infertility": { legal: 6, legalPaid: 4, company: 0, label: "난임치료휴가", split: "연 6일 내, 일 단위", law: "남녀고용평등법 제18조의3" },
    "family-care": { legal: 10, legalPaid: 0, company: 0, label: "가족돌봄휴가", split: "일 단위 (연 10일)", law: "남녀고용평등법 제22조의2" },
    "own-marriage": { legal: 0, legalPaid: 0, company: 5, label: "법정 휴가 없음", split: "회사 규정에 따름", law: "취업규칙" },
    "child-marriage": { legal: 0, legalPaid: 0, company: 1, label: "법정 휴가 없음", split: "회사 규정에 따름", law: "취업규칙" },
    "parent-death": { legal: 0, legalPaid: 0, company: 5, label: "법정 휴가 없음", split: "회사 규정에 따름", law: "취업규칙" },
    "spouse-death": { legal: 0, legalPaid: 0, company: 5, label: "법정 휴가 없음", split: "회사 규정에 따름", law: "취업규칙" },
    "child-death": { legal: 0, legalPaid: 0, company: 3, label: "법정 휴가 없음", split: "회사 규정에 따름", law: "취업규칙" },
    "sibling-death": { legal: 0, legalPaid: 0, company: 3, label: "법정 휴가 없음", split: "회사 규정에 따름", law: "취업규칙" },
    "grand-death": { legal: 0, legalPaid: 0, company: 2, label: "법정 휴가 없음", split: "회사 규정에 따름", law: "취업규칙" }
  };

  function flIsWork(d, weekly) {
    var w = d.getDay();
    if (weekly === 6) return w !== 0;
    return w !== 0 && w !== 6;
  }

  function calcFamilyLeave(f, r) {
    var ev = val(f, "event") || "spouse-birth";
    var data = FL_EVENTS[ev] || FL_EVENTS["spouse-birth"];
    showWhen(f, [ev]);
    if (f.dataset.flEvent !== ev) {
      f.dataset.flEvent = ev;
      if (f.elements.company) f.elements.company.value = String(data.company);
    }
    var start = D(val(f, "start"));
    if (!start) return showError(r, "휴가 시작일을 입력해 주세요.");
    ok(r);

    var legal = data.legal, legalPaid = data.legalPaid;
    if (ev === "own-loss") {
      legal = Math.max(10, Math.round(num(f, "week")) || 10);
      legalPaid = legal;
    }
    var company = Math.max(0, num(f, "company"));
    var companyPaid = val(f, "pay") === "paid" ? company : 0;
    var applied = Math.max(legal, company);
    var paid = Math.min(applied, Math.max(legalPaid, companyPaid));
    var unpaid = Math.max(0, applied - paid);
    var weekly = Number(val(f, "weekly")) === 6 ? 6 : 5;
    var mode = val(f, "count") || "calendar";

    var ret = new Date(start.getTime());
    var workdays = 0, guard = 0;
    if (mode === "workday") {
      var counted = 0;
      while (counted < applied && guard < 400) {
        if (flIsWork(ret, weekly)) counted++;
        if (counted < applied) ret.setDate(ret.getDate() + 1);
        guard++;
      }
      ret.setDate(ret.getDate() + 1);
      workdays = applied;
    } else {
      var scan = new Date(start.getTime());
      for (var i = 0; i < applied; i++) {
        if (flIsWork(scan, weekly)) workdays++;
        scan.setDate(scan.getDate() + 1);
      }
      ret.setDate(ret.getDate() + applied);
    }
    var returnY = ret.getFullYear(), returnM = ret.getMonth() + 1, returnD = ret.getDate();

    var table = '<table><thead><tr><th>법정 가족휴가</th><th>기간</th><th>유급</th></tr></thead><tbody>';
    table += "<tr><td>배우자 출산전후휴가</td><td>20일</td><td>전부</td></tr>";
    table += "<tr><td>출산전후휴가</td><td>90일(다태아 120일)</td><td>전부</td></tr>";
    table += "<tr><td>유산·사산휴가</td><td>10~90일</td><td>전부</td></tr>";
    table += "<tr><td>배우자 유산·사산휴가</td><td>5일</td><td>최초 3일</td></tr>";
    table += "<tr><td>난임치료휴가</td><td>연 6일</td><td>최초 4일</td></tr>";
    table += "<tr><td>가족돌봄휴가</td><td>연 10일</td><td>무급</td></tr>";
    table += "<tr><td>가족돌봄휴직</td><td>연 90일</td><td>무급</td></tr>";
    table += "</tbody></table>";

    var note = data.label + (legal > 0 ? " " + legal + "일(유급 " + legalPaid + "일)이 법으로 보장됩니다" : "은 법정 휴가가 없고 취업규칙·단체협약으로 정합니다") + ". ";
    if (legal > 0 && company > legal) note += "회사 경조휴가가 " + company + "일로 법정보다 길어 회사 규정을 따릅니다. ";
    else if (legal > 0) note += "회사 규정이 " + company + "일이어도 법정 " + legal + "일보다 적게 줄 수 없어 " + legal + "일을 기준으로 계산했습니다. ";
    else note += "법정 휴가가 없으므로 회사 규정 " + company + "일이 전부입니다. ";
    note += mode === "workday" ? "주말을 빼고 근무일 " + applied + "일을 세어 복귀일을 잡았습니다. " : "달력일 " + applied + "일로 계산해 그중 근무일이 " + workdays + "일입니다. ";
    note += "공휴일은 따로 빼지 않았으니, 설·추석처럼 긴 연휴가 끼면 근무일은 더 적어집니다. ";
    if (ev === "spouse-birth") note += "배우자 출산전후휴가는 출산예정일 50일 전부터 출산 후 120일 안에 써야 하고, 3회 나눠 쓸 수 있습니다. 근로제공 의무가 없는 휴일은 일수에 넣지 않는 것이 고용노동부 해석입니다. ";
    if (ev === "own-loss") note += "유산·사산휴가는 임신 주수에 따라 15주 이내 10일, 16~21주 30일, 22~27주 60일, 28주 이상 90일입니다. ";
    if (ev === "spouse-loss") note += "2026년 9월 18일 신설된 휴가로, 배우자가 유산·사산한 날부터 20일 안에 청구해야 합니다. ";
    if (ev === "infertility") note += "2026년 11월 27일부터 최초 4일이 유급입니다(그 전에는 2일). ";
    if (ev === "family-care") note += "무급이 원칙이고, 회사와 합의하면 유급으로 쓸 수 있습니다. 가족돌봄휴직 90일에 포함됩니다. ";
    note += "회사 취업규칙의 실제 일수·유급 여부와 인사팀 기준을 함께 확인하세요.";

    paint(r, {
      total: fmt(applied),
      badge: unpaid > 0 ? "유급 " + paid + "일 · 무급 " + unpaid + "일" : "전부 유급",
      sub: data.label + " · " + data.law,
      legal: legal > 0 ? legal + "일 (유급 " + legalPaid + "일)" : "없음 (법정 휴가 아님)",
      company: company + "일 (" + (companyPaid > 0 ? "유급" : "무급") + ")",
      applied: applied + "일",
      paid: paid + "일",
      unpaid: unpaid + "일",
      split: data.split,
      startDate: start.getFullYear() + "-" + pad(start.getMonth() + 1) + "-" + pad(start.getDate()),
      returnDate: returnY + "-" + pad(returnM) + "-" + pad(returnD),
      weekend: mode === "workday" ? "근무일 기준 (주말 제외)" : "달력일 기준 (주말 포함)",
      workdays: workdays + "일 (주 " + weekly + "일 근무)",
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 40. 퇴직연금 수령 비교 ---------------- */
  var BASIC_BRACKETS = [
    [14000000, 0.06, 0], [50000000, 0.15, 1260000], [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000], [300000000, 0.38, 19940000], [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000], [Infinity, 0.45, 65940000]
  ];

  function severanceYearsDeduction(y) {
    if (y <= 5) return 1000000 * y;
    if (y <= 10) return 5000000 + 2000000 * (y - 5);
    if (y <= 20) return 15000000 + 2500000 * (y - 10);
    return 40000000 + 3000000 * (y - 20);
  }

  function severanceConvDeduction(v) {
    if (v <= 8000000) return v;
    if (v <= 70000000) return 8000000 + (v - 8000000) * 0.6;
    if (v <= 100000000) return 45200000 + (v - 70000000) * 0.55;
    if (v <= 300000000) return 61700000 + (v - 100000000) * 0.45;
    return 151700000 + (v - 300000000) * 0.35;
  }

  function severanceTaxParts(pay, years) {
    var ded = Math.min(pay, severanceYearsDeduction(years));
    var conv = (pay - ded) * 12 / years;
    var convDed = severanceConvDeduction(conv);
    var base = Math.max(0, conv - convDed);
    var rate = 0, prog = 0, tax = 0;
    for (var i = 0; i < BASIC_BRACKETS.length; i++) {
      if (base <= BASIC_BRACKETS[i][0]) {
        rate = BASIC_BRACKETS[i][1];
        prog = BASIC_BRACKETS[i][2];
        tax = Math.max(0, base * rate - prog);
        break;
      }
    }
    var outTax = Math.floor(Math.round(tax) / 12 * years);
    var local = Math.floor(outTax * 0.1);
    return { ded: ded, conv: conv, convDed: convDed, base: base, rate: rate, convTax: tax, tax: outTax, local: local, total: outTax + local };
  }

  function calcPensionPayout(f, r) {
    var pay = num(f, "pay");
    if (pay <= 0) return showError(r, "퇴직급여를 입력해 주세요.");
    var years = Math.max(1, Math.round(num(f, "years")) || 1);
    var period = Math.max(1, Math.round(num(f, "period")) || 20);
    var age = Math.round(num(f, "age")) || 60;
    var extra = Math.max(0, num(f, "extra"));
    var life = checked(f, "life");
    ok(r);

    var st = severanceTaxParts(pay, years);

    var limitSum = 0;
    for (var y = 1; y <= period; y++) limitSum += y <= 10 ? 7 : y <= 20 ? 6 : 5;
    var avgRate = limitSum / (period * 10);
    var annTax = Math.round(st.tax * avgRate);
    var annLocal = Math.floor(annTax * 0.1);
    var annTotal = annTax + annLocal;

    var extraRate = life ? 3.3 : age < 70 ? 5.5 : age < 80 ? 4.4 : 3.3;
    var extraLump = Math.floor(extra * 0.165);
    var extraAnn = Math.floor(extra * extraRate / 100);

    var lumpTotal = st.total + extraLump;
    var annuityTotal = annTotal + extraAnn;
    var saving = lumpTotal - annuityTotal;
    var perYear = pay / period;
    var limitYear1 = pay * 1.2 / 10;

    var table = '<table><thead><tr><th>수령연차</th><th>부담률</th><th>연간 수령액</th><th>구간 세금</th></tr></thead><tbody>';
    [
      [1, Math.min(10, period), 0.7, "1~10년차"],
      [11, Math.min(20, period), 0.6, "11~20년차"],
      [21, period, 0.5, "21년차~"]
    ].forEach(function (band) {
      if (band[1] < band[0]) return;
      var cnt = band[1] - band[0] + 1;
      var amt = perYear * cnt;
      var tax = Math.floor(st.tax * band[2] * cnt / period);
      table += "<tr><td>" + band[3] + "</td><td>" + Math.round(band[2] * 100) + "%</td><td>" + manwon(amt) + "</td><td>" + won(tax) + "</td></tr>";
    });
    table += "</tbody></table>";

    var note = "퇴직급여 " + won(pay) + "·근속 " + years + "년이면 일시금 퇴직소득세는 " + won(st.tax) + ", 지방소득세 " + won(st.local) + "을 더해 " + won(st.total) + "입니다(환산급여 " + manwon(st.conv) + ", 환산급여공제 " + manwon(st.convDed) + ", 과세표준 " + manwon(st.base) + "). ";
    note += period + "년에 나눠 받으면 수령연차별 부담률(70·60·50%)이 평균 " + pct1(avgRate * 100) + "로 적용돼 " + won(annTotal) + "만 냅니다. ";
    if (extra > 0) note += "개인납입금·운용수익 " + won(extra) + "은 일시금이면 기타소득세 16.5%인 " + won(extraLump) + ", 연금이면 " + extraRate + "%인 " + won(extraAnn) + "입니다. ";
    note += "연금 수령은 만 55세 이후 개시 신청, 가입 5년 경과, 연금수령한도(평가액 ÷ (11 − 연차) × 120%) 안 인출이 조건이고, 연금소득 합계가 연 1,500만원을 넘으면 종합과세됩니다. ";
    note += "한도를 넘기거나 55세 전에 해지하면 연금외 수령이 되어 퇴직소득세 전액이 부과됩니다.";

    paint(r, {
      total: fmt(saving),
      sub: "일시금 " + manwon(lumpTotal) + " vs 연금 " + manwon(annuityTotal) + " · " + period + "년 수령",
      lumpTax: won(st.tax + st.local) + " (소득세 " + won(st.tax) + ")",
      annuityTax: won(annTotal) + " (소득세 " + won(annTax) + ")",
      avgRate: pct1(avgRate * 100) + " 부담 · " + pct1((1 - avgRate) * 100) + " 감면",
      extraLump: extra > 0 ? won(extraLump) + " (16.5%)" : "해당 없음",
      extraAnnuity: extra > 0 ? won(extraAnn) + " (" + extraRate + "%)" : "해당 없음",
      lumpTotal: won(lumpTotal),
      annuityTotal: won(annuityTotal),
      perYear: won(perYear) + " × " + period + "년",
      perMonth: won(perYear / 12),
      limit: manwon(limitYear1) + " (1년차)",
      netAnnuity: won(pay + extra - annuityTotal),
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 41. 근로장려금 ---------------- */
  var EITC_TABLE = {
    "2026": {
      single: { label: "단독가구", max: 1650000, limit: 22000000, flat: [4000000, 9000000] },
      one: { label: "홑벌이 가구", max: 2850000, limit: 32000000, flat: [7000000, 14000000] },
      dual: { label: "맞벌이 가구", max: 3300000, limit: 44000000, flat: [8000000, 17000000] }
    },
    "2027": {
      single: { label: "단독가구", max: 1800000, limit: 26000000, flat: [4000000, 9000000] },
      one: { label: "홑벌이 가구", max: 3100000, limit: 37000000, flat: [7000000, 14000000] },
      dual: { label: "맞벌이 가구", max: 3600000, limit: 52000000, flat: [8000000, 18000000] }
    }
  };

  function calcEitc(f, r) {
    var year = val(f, "year") === "2027" ? "2027" : "2026";
    var houseKey = val(f, "house") || "single";
    var t = EITC_TABLE[year][houseKey] || EITC_TABLE[year].single;
    var income = Math.max(0, num(f, "income"));
    var asset = Math.max(0, num(f, "asset"));
    if (income <= 0) return showError(r, "총급여액 등을 입력해 주세요.");
    ok(r);

    var zone, zoneText, raw, formula;
    if (income < t.flat[0]) {
      zone = "점증 구간";
      zoneText = zone + " (" + manwon(t.flat[0]) + " 미만)";
      raw = income * t.max / t.flat[0];
      formula = "총급여액 등 × " + fmt(t.max) + " ÷ " + fmt(t.flat[0]);
    } else if (income <= t.flat[1]) {
      zone = "평탄 구간";
      zoneText = zone + " (" + manwon(t.flat[0]) + "~" + manwon(t.flat[1]) + ")";
      raw = t.max;
      formula = "최대 지급액 " + won(t.max);
    } else {
      zone = "점감 구간";
      zoneText = zone + " (" + manwon(t.flat[1]) + "~" + manwon(t.limit) + ")";
      raw = t.max - (income - t.flat[1]) * t.max / (t.limit - t.flat[1]);
      formula = manwon(t.max) + " − (총급여액 등 − " + manwon(t.flat[1]) + ") × " + fmt(t.max) + " ÷ " + fmt(t.limit - t.flat[1]);
    }
    var beforeCut = Math.max(0, Math.round(raw / 1000) * 1000);

    var eligible = true, reason = "";
    if (income >= t.limit) { eligible = false; reason = "총소득 기준 초과"; }
    else if (asset >= 240000000) { eligible = false; reason = "재산 2억 4,000만원 이상"; }

    var assetText, pay = 0;
    if (asset >= 240000000) {
      assetText = "2억 4,000만원 이상 · 지급 대상 아님";
    } else if (asset >= 170000000) {
      assetText = "1억 7,000만원 이상 · 산정액 50% 지급";
    } else {
      assetText = "2억 4,000만원 미만 · 전액 지급";
    }
    if (eligible) {
      var annual = Math.max(beforeCut, 30000);
      pay = asset >= 170000000 ? annual * 0.5 : annual;
      pay = Math.round(pay / 10) * 10;
    }

    var table = '<table><thead><tr><th>' + year + '년 귀속 기준</th><th>소득 기준</th><th>최대 지급액</th></tr></thead><tbody>';
    ["single", "one", "dual"].forEach(function (k) {
      var row = EITC_TABLE[year][k];
      table += '<tr><td>' + row.label + '</td><td>' + manwon(row.limit) + ' 미만</td><td>' + manwon(row.max) + '</td></tr>';
    });
    table += '</tbody></table>';

    var schedule = year === "2026" ? "2027년 5~6월 정기신청 → 9월 지급" : "2028년 5~6월 정기신청 → 9월 지급";
    var note = zoneText + "에 해당해 산정액이 " + won(beforeCut) + "입니다. ";
    if (!eligible) {
      note += "다만 " + reason + "으로 지급 대상이 아닙니다. 가구 유형이나 금액을 다시 확인해 보세요. ";
    } else {
      if (beforeCut > 0 && beforeCut < 30000) note += "산정액이 3만원에 못 미쳐 최소지급액 3만원을 적용했습니다. ";
      if (asset >= 170000000) note += "재산이 1억 7,000만원 이상이라 산정액의 50%만 지급합니다(부채는 차감하지 않음). ";
      note += "근로소득만 있는 가구는 3월·9월 반기신청으로 35%를 먼저 받을 수 있고, 총액은 같습니다. ";
    }
    note += year === "2026" ? "2026년 귀속분은 현행 기준(최대 165·285·330만원)이며, 2027년 귀속분부터 최대 180·310·360만원으로 오릅니다." : "2027년 귀속분은 2026년 12월 국회를 통과한 개정 기준입니다. 점증·점감 구간의 세부 산식은 시행령 산정표 개정으로 확정됩니다.";

    paint(r, {
      total: fmt(pay),
      sub: eligible ? t.label + " 예상 지급액 · 세전" : "지급 대상 아님",
      eligible: eligible ? "대상" : "대상 아님 · " + reason,
      house: t.label,
      income: won(income),
      limit: manwon(t.limit) + " 미만",
      max: manwon(t.max),
      zone: zoneText,
      formula: formula,
      beforeCut: won(beforeCut),
      asset: assetText,
      schedule: schedule + " · 반기신청 가능(근로소득만)",
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 42. 종합소득세 ---------------- */
  var IT_BRACKETS = [
    { up: 14000000, rate: 0.06, cut: 0 },
    { up: 50000000, rate: 0.15, cut: 1260000 },
    { up: 88000000, rate: 0.24, cut: 5760000 },
    { up: 150000000, rate: 0.35, cut: 15440000 },
    { up: 300000000, rate: 0.38, cut: 19940000 },
    { up: 500000000, rate: 0.40, cut: 25940000 },
    { up: 1000000000, rate: 0.42, cut: 35940000 },
    { up: Infinity, rate: 0.45, cut: 65940000 }
  ];

  function calcIncomeTax(f, r) {
    var gross = Math.max(0, num(f, "gross"));
    var expense = Math.max(0, num(f, "expense"));
    var family = Math.max(1, Math.round(num(f, "family")) || 1);
    var other = Math.max(0, num(f, "deduct"));
    var creditIn = Math.max(0, num(f, "credit"));
    var paid = Math.max(0, num(f, "paid"));
    if (gross <= 0) return showError(r, "연간 총수입금액을 입력해 주세요.");
    if (expense > gross) return showError(r, "필요경비가 총수입금액보다 클 수 없습니다.");
    ok(r);

    var income = gross - expense;
    var personal = 1500000 * family;
    var deduction = personal + other;
    var base = Math.max(0, income - deduction);
    var b = IT_BRACKETS[IT_BRACKETS.length - 1];
    for (var i = 0; i < IT_BRACKETS.length; i++) {
      if (base <= IT_BRACKETS[i].up) { b = IT_BRACKETS[i]; break; }
    }
    var tax = Math.max(0, Math.floor((base * b.rate - b.cut) / 10 + 1e-7) * 10);
    var credit = Math.min(creditIn, tax);
    var determined = Math.max(0, tax - credit);
    var local = Math.floor(determined * 0.1 / 10 + 1e-7) * 10;
    var total = determined + local;
    var effective = income > 0 ? total / income * 100 : 0;
    var settle = total - paid;

    var table = '<table><thead><tr><th>과세표준 구간</th><th>세율</th><th>금액</th><th>세금</th></tr></thead><tbody>';
    var prev = 0;
    for (var j = 0; j < IT_BRACKETS.length; j++) {
      if (base <= prev) break;
      var cap = Math.min(base, IT_BRACKETS[j].up);
      var part = cap - prev;
      var label = j === 0 ? manwon(IT_BRACKETS[j].up) + ' 이하' : manwon(prev) + '~' + manwon(cap);
      table += '<tr><td>' + label + '</td><td>' + pct1(IT_BRACKETS[j].rate * 100) + '</td><td>' + fmt(part) + '원</td><td>' + won(part * IT_BRACKETS[j].rate) + '</td></tr>';
      prev = cap;
    }
    table += '<tr><td>합계</td><td>' + pct1(b.rate * 100) + '</td><td>' + fmt(base) + '원</td><td>' + won(tax) + '</td></tr>';
    table += '</tbody></table>';

    var note = "과세표준 " + won(base) + "에 " + pct1(b.rate * 100) + "를 곱하고 누진공제 " + won(b.cut) + "를 뺀 산출세액이 " + won(tax) + "입니다. ";
    note += "여기에 지방소득세 10%(" + won(local) + ")가 붙어 총 " + won(total) + "이고, 소득금액 대비 실효세율은 " + pct1(effective) + "입니다. ";
    if (paid > 0) note += "기납부 세액 " + won(paid) + "을 빼면 " + (settle >= 0 ? won(settle) + "을 더 내야 합니다" : won(-settle) + "을 돌려받습니다") + ". ";
    note += "5월 31일까지 신고·납부해야 하며, 세액공제 항목은 증빙이 있어야 인정됩니다.";

    paint(r, {
      total: fmt(total),
      sub: "국세 " + manwon(determined) + " + 지방소득세 " + manwon(local) + " · 실효 " + pct1(effective),
      income: won(income) + " (총수입 − 필요경비)",
      deduction: won(deduction) + " (인적 " + manwon(personal) + " + 기타 " + manwon(other) + ")",
      base: won(base),
      rate: pct1(b.rate * 100) + " · 누진공제 " + won(b.cut),
      tax: won(tax),
      credit: won(credit),
      determined: won(determined),
      local: won(local),
      effective: pct1(effective),
      settle: settle >= 0 ? "추가 납부 " + won(settle) : "환급 " + won(-settle),
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 43. 연차수당 ---------------- */
  function calcAnnualLeavePay(f, r) {
    var mode = val(f, "mode") || "monthly";
    showWhen(f, [mode]);
    var dayHours = num(f, "dayHours") || 8;
    var days = Math.max(0, num(f, "days"));
    var hourly = 0, basis = "", monthlyEq = 0;
    if (mode === "hourly") {
      hourly = Math.max(0, num(f, "hourly"));
      if (hourly <= 0) return showError(r, "통상시급을 입력해 주세요.");
      basis = "시급제 · 통상시급 기준";
      monthlyEq = hourly * 209;
    } else if (mode === "daily") {
      var dailyIn = Math.max(0, num(f, "daily"));
      if (dailyIn <= 0) return showError(r, "1일 임금을 입력해 주세요.");
      if (dayHours <= 0) return showError(r, "1일 소정근로시간을 입력해 주세요.");
      hourly = dailyIn / dayHours;
      basis = "일급제 · 1일 임금 ÷ " + dayHours + "시간";
      monthlyEq = hourly * 209;
    } else {
      var monthly = Math.max(0, num(f, "monthly"));
      var hours = Math.max(1, num(f, "hours") || 209);
      if (monthly <= 0) return showError(r, "월 통상임금을 입력해 주세요.");
      hourly = monthly / hours;
      basis = "월급제 · 월 통상임금 ÷ " + hours + "시간";
      monthlyEq = monthly;
    }
    if (dayHours <= 0) return showError(r, "1일 소정근로시간을 입력해 주세요.");
    if (days <= 0) return showError(r, "미사용 연차 일수를 입력해 주세요.");
    ok(r);

    var dailyWage = hourly * dayHours;
    var total = Math.round(dailyWage * days);

    var table = '<table><thead><tr><th>미사용 연차</th><th>1일 통상임금</th><th>세전 수당</th></tr></thead><tbody>';
    [1, 3, 5, 10, 15, 20, 25].forEach(function (d) {
      table += '<tr><td>' + d + '일</td><td>' + fmt(dailyWage) + '원</td><td>' + fmt(dailyWage * d) + '원</td></tr>';
    });
    table += '</tbody></table>';

    var note = "1일 통상임금은 통상시급 " + fmt(hourly) + "원 × " + dayHours + "시간 = " + won(dailyWage) + "이고, 여기에 미사용 " + days + "일을 곱했습니다. ";
    note += "월급을 30으로 나누는 방식보다 대개 많게 나옵니다. 취업규칙이 평균임금으로 지급하도록 정했다면 실제 정산액은 달라질 수 있습니다. ";
    note += "연차수당은 근로소득으로 과세되고 4대보험료 산정에도 들어가므로, 위 금액은 세전입니다.";

    paint(r, {
      total: fmt(total),
      sub: "1일 " + won(dailyWage) + " × " + days + "일 · 세전",
      daily: won(dailyWage),
      hourly: won(hourly),
      basis: basis,
      dayHours: dayHours + "시간",
      days: days + "일",
      ratio: pct1(dailyWage / (monthlyEq > 0 ? monthlyEq : 1) * 100) + " (월 통상임금 대비)",
      monthly: won(monthlyEq),
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 44. 청년도약계좌 ---------------- */
  var YS_MATCH = {
    s2400: { label: "총급여 2,400만원 이하", base: 0.060, cap: 400000, extra: 0.030 },
    s3600: { label: "총급여 3,600만원 이하", base: 0.046, cap: 500000, extra: 0.030 },
    s4800: { label: "총급여 4,800만원 이하", base: 0.037, cap: 600000, extra: 0.030 },
    s6000: { label: "총급여 6,000만원 이하", base: 0.030, cap: 700000, extra: 0 },
    none: { label: "총급여 7,500만원 이하(기여금 없음)", base: 0, cap: 700000, extra: 0 }
  };

  function ysContribution(dep, m) {
    if (!m.base) return 0;
    var first = Math.min(dep, m.cap);
    var extra = Math.max(0, dep - m.cap);
    return Math.round(first * m.base + extra * m.extra);
  }

  function ysSimulate(deposit, rate1, rate2, months, m, cap) {
    var bal = 0, principal = 0, gov = 0;
    var r1 = rate1 / 100 / 12, r2 = rate2 / 100 / 12;
    for (var i = 0; i < months; i++) {
      var dep = Math.min(deposit, cap);
      var c = ysContribution(dep, m);
      bal = bal * (1 + (i < 36 ? r1 : r2)) + dep + c;
      principal += dep;
      gov += c;
    }
    return { total: bal, principal: principal, gov: gov, interest: bal - principal - gov };
  }

  function calcYouthSavings(f, r) {
    var depositIn = Math.max(0, num(f, "deposit"));
    var key = val(f, "income") || "s2400";
    var m = YS_MATCH[key] || YS_MATCH.s2400;
    var rate = Math.max(0, num(f, "rate"));
    if (depositIn <= 0) return showError(r, "월 납입액을 입력해 주세요.");
    if (rate <= 0) return showError(r, "적용 연이율을 입력해 주세요.");
    ok(r);

    var deposit = Math.min(depositIn, 700000);
    var sim = ysSimulate(deposit, rate, rate, 60, m, 700000);
    var cutRate = Math.max(0, rate - 1.5);
    var simCut = ysSimulate(deposit, rate, cutRate, 60, m, 700000);
    var futureNormal = ysSimulate(Math.min(deposit, 500000), rate, rate, 36, { base: 0.06, cap: 500000, extra: 0 }, 500000);
    var futurePrime = ysSimulate(Math.min(deposit, 500000), rate, rate, 36, { base: 0.12, cap: 500000, extra: 0 }, 500000);

    var monthlyGov = ysContribution(deposit, m);
    var taxSave = sim.interest * 0.154;
    var returnRate = sim.principal > 0 ? (sim.total - sim.principal) / sim.principal / 5 * 100 : 0;

    var matchText = m.base ? pct1(m.base * 100) + " (월 " + manwon(m.cap) + "까지)" + (m.extra ? " + 초과분 " + pct1(m.extra * 100) : "") : "기여금 없음 · 비과세만";

    var table = '<table><thead><tr><th>상품</th><th>기간</th><th>기여금 합계</th><th>만기 수령액</th></tr></thead><tbody>';
    table += '<tr><td>청년도약계좌</td><td>5년</td><td>' + won(sim.gov) + '</td><td>' + won(sim.total) + '</td></tr>';
    table += '<tr><td>청년미래적금 일반형 6%</td><td>3년</td><td>' + won(futureNormal.gov) + '</td><td>' + won(futureNormal.total) + '</td></tr>';
    table += '<tr><td>청년미래적금 우대형 12%</td><td>3년</td><td>' + won(futurePrime.gov) + '</td><td>' + won(futurePrime.total) + '</td></tr>';
    table += '</tbody></table>';

    var note = "월 " + won(deposit) + "씩 60개월 넣으면 원금 " + won(sim.principal) + ", 정부기여금 " + won(sim.gov) + ", 비과세 이자 " + won(sim.interest) + "를 더해 " + won(sim.total) + "입니다. ";
    note += "일반 적금이라면 이자에 15.4%를 냈을 " + won(taxSave) + "만큼 유리합니다. ";
    if (depositIn > 700000) note += "월 납입 한도가 70만원이라 초과분 " + won(depositIn - 700000) + "은 계산에서 뺐습니다. ";
    if (rate > 1.5) note += "가입 3년이 지나 기본금리가 1.5%p 내려가면 만기 수령액은 " + won(simCut.total) + "으로 줄어듭니다. ";
    note += "청년도약계좌는 2025년 12월 31일로 신규 가입이 끝났고, 지금은 후속 상품인 청년미래적금(3년·월 50만원)을 씁니다. 중도해지하면 기여금은 환수되고 비과세도 사라집니다.";

    paint(r, {
      total: fmt(sim.total),
      sub: "원금 " + manwon(sim.principal) + " + 기여금 " + manwon(sim.gov) + " + 이자 " + manwon(sim.interest),
      principal: won(sim.principal),
      gov: won(sim.gov) + " (5년)",
      interest: won(sim.interest),
      monthlyGov: won(monthlyGov) + " × 60개월",
      matching: matchText,
      taxSave: won(taxSave) + " (15.4% 기준)",
      returnRate: pct1(returnRate) + " (연)",
      afterCut: rate > 1.5 ? won(simCut.total) + " (4~5년 " + pct1(cutRate) + ")" : "해당 없음",
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 45. 자동차세 연납 할인 ---------------- */
  function calcCarTaxAnnual(f, r) {
    var kind = val(f, "kind");
    showWhen(f, [kind]);
    var cc = num(f, "cc"), model = num(f, "model");
    if (kind !== "ev" && cc <= 0) return showError(r, "배기량을 입력해 주세요.");
    if (model <= 0) return showError(r, "연식을 입력해 주세요.");
    var year = Math.round(num(f, "base")) === 2026 ? 2026 : 2027;
    var age = Math.max(0, year - model);
    ok(r);

    var base, rateText;
    if (kind === "ev") {
      base = 100000;
      rateText = "1대당 10만원 정액";
    } else {
      var perCc = cc <= 1000 ? 80 : (cc <= 1600 ? 140 : 200);
      base = Math.round(cc) * perCc;
      rateText = "cc당 " + fmt(perCc) + "원";
    }
    var years = Math.min(12, Math.floor(age));
    var reliefRate = (kind !== "ev" && years >= 3) ? Math.min(0.5, (years - 2) * 0.05) : 0;
    var relief = floor10(base * reliefRate);
    var main = base - relief;
    var edu = floor10(main * 0.3);
    var annual = main + edu;

    /* 공제 산식은 자동차세 본세에 적용하고, 지방교육세는 줄어든 본세의 30%로 다시 계산합니다. */
    var half = Math.floor(main / 2);
    var secondAnnual = half + floor10(half * 0.3);
    var opts = [
      { key: "plain", label: "연납 안 함 (6월·12월)", short: "연납 안 함", ded: -1, when: "—", rate: "—" },
      { key: "jan", label: "1월 연납", short: "1월 (4.58%)", ded: floor10(main * 334 / 365 * 0.05), when: "2~12월", rate: "4.58%" },
      { key: "mar", label: "3월 연납", short: "3월 (3.77%)", ded: floor10(main * 275 / 365 * 0.05), when: "4~12월", rate: "3.77%" },
      { key: "jun", label: "6월 연납 (2기분)", short: "6월 (2.5%)", ded: floor10(half * 0.05), when: "7~12월", rate: "2.50%" },
      { key: "sep", label: "9월 연납 (2기분)", short: "9월 (1.25%)", ded: floor10(half * 92 / 184 * 0.05), when: "10~12월", rate: "1.25%" }
    ];
    opts.forEach(function (o) {
      if (o.ded < 0) {
        o.paid = annual; o.prepay = annual; o.save = 0; o.share = 0;
        return;
      }
      var nm = main - o.ded, ne = floor10(nm * 0.3);
      o.totalPay = nm + ne;
      o.paid = o.totalPay;
      var pm = half - o.ded, pe = floor10(pm * 0.3);
      o.prepay = (o.key === "jun" || o.key === "sep") ? pm + pe : nm + ne;
      o.save = annual - o.totalPay;
      o.share = annual > 0 ? o.save / annual * 100 : 0;
    });

    var rows = '<table><thead><tr><th>연납 시기</th><th>공제액</th><th>미리 내는 돈</th><th>1년 합계</th></tr></thead><tbody>';
    opts.forEach(function (o) {
      rows += "<tr><td>" + o.short + "</td><td>" + (o.ded < 0 ? "—" : fmt(o.ded)) + "</td><td>" + (o.ded < 0 ? "—" : fmt(o.prepay)) + "</td><td>" + fmt(o.paid) + "</td></tr>";
    });
    rows += "</tbody></table>";

    var best = opts[1];
    var note = "";
    if (kind === "ev") note += "전기·수소 승용차는 1대당 정액(비영업용 10만원)으로 매기고 차령 경감은 없습니다. ";
    else if (years < 3) note += "차령이 3년 미만이라 경감이 없습니다. ";
    if (annual <= 100000) note += "연세액이 10만원 이하라 6월에 전액이 부과됩니다. ";
    note += "1월에 연납하면 공제 " + won(best.ded) + "을 포함해 1년에 " + won(annual - best.paid) + "을 아껴 연세액의 " + pct1(best.share) + "가 줄어듭니다. ";
    note += "6월·9월 연납은 2기분(7~12월)만 미리 내는 것이라 1기분 " + won(annual - secondAnnual) + "은 6월에 따로 냅니다. 공제 이자율은 연 5%이고, 2026·2027년 모두 같은 산식입니다.";

    paint(r, {
      total: fmt(annual),
      sub: (kind === "ev" ? "전기·수소 승용" : fmt(cc) + "cc · " + model + "년식") + " · " + year + "년 과세 · 차령 " + years + "년",
      main: won(main),
      edu: won(edu),
      age: years + "년" + (relief > 0 ? " (−" + Math.round(reliefRate * 100) + "%)" : ""),
      rate: rateText,
      jan: "−" + won(annual - best.paid),
      best: won(best.paid),
      plain: won(annual),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 46. 주택담보대출 상환방식 비교 ---------------- */
  function mcEqual(P, mr, n) {
    return mr > 0 ? P * mr / (1 - Math.pow(1 + mr, -n)) : P / n;
  }
  function mcGraduated(P, mr, n, gy) {
    var g = Math.pow(1 + gy, 1 / 12) - 1;
    var q = (1 + g) / (1 + mr);
    var first = Math.abs(1 - q) < 1e-12 ? P * (1 + mr) / n : P * (1 + mr) * (1 - q) / (1 - Math.pow(q, n));
    var bal = P, sumInt = 0, last = first;
    for (var k = 1; k <= n; k++) {
      var pay = first * Math.pow(1 + g, k - 1);
      var interest = bal * mr;
      bal -= (pay - interest);
      sumInt += interest;
      last = pay;
    }
    return { first: first, last: last, interest: sumInt };
  }
  function calcMortgageCompare(f, r) {
    var P = num(f, "loan"), rate = num(f, "rate");
    var years = Math.max(1, Math.round(num(f, "term")) || 30);
    var gy = Math.max(0, num(f, "step")) / 100;
    if (P <= 0) return showError(r, "대출금액을 입력해 주세요.");
    if (rate <= 0) return showError(r, "연 이자율을 입력해 주세요.");
    ok(r);
    var n = years * 12;
    var mr = rate / 100 / 12;
    var eq = loanSchedule(P, mr, n, "equal");
    var ep = loanSchedule(P, mr, n, "equalPrincipal");
    var gr = mcGraduated(P, mr, n, gy);
    var eqInt = eq.reduce(function (a, x) { return a + x.interest; }, 0);
    var epInt = ep.reduce(function (a, x) { return a + x.interest; }, 0);

    var table = '<table><thead><tr><th>방식</th><th>첫 달</th><th>마지막 달</th><th>총 이자</th></tr></thead><tbody>';
    table += "<tr><td>원리금균등</td><td>" + fmt(eq[0].pay) + "</td><td>" + fmt(eq[n - 1].pay) + "</td><td>" + manwon(eqInt) + "</td></tr>";
    table += "<tr><td>원금균등</td><td>" + fmt(ep[0].pay) + "</td><td>" + fmt(ep[n - 1].pay) + "</td><td>" + manwon(epInt) + "</td></tr>";
    table += "<tr><td>체증식</td><td>" + fmt(gr.first) + "</td><td>" + fmt(gr.last) + "</td><td>" + manwon(gr.interest) + "</td></tr>";
    table += "</tbody></table>";

    var gapText = "원금균등이 원리금균등보다 " + manwon(eqInt - epInt) + " 적습니다";
    var note = years + "년 · 연 " + (Math.round(rate * 100) / 100) + "% 기준입니다. ";
    note += "원금균등은 첫 달이 가장 많고 매달 " + fmt((ep[0].pay - ep[n - 1].pay) / Math.max(1, n - 1)) + "원씩 줄어듭니다. ";
    note += "체증식(연 " + (Math.round(gy * 1000) / 10) + "% 증가)은 첫 달이 원리금균등의 " + pct1(gr.first / eq[0].pay * 100) + " 수준이지만 마지막 달은 " + pct1(gr.last / eq[0].pay * 100) + "까지 올라가고, 총이자는 원리금균등보다 " + manwon(gr.interest - eqInt) + " 많습니다. ";
    note += "금리 변동, 거치기간, 중도상환수수료는 반영하지 않았습니다.";

    paint(r, {
      total: fmt(eq[0].pay),
      sub: manwon(P) + " · 연 " + (Math.round(rate * 100) / 100) + "% · " + years + "년 · 체증식은 첫 달이 가장 가볍고 마지막 달이 가장 무겁습니다",
      epFirst: won(ep[0].pay) + " → " + won(ep[n - 1].pay),
      grFirst: won(gr.first),
      grLast: won(gr.last),
      eqInterest: manwon(eqInt),
      epInterest: manwon(epInt),
      grInterest: manwon(gr.interest),
      eqTotal: manwon(P + eqInt),
      gap: gapText,
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 47. 자녀 양육비·교육비 세액공제 ---------------- */
  var CC_COST = [
    { max: 1, cost: 704000, label: "0~1세" },
    { max: 5, cost: 850000, label: "2~5세" },
    { max: 8, cost: 785000, label: "6~8세" },
    { max: 12, cost: 850000, label: "9~12세" },
    { max: 18, cost: 918000, label: "13~18세" },
    { max: 200, cost: 736000, label: "19세 이상" }
  ];
  function ccCostOf(age) {
    for (var i = 0; i < CC_COST.length; i++) { if (age <= CC_COST[i].max) return CC_COST[i]; }
    return CC_COST[CC_COST.length - 1];
  }
  function ccSchoolOf(age) {
    if (age <= 5) return "취학 전";
    if (age <= 12) return "초등";
    if (age <= 18) return "중·고등";
    return "대학";
  }
  function calcChildcareCost(f, r) {
    var count = Math.max(1, Math.min(3, Math.round(num(f, "count")) || 1));
    showWhen(f, [String(count)]);
    var year = Math.round(num(f, "year")) === 2027 ? 2027 : 2026;
    var levelKey = val(f, "level");
    var level = levelKey === "low" ? 0.75 : (levelKey === "high" ? 1.3 : 1);
    var eduInput = Math.max(0, num(f, "edu"));
    var birthCredit = Math.max(0, num(f, "birth")) * 10000;
    var ages = [];
    for (var i = 1; i <= count; i++) {
      var a = Math.max(0, Math.min(25, Math.round(num(f, "age" + i)) || 0));
      ages.push(a);
    }
    ok(r);

    var supportAge = year === 2026 ? 9 : 10;   /* 아동수당: 2026년 만 9세 미만, 2027년 만 10세 미만 */
    var creditAge = year === 2026 ? 9 : 10;    /* 자녀세액공제: 2026년 만 9세 이상, 2027년 만 10세 이상 */
    var monthly = 0, support = 0, eduLimit = 0, creditKids = 0;
    var rows = '<table><thead><tr><th>자녀</th><th>나이</th><th>월 추정</th><th>아동수당</th><th>교육비 한도</th></tr></thead><tbody>';
    ages.forEach(function (a, idx) {
      var c = ccCostOf(a);
      var m = c.cost * level;
      monthly += m;
      var sup = 0;
      if (a < supportAge) sup += 100000;
      if (a === 0) sup += 1000000;
      else if (a === 1) sup += 500000;
      support += sup;
      var lim = a >= 19 ? 9000000 : 3000000;
      eduLimit += lim;
      if (a >= creditAge) creditKids += 1;
      rows += "<tr><td>" + (idx + 1) + "번째</td><td>" + a + "세 · " + ccSchoolOf(a) + "</td><td>" + fmt(m) + "원</td><td>" + (sup ? fmt(sup) + "원" : "—") + "</td><td>" + manwon(lim) + "</td></tr>";
    });
    rows += "</tbody></table>";

    var childCredit = 0;
    if (creditKids === 1) childCredit = 250000;
    else if (creditKids === 2) childCredit = 550000;
    else if (creditKids >= 3) childCredit = 550000 + (creditKids - 2) * 400000;
    var eduBase = Math.min(eduInput, eduLimit);
    var eduCredit = Math.floor(eduBase * 0.15);
    var credit = childCredit + eduCredit + birthCredit;
    var annual = monthly * 12;
    var netMonthly = Math.max(0, monthly - support);

    var note = year + "년 귀속 기준입니다. ";
    if (creditKids > 0) note += "자녀세액공제는 만 " + creditAge + "세 이상 " + creditKids + "명을 대상으로 " + won(childCredit) + "입니다. ";
    else note += "만 " + creditAge + "세 이상 자녀가 없어 자녀세액공제는 0원입니다. ";
    if (count > creditKids) note += "나이 기준에 못 미치는 " + (count - creditKids) + "명은 교육비 공제만 받을 수 있습니다. ";
    note += "교육비는 입력한 " + won(eduInput) + " 중 한도 " + won(eduLimit) + "까지만 인정돼 " + won(eduBase) + "의 15%인 " + won(eduCredit) + "을 공제합니다. ";
    note += "세액공제는 낸 세금에서 빼 주는 금액이라, 결정세액이 이보다 적으면 실제 환급은 결정세액까지만 됩니다. 월 양육비는 통계 조사값을 나이대에 맞춰 배치한 추정치입니다.";

    paint(r, {
      total: fmt(monthly),
      sub: count + "명 · " + year + "년 귀속 · " + (levelKey === "low" ? "절약형" : levelKey === "high" ? "넉넉형" : "보통") + " 기준",
      annual: manwon(annual),
      support: won(support) + " (연 " + manwon(support * 12) + ")",
      netMonthly: won(netMonthly),
      childCredit: childCredit ? won(childCredit) + " (" + creditKids + "명)" : "0원",
      eduCredit: won(eduCredit) + " (" + won(eduBase) + " × 15%)",
      birthCredit: birthCredit ? won(birthCredit) : "없음",
      credit: won(credit),
      share: annual > 0 ? pct1(credit / annual * 100) : "—",
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 48. 알바 주휴수당·실수령액 ---------------- */
  function calcParttimePay(f, r) {
    var pay = num(f, "pay"), hours = num(f, "hours");
    if (pay <= 0) return showError(r, "시급을 입력해 주세요.");
    if (hours <= 0) return showError(r, "주 소정근로시간을 입력해 주세요.");
    var weeks = num(f, "weeks");
    if (weeks <= 0) weeks = 4.345;
    if (weeks > 52) weeks = 52;
    var year = val(f, "year") === "2026" ? 2026 : 2027;
    var ins = val(f, "ins");
    showWhen(f, [ins]);
    ok(r);

    var minWage = year === 2026 ? 10320 : 10700;
    var eligible = hours >= 15;
    var holidayHours = eligible ? Math.min(hours, 40) / 40 * 8 : 0;
    var weekPay = (hours + holidayHours) * pay;
    var gross = Math.round(weekPay * weeks);
    var taxable = gross;

    var pension = 0, health = 0, care = 0, employ = 0, tax = 0, localTax = 0, taxNote = "";
    if (ins === "four" && eligible) {
      var fam = Math.max(1, Math.min(4, Math.round(num(f, "family")) || 1));
      var pr = year === 2026 ? 0.0475 : 0.05;
      var pensionBase = Math.min(Math.max(Math.floor(taxable / 1000) * 1000, 410000), 6590000);
      pension = floor10(pensionBase * pr);
      var healthTotal = Math.min(Math.max(Math.floor(taxable * 0.0719), 20160), 9183480);
      health = Math.floor(healthTotal / 2);
      care = floor10(health * (year === 2026 ? 0.9448 / 7.19 : 0.9994 / 7.19));
      employ = floor10(taxable * 0.009);
      var found = ganiLookup(taxable, fam);
      tax = found.tax;
      localTax = Math.floor(tax * 0.1);
      taxNote = "소득세는 " + found.source + "로 계산했습니다. ";
    } else if (ins === "withholding") {
      tax = Math.floor(gross * 0.03);
      localTax = Math.floor(gross * 0.003);
      taxNote = "사업소득 원천징수 3.3%(소득세 3% + 지방소득세 0.3%)입니다. ";
    }
    var insurance = pension + health + care + employ;
    var deduction = insurance + tax + localTax;
    var net = gross - deduction;
    var converted = eligible ? weekPay / hours : pay;

    var statusText, statusCls;
    if (!eligible) { statusText = "주 15시간 미만"; statusCls = "status-pill is-no"; }
    else if (ins === "four") { statusText = "4대보험 적용"; statusCls = "status-pill is-ok"; }
    else if (ins === "withholding") { statusText = "3.3% 원천징수"; statusCls = "status-pill is-ready"; }
    else { statusText = "공제 없음"; statusCls = "status-pill is-no"; }

    var note = "";
    if (eligible) note += "주 " + hours + "시간이면 주휴 " + (Math.round(holidayHours * 100) / 100) + "시간이 붙어 주급 " + won(weekPay) + "입니다. ";
    else note += "4주 평균 주 소정근로시간이 15시간 미만이면 주휴수당이 없고, 4대보험도 원칙적으로 적용되지 않습니다. ";
    if (ins === "four" && !eligible) note += "4대보험을 선택했지만 15시간 미만이라 보험료를 빼지 않았습니다. ";
    note += taxNote;
    note += year + "년 기준으로 최저임금은 시급 " + fmt(minWage) + "원입니다";
    if (pay < minWage) note += ". 입력한 시급이 최저임금보다 " + won(minWage - pay) + " 낮습니다";
    else note += "(입력 시급이 최저임금 이상)";
    note += ". " + year + "년 4대보험은 국민연금 " + (year === 2026 ? "4.75%" : "5.0%") + "·건강보험 3.595%·장기요양 건보료의 " + (year === 2026 ? "13.14%" : "13.90%") + "로 계산했고, 고용보험 1.0% 인상은 정부안이라 0.9%로 계산했습니다.";

    paint(r, {
      total: fmt(net),
      sub: "세전 " + won(gross) + " · 공제 " + won(deduction) + " · " + weeks + "주 기준",
      status: { text: statusText, cls: statusCls },
      holidayHours: eligible ? (Math.round(holidayHours * 100) / 100) + "시간" : "없음 (15시간 미만)",
      weekPay: won(weekPay),
      gross: won(gross),
      insurance: insurance ? won(insurance) : "—",
      pension: pension ? won(pension) : "—",
      health: health ? won(health) : "—",
      care: care ? won(care) : "—",
      employ: employ ? won(employ) : "—",
      tax: (tax + localTax) ? won(tax + localTax) + " (소득세 " + fmt(tax) + " · 지방 " + fmt(localTax) + ")" : "0원",
      deduction: won(deduction),
      converted: won(converted) + (eligible ? " (주휴 포함)" : ""),
      annual: manwon(net * 12),
      minwage: pay >= minWage ? "최저임금 이상" : "최저임금 미달",
      note: note
    });
  }

  /* ---------------- 49. 주택용 전기요금 누진제 ---------------- */
  var EB_TARIFF = {
    low: { label: "주택용 저압", base: [910, 1600, 7300], rate: [120.0, 214.6, 307.3], super: 736.2 },
    high: { label: "주택용 고압", base: [730, 1260, 6060], rate: [105.0, 174.0, 242.3], super: 601.3 }
  };

  function ebCompute(type, season, usage, fuelAdj) {
    var t = EB_TARIFF[type];
    var b1 = season === "summer" ? 300 : 200;
    var b2 = season === "summer" ? 450 : 400;
    var superOn = (season === "summer" || season === "winter") && usage > 1000;
    var p1 = Math.min(usage, b1);
    var p2 = Math.min(Math.max(usage - b1, 0), b2 - b1);
    var p3 = 0, pSuper = 0;
    if (superOn) {
      p3 = Math.max(Math.min(usage, 1000) - b2, 0);
      pSuper = usage - 1000;
    } else if (usage > b2) {
      p3 = usage - b2;
    }
    var tierIdx = usage <= b1 ? 0 : (usage <= b2 ? 1 : 2);
    var energyExact = p1 * t.rate[0] + p2 * t.rate[1] + p3 * t.rate[2] + pSuper * t.super;
    var energy = Math.floor(energyExact + 1e-7);
    var base = t.base[tierIdx];
    var climate = Math.floor(usage * 9 + 1e-7);
    var fuel = Math.floor(usage * fuelAdj + 1e-7);
    var sum = base + energy + climate + fuel;
    var vat = Math.round(sum * 0.1);
    var fund = Math.floor(sum * 0.027 / 10 + 1e-7) * 10;
    var total = Math.floor((sum + vat + fund) / 10 + 1e-7) * 10;
    if (type === "low" && total < 1000) total = 1000;
    return {
      type: type, season: season, b1: b1, b2: b2, p1: p1, p2: p2, p3: p3, pSuper: pSuper, superOn: superOn,
      tierIdx: tierIdx, base: base, energy: energy, climate: climate, fuel: fuel, sum: sum, vat: vat, fund: fund, total: total
    };
  }

  function calcElectricityBill(f, r) {
    var type = val(f, "type") === "high" ? "high" : "low";
    var season = val(f, "season");
    if (season !== "summer" && season !== "winter") season = "other";
    var usage = Math.max(0, num(f, "usage"));
    var fuelAdj = num(f, "fuel");
    if (usage <= 0) return showError(r, "월 사용량을 입력해 주세요.");
    if (usage > 20000) return showError(r, "월 사용량이 너무 큽니다. 20,000kWh 이하로 입력해 주세요.");
    if (fuelAdj < -5 || fuelAdj > 5) return showError(r, "연료비조정단가는 -5~+5원 범위입니다.");
    ok(r);

    var t = EB_TARIFF[type];
    var e = ebCompute(type, season, usage, fuelAdj);
    var other = ebCompute(type === "low" ? "high" : "low", season, usage, fuelAdj);
    var seasonLabel = season === "summer" ? "하계(7~8월)" : (season === "winter" ? "동계(12~2월)" : "기타계절");
    var tierLabels = ["1단계 (" + e.b1 + "kWh 이하)", "2단계 (" + (e.b1 + 1) + "~" + e.b2 + "kWh)", "3단계 (" + e.b2 + "kWh 초과)"];
    var tierText = tierLabels[e.tierIdx] + (e.superOn ? " + 슈퍼유저 1,000kWh 초과" : "");

    var rows = "<table><thead><tr><th>구간</th><th>사용량</th><th>단가</th><th>금액</th></tr></thead><tbody>";
    var lab1 = "1구간 (" + e.b1 + "kWh 이하)";
    var lab2 = "2구간 (" + (e.b1 + 1) + "~" + e.b2 + "kWh)";
    var lab3 = "3구간 (" + (e.b2 + 1) + "kWh 초과)";
    if (e.p1 > 0) rows += "<tr><td>" + lab1 + "</td><td>" + fmt(e.p1) + "kWh</td><td>" + t.rate[0].toFixed(1) + "원</td><td>" + won(e.p1 * t.rate[0]) + "</td></tr>";
    if (e.p2 > 0) rows += "<tr><td>" + lab2 + "</td><td>" + fmt(e.p2) + "kWh</td><td>" + t.rate[1].toFixed(1) + "원</td><td>" + won(e.p2 * t.rate[1]) + "</td></tr>";
    if (e.p3 > 0) rows += "<tr><td>" + lab3 + "</td><td>" + fmt(e.p3) + "kWh</td><td>" + t.rate[2].toFixed(1) + "원</td><td>" + won(e.p3 * t.rate[2]) + "</td></tr>";
    if (e.pSuper > 0) rows += "<tr><td>슈퍼유저 (1,000kWh 초과분)</td><td>" + fmt(e.pSuper) + "kWh</td><td>" + t.super.toFixed(1) + "원</td><td>" + won(e.pSuper * t.super) + "</td></tr>";
    rows += "</tbody><tfoot><tr><td>전력량요금 합계</td><td>" + fmt(usage) + "kWh</td><td>—</td><td>" + won(e.energy) + "</td></tr></tfoot></table>";

    var diffText;
    if (other.total < e.total) diffText = (type === "low" ? "고압" : "저압") + "이면 " + won(e.total - other.total) + " 저렴 (" + won(other.total) + ")";
    else if (other.total > e.total) diffText = (type === "low" ? "고압" : "저압") + "이면 " + won(other.total - e.total) + " 비쌈 (" + won(other.total) + ")";
    else diffText = "같음";

    var cutText = "—";
    if (usage > 100) {
      var lower = ebCompute(type, season, usage - 100, fuelAdj);
      cutText = "약 " + won(e.total - lower.total) + " 절약 (" + won(lower.total) + ")";
    }

    var note = "기본요금은 " + tierLabels[e.tierIdx] + " 구간 금액 " + won(e.base) + " 하나만 적용되고, 전력량요금은 구간별로 나눠 더한 " + won(e.energy) + "입니다. 기후환경요금은 " + fmt(usage) + "kWh × 9.0원 = " + won(e.climate) + ", 연료비조정요금은 " + fmt(usage) + "kWh × " + fuelAdj + "원 = " + won(e.fuel) + "입니다. ";
    note += "네 가지를 더한 전기요금계 " + won(e.sum) + "에 부가가치세 10%(" + won(e.vat) + ", 원 미만 반올림)와 전력산업기반기금 2.7%(" + won(e.fund) + ", 10원 미만 버림)를 더하고 10원 미만을 버려 청구금액 " + won(e.total) + "이 나왔습니다. ";
    if (e.superOn) note += "1,000kWh 초과분 " + fmt(e.pSuper) + "kWh에는 슈퍼유저 단가 " + t.super.toFixed(1) + "원/kWh를 적용했습니다. ";
    if (type === "low") note += "저압 월간 최저요금은 1,000원입니다. ";
    note += "검침일이 계절에 걸치거나 복지할인·TV 수신료·아파트 공동설비 배분이 있으면 고지서와 달라질 수 있습니다.";

    paint(r, {
      total: fmt(e.total),
      sub: seasonLabel + " · " + t.label + " · " + fmt(usage) + "kWh · " + tierText,
      base: won(e.base),
      energy: won(e.energy),
      climate: won(e.climate) + " (" + fmt(usage) + "kWh × 9.0원)",
      fuelOut: won(e.fuel) + " (" + fmt(usage) + "kWh × " + fuelAdj + "원)",
      sum: won(e.sum),
      vat: won(e.vat),
      fund: won(e.fund),
      tier: tierText,
      unit: (Math.round(e.total / usage * 10) / 10).toLocaleString("ko-KR") + "원/kWh",
      diff: diffText,
      cut: cutText,
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 50. 프리랜서 3.3% 종합소득세 환급 ---------------- */
  var FT_INDUSTRIES = {
    "940909": { name: "기타 인적용역 940909", base: 64.1, over: 49.7 },
    "940100": { name: "작가·번역가 940100", base: 58.7, over: 42.2 },
    "940306": { name: "1인 미디어 콘텐츠창작자 940306", base: 64.1, over: 49.7 },
    "940903": { name: "학원강사·과외교습자 940903", base: 61.7, over: 46.4 },
    "940906": { name: "보험설계사 940906", base: 77.6, over: 68.6 },
    "940926": { name: "소프트웨어 프리랜서 940926", base: 64.4, over: 50.2 },
    "940913": { name: "대리운전기사 940913", base: 73.7, over: 63.2 },
    "940918": { name: "퀵서비스·배달원 940918", base: 79.4, over: 71.2 },
    "940600": { name: "자문·고문 940600", base: 58.4, over: 41.8 },
    "940302": { name: "배우 등 940302", base: 29.0, over: 10.6 }
  };

  function calcFreelancerTax(f, r) {
    var industry = val(f, "industry");
    showWhen(f, [industry]);
    var income = Math.max(0, num(f, "income"));
    if (income <= 0) return showError(r, "연간 수입금액을 입력해 주세요.");
    var baseRate, overRate, indLabel;
    if (industry === "custom") {
      baseRate = Math.max(0, Math.min(100, num(f, "rate"))) / 100;
      overRate = baseRate;
      indLabel = "직접 입력 " + (Math.round(baseRate * 1000) / 10) + "%";
    } else {
      var ind = FT_INDUSTRIES[industry] || FT_INDUSTRIES["940909"];
      baseRate = ind.base / 100;
      overRate = ind.over / 100;
      indLabel = ind.name;
    }
    ok(r);

    var cut = 40000000;
    var part1 = Math.min(income, cut);
    var part2 = Math.max(income - cut, 0);
    var exp1 = part1 * baseRate;
    var exp2 = part2 * overRate;
    var expense = Math.floor(exp1 + exp2 + 1e-7);
    var bizIncome = income - expense;
    var family = Math.max(1, Math.round(num(f, "family")) || 1);
    var personal = 1500000 * family;
    var other = Math.max(0, num(f, "deduct"));
    var base = Math.max(0, bizIncome - personal - other);

    var b = IT_BRACKETS[0];
    for (var i = 0; i < IT_BRACKETS.length; i++) {
      if (base <= IT_BRACKETS[i].up) { b = IT_BRACKETS[i]; break; }
      b = IT_BRACKETS[i];
    }
    var tax = base > 0 ? Math.max(0, Math.floor((base * b.rate - b.cut) / 10 + 1e-7) * 10) : 0;
    var stdOn = val(f, "std") !== "no";
    var std = stdOn ? Math.min(70000, tax) : 0;
    var determined = Math.max(0, tax - std);
    var local = Math.floor(determined * 0.1 / 10 + 1e-7) * 10;
    var totalTax = determined + local;
    var paidIn = Math.max(0, num(f, "paid"));
    var paid = paidIn > 0 ? paidIn : Math.floor(income * 0.033);
    var diff = paid - totalTax;
    var effective = income > 0 ? totalTax / income * 100 : 0;
    var rateText = base > 0 ? pct1(b.rate * 100) + " · 누진공제 " + won(b.cut) : "과세표준 없음";

    var rows = "<table><thead><tr><th>단계</th><th>계산</th><th>금액</th></tr></thead><tbody>";
    rows += "<tr><td>필요경비 (4,000만원 이하)" + "</td><td>" + fmt(part1) + "원 × " + (Math.round(baseRate * 1000) / 10) + "%</td><td>" + won(exp1) + "</td></tr>";
    if (part2 > 0) rows += "<tr><td>필요경비 (4,000만원 초과분)</td><td>" + fmt(part2) + "원 × " + (Math.round(overRate * 1000) / 10) + "%</td><td>" + won(exp2) + "</td></tr>";
    rows += "<tr><td>필요경비 합계</td><td>" + indLabel + (industry === "custom" ? "" : "") + "</td><td>" + won(expense) + "</td></tr>";
    rows += "<tr><td>소득금액</td><td>수입 " + fmt(income) + " − 필요경비 " + fmt(expense) + "</td><td>" + won(bizIncome) + "</td></tr>";
    rows += "<tr><td>과세표준</td><td>소득금액 − 인적공제 " + fmt(personal) + " − 추가공제 " + fmt(other) + "</td><td>" + won(base) + "</td></tr>";
    rows += "<tr><td>산출세액</td><td>" + (base > 0 ? fmt(base) + " × " + pct1(b.rate * 100) + " − " + fmt(b.cut) : "과세표준 없음") + "</td><td>" + won(tax) + "</td></tr>";
    rows += "<tr><td>표준세액공제</td><td>" + (stdOn ? "종합소득자 7만원" : " 다른 세액공제로 미적용") + "</td><td>" + won(std) + "</td></tr>";
    rows += "<tr><td>총 결정세액</td><td>결정세액 " + fmt(determined) + " + 지방소득세 " + fmt(local) + "</td><td>" + won(totalTax) + "</td></tr>";
    rows += "<tr><td>기납부 세액</td><td>" + (paidIn > 0 ? "직접 입력" : "수입 × 3.3%") + "</td><td>" + won(paid) + "</td></tr>";
    rows += "<tr><td>정산</td><td>기납부 − 총 결정세액</td><td>" + (diff > 0 ? "환급 " + won(diff) : (diff < 0 ? "추가 납부 " + won(-diff) : "0원")) + "</td></tr>";
    rows += "</tbody></table>";

    var statusText, statusCls, bigText, subText;
    if (diff > 0) {
      statusText = "환급 예상"; statusCls = "status-pill is-ok"; bigText = fmt(diff);
      subText = "기납부 " + won(paid) + " − 총 결정세액 " + won(totalTax);
    } else if (diff < 0) {
      statusText = "추가 납부"; statusCls = "status-pill is-no"; bigText = fmt(-diff);
      subText = "총 결정세액 " + won(totalTax) + " − 기납부 " + won(paid);
    } else {
      statusText = "정산 없음"; statusCls = "status-pill is-ready"; bigText = "0";
      subText = "기납부 세액과 총 결정세액이 같습니다";
    }

    var note = "수입 " + won(income) + "에서 단순경비율로 필요경비 " + won(expense) + "을 뺀 소득금액은 " + won(bizIncome) + "입니다. 여기서 인적공제 " + won(personal) + "과 추가 소득공제 " + won(other) + "을 빼 과세표준 " + won(base) + "을 구하고 ";
    note += base > 0 ? (pct1(b.rate * 100) + " 세율과 누진공제 " + won(b.cut) + "으로 산출세액 " + won(tax) + "을 냈습니다. ") : "과세표준이 0원이라 산출세액은 없습니다. ";
    note += "결정세액 " + won(determined) + "에 지방소득세 10%(" + won(local) + ")를 더한 총 결정세액은 " + won(totalTax) + ", 미리 뗀 3.3% " + won(paid) + "과 비교하면 ";
    note += diff > 0 ? (won(diff) + "을 돌려받습니다. ") : (diff < 0 ? (won(-diff) + "을 더 내야 합니다. ") : "차액이 없습니다. ");
    if (income >= 75000000) note += "연 수입이 7,500만원 이상이면 단순경비율 적용 대상이 아니어서 이 결과는 참고용입니다(기준경비율·복식부기). ";
    note += "다른 소득(급여·임대 등)이나 자녀세액공제 등의 공제가 있으면 결과가 달라집니다. 다음 해 5월 31일까지 종합소득세를 신고·납부하세요. 2025년 귀속 경비율 기준이며 2026년 귀속 경비율은 2027년 3월 말 고시 예정입니다.";

    paint(r, {
      total: bigText,
      sub: subText,
      status: { text: statusText, cls: statusCls },
      expense: won(expense) + " (" + indLabel + ")",
      bizIncome: won(bizIncome),
      personal: won(personal) + " (" + family + "명 × 150만원)",
      other: won(other),
      base: won(base),
      rate: rateText,
      tax: won(tax),
      std: stdOn ? won(std) + " (7만원)" : "미적용",
      determined: won(determined),
      local: won(local),
      totalTax: won(totalTax),
      paid: won(paid) + (paidIn > 0 ? " (직접 입력)" : " (수입 × 3.3%)"),
      effective: pct1(effective),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 51. 자동차 할부·리스·장기렌트 비교 ---------------- */
  function cfPmt(principal, annualPct, months) {
    if (months <= 0) return 0;
    var r = annualPct / 100 / 12;
    if (r <= 0) return principal / months;
    return principal * r / (1 - Math.pow(1 + r, -months));
  }

  function calcCarFinance(f, r) {
    var price = Math.max(0, num(f, "price"));
    if (price <= 0) return showError(r, "차량 가격을 입력해 주세요.");
    var deposit = Math.min(Math.max(0, num(f, "deposit")), price);
    var months = Math.round(num(f, "months")) || 48;
    if (months < 1 || months > 120) return showError(r, "이용 기간은 1~120개월로 입력해 주세요.");
    var instRate = num(f, "instRate"), leaseRate = num(f, "leaseRate"), rentRate = num(f, "rentRate");
    if (instRate < 0 || leaseRate < 0 || rentRate < 0) return showError(r, "금리는 0 이상으로 입력해 주세요.");
    var residualRate = Math.max(0, Math.min(100, num(f, "residual"))) / 100;
    var insurance = Math.max(0, num(f, "insurance"));
    var autoTax = Math.max(0, num(f, "tax"));
    var rebate = Math.max(0, num(f, "rebate"));
    ok(r);

    var supply = price / 1.1;
    var acqOwn = Math.max(0, Math.floor(supply * 0.07 + 1e-7) - rebate);
    var acqRent = Math.max(0, Math.floor(supply * 0.04 + 1e-7) - rebate);
    var residual = price * residualRate;
    var years = months / 12;
    var insTotal = insurance * years;
    var taxTotal = autoTax * years;

    var cashOut = price + acqOwn + insTotal + taxTotal;
    var cashNet = cashOut - residual;

    var instPrincipal = Math.max(0, price - deposit);
    var instMonthly = cfPmt(instPrincipal, instRate, months);
    var instPaid = instMonthly * months;
    var instInterest = instPaid - instPrincipal;
    var instOut = deposit + instPaid + acqOwn + insTotal + taxTotal;
    var instNet = instOut - residual;

    var lr = leaseRate / 100 / 12;
    var pvResidual = lr > 0 ? residual / Math.pow(1 + lr, months) : residual;
    var leasePrincipal = Math.max(0, price + acqOwn - deposit - pvResidual);
    var leaseMonthly = cfPmt(leasePrincipal, leaseRate, months);
    var leasePaid = leaseMonthly * months;
    var leaseInterest = leasePaid - leasePrincipal;
    var leaseOut = leasePaid + insTotal + taxTotal;

    var rr = rentRate / 100 / 12;
    var pvResidualR = rr > 0 ? residual / Math.pow(1 + rr, months) : residual;
    var rentPrincipal = Math.max(0, price + acqRent - deposit - pvResidualR);
    var rentFinance = cfPmt(rentPrincipal, rentRate, months);
    var rentMonthly = rentFinance + (insurance + autoTax) / 12;
    var rentPaid = rentMonthly * months;
    var rentInterest = rentFinance * months - rentPrincipal;
    var rentOut = rentPaid;

    var methods = [
      { name: "일시불", net: cashNet, monthly: 0 },
      { name: "할부", net: instNet, monthly: instMonthly },
      { name: "운용리스(반납)", net: leaseOut, monthly: leaseMonthly },
      { name: "장기렌트(반납)", net: rentOut, monthly: rentMonthly }
    ];
    var sorted = methods.slice().sort(function (a, b) { return a.net - b.net; });
    var best = sorted[0];
    var second = sorted[1];
    var gap = Math.max(0, second.net - best.net);

    function mw(v) { return v ? won(v) : "—"; }
    var rows = "<table><thead><tr><th>방식</th><th>초기 납입</th><th>월 납입</th><th>기간 총지출</th><th>남는 가치</th><th>순비용</th></tr></thead><tbody>";
    rows += "<tr><td>일시불</td><td>" + won(price + acqOwn) + "</td><td>—</td><td>" + won(cashOut) + "</td><td>" + won(residual) + "</td><td>" + won(cashNet) + "</td></tr>";
    rows += "<tr><td>할부</td><td>" + won(deposit + acqOwn) + "</td><td>" + won(instMonthly) + "</td><td>" + won(instOut) + "</td><td>" + won(residual) + "</td><td>" + won(instNet) + "</td></tr>";
    rows += "<tr><td>운용리스(반납)</td><td>" + won(deposit) + " (보증금)</td><td>" + won(leaseMonthly) + "</td><td>" + won(leaseOut) + "</td><td>0원</td><td>" + won(leaseOut) + "</td></tr>";
    rows += "<tr><td>장기렌트(반납)</td><td>" + won(deposit) + " (보증금)</td><td>" + won(rentMonthly) + "</td><td>" + won(rentOut) + "</td><td>0원</td><td>" + won(rentOut) + "</td></tr>";
    rows += "</tbody></table>";

    var note = "할부는 (차량가 − 선수금) " + won(instPrincipal) + "을 연 " + instRate + "% 원리금균등으로 " + months + "개월 갚으면 월 " + won(instMonthly) + ", 총 이자 " + won(instInterest) + "입니다. ";
    note += "운용리스는 차량가 + 취득세 − 보증금 − 잔존가치의 현재가치 " + won(leasePrincipal) + "을 연 " + leaseRate + "%로 계산해 월 " + won(leaseMonthly) + "이고, 보험료·자동차세는 따로 더했습니다. ";
    note += "장기렌트는 영업용 취득세 4%를 넣은 " + won(rentPrincipal) + "을 연 " + rentRate + "%로 계산한 월 " + won(rentMonthly) + "에 보험료·자동차세를 12로 나눠 포함했습니다. ";
    note += "취득세는 할부·일시불·리스가 비영업용 7%로 " + won(acqOwn) + ", 장기렌트는 영업용 4%로 " + won(acqRent) + "입니다. 잔존가치율 " + (Math.round(residualRate * 1000) / 10) + "%를 모든 방식에 같은 값으로 적용했고, 보증금은 반환된다고 보고 총지출에서 뺐습니다. ";
    note += "금액은 시점의 가치를 반영하지 않은 명목 합계여서 일시불의 기회비용은 빠져 있습니다. 공채·등록비, 정비·소모품, 중도해지 정산금도 넣지 않았으니 실제 견적서로 맞춰 확인하세요.";

    paint(r, {
      total: fmt(best.net),
      sub: "가장 유리: " + best.name + (best.monthly ? " · 월 " + won(best.monthly) : " · 목돈 납부") + " · " + months + "개월 · 잔존가치 " + (Math.round(residualRate * 1000) / 10) + "%",
      status: { text: best.name + " 최저", cls: "status-pill is-ok" },
      best: best.name + " (순비용 " + won(best.net) + ")",
      cashNet: won(cashNet),
      instNet: won(instNet),
      leaseNet: won(leaseOut),
      rentNet: won(rentOut),
      instMonthly: won(instMonthly) + " × " + months + "개월",
      leaseMonthly: won(leaseMonthly) + " × " + months + "개월 (보험·세금 별도)",
      rentMonthly: won(rentMonthly) + " × " + months + "개월 (보험·세금 포함)",
      instInterest: won(instInterest),
      leaseInterest: won(leaseInterest),
      rentInterest: won(rentInterest),
      acqOwn: won(acqOwn) + " (공급가액 " + won(supply) + " × 7%" + (rebate > 0 ? " − 감면 " + won(rebate) : "") + ")",
      acqRent: won(acqRent) + " (공급가액 " + won(supply) + " × 4%" + (rebate > 0 ? " − 감면 " + won(rebate) : "") + ")",
      residual: won(residual) + " (차량가의 " + (Math.round(residualRate * 1000) / 10) + "%)",
      gap: "2위 " + second.name + "보다 " + won(gap) + " 적음",
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 52. ISA 계좌 세제 혜택 ---------------- */
  function calcIsa(f, r) {
    var type = val(f, "type") === "seomin" ? "seomin" : "general";
    var annualIn = Math.max(0, num(f, "annual"));
    if (annualIn <= 0) return showError(r, "연 납입액을 입력해 주세요.");
    var years = Math.round(num(f, "years")) || 3;
    if (years < 3) years = 3;
    var rate = Math.max(0, num(f, "rate"));
    var annual = Math.min(annualIn, 20000000);
    var totalCap = Math.min(100000000, 20000000 * (1 + Math.min(years - 1, 4)));
    var clipped = false;
    if (annualIn > 20000000) clipped = true;
    var annualEff = annual;
    if (annualEff * years > totalCap) { annualEff = totalCap / years; clipped = true; }
    ok(r);

    var rr = rate / 100;
    var factor = rr > 0 ? (Math.pow(1 + rr, years) - 1) / rr : years;
    var future = Math.floor(annualEff * factor);
    var principal = Math.floor(annualEff * years);
    var profit = Math.max(0, future - principal);
    var exemption = type === "seomin" ? 4000000 : 2000000;
    var exemptPart = Math.min(profit, exemption);
    var exemptSave = Math.floor(exemptPart * 0.154 + 1e-7);
    var taxable = Math.max(0, profit - exemption);
    var isaTax = Math.floor(taxable * 0.099 + 1e-7);
    var generalTax = Math.floor(profit * 0.154 + 1e-7);
    var saving = Math.max(0, generalTax - isaTax);

    var switchIn = Math.min(Math.max(0, num(f, "switchAmt")), future);
    var switchBase = Math.min(Math.floor(switchIn * 0.10 + 1e-7), 3000000);
    var switchRate = val(f, "income") === "high" ? 0.132 : 0.165;
    var switchCredit = Math.floor(switchBase * switchRate + 1e-7);
    var totalBenefit = saving + switchCredit;
    var netReceive = future - isaTax + switchCredit;
    var effRate = principal > 0 ? (netReceive - principal) / principal / years * 100 : 0;

    var rows = "<table><thead><tr><th>과세 대상 순이익</th><th>일반 계좌 (15.4%)</th><th>ISA 일반형 (200만 비과세)</th><th>ISA 서민형 (400만 비과세)</th></tr></thead><tbody>";
    [2000000, 4000000, 6000000, 10000000].forEach(function (p) {
      var g = Math.floor(p * 0.154);
      var ga = Math.floor(Math.max(0, p - 2000000) * 0.099);
      var gs = Math.floor(Math.max(0, p - 4000000) * 0.099);
      rows += "<tr><td>" + manwon(p) + "</td><td>" + won(g) + "</td><td>" + won(ga) + "</td><td>" + won(gs) + "</td></tr>";
    });
    rows += "</tbody></table>";

    var note = "연 " + won(annualEff) + "을 " + years + "년 동안 연 " + rate + "%로 운용하면 원금 " + won(principal) + "이 만기에 " + won(future) + "이 되어 순이익은 " + won(profit) + "입니다. ";
    note += "비과세 한도 " + won(exemption) + "까지는 세금이 0원이고, 초과분 " + won(taxable) + "에만 9.9%(" + won(isaTax) + ")가 붙습니다. 같은 수익을 일반 계좌에서 냈다면 15.4%인 " + won(generalTax) + "을 냈으니 " + won(saving) + "을 아낍니다. ";
    if (switchIn > 0) note += "만기 후 60일 이내에 연금저축·IRP로 " + won(switchIn) + "을 옮기면 전환금의 10%(최대 300만원)인 " + won(switchBase) + "이 연금계좌 세액공제 한도에 추가되어, " + (switchRate === 0.165 ? "16.5%" : "13.2%") + " 기준 " + won(switchCredit) + "을 더 돌려받습니다. 기본 한도(연금저축 600만·합산 900만원)와 별도이며 ‘ISA 만기 전환’으로 접수해야 합니다. ";
    if (clipped) note += "연 납입한도 2,000만원과 총 납입한도(1억원·이월 포함 " + won(totalCap) + ")를 넘는 금액은 반영하지 않았습니다. ";
    note += "ISA 자체에는 세액공제가 없습니다. 비과세 한도는 계좌 하나에 한 번 해지할 때 정산하며, 3년 의무가입기간을 채우지 않고 해지하면 세제혜택이 추징됩니다. 국내 상장주식 매매차익은 비과세 한도에 포함되지 않습니다.";

    paint(r, {
      total: fmt(totalBenefit),
      sub: "ISA 세금 " + won(isaTax) + " · 일반 계좌 세금 " + won(generalTax) + " · 연금 전환 공제 " + won(switchCredit),
      principal: won(principal),
      future: won(future),
      profit: won(profit),
      exemption: won(exemption) + (type === "seomin" ? " (서민형·농어민형)" : " (일반형)"),
      exemptSave: won(exemptSave) + " (" + won(exemptPart) + " × 15.4%)",
      taxable: won(taxable),
      isaTax: won(isaTax),
      generalTax: won(generalTax),
      saving: won(saving),
      switchCredit: switchIn > 0 ? won(switchCredit) + " (전환 " + won(switchIn) + " × 10% 한도 " + won(switchBase) + " × " + (switchRate === 0.165 ? "16.5%" : "13.2%") + ")" : "없음 (전환액 0원)",
      netReceive: won(netReceive),
      effRate: pct1(effRate),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 53. 도시가스 요금 (주택용) ---------------- */
  var GB_REGIONS = {
    seoul: { name: "서울", cook: 22.5268, heat: 22.5268, base: 1250 },
    gyeonggi: { name: "경기", cook: 22.6226, heat: 22.6226, base: 1250 },
    incheon: { name: "인천", cook: 22.5084, heat: 22.5084, base: 1000 },
    busan: { name: "부산", cook: 23.2186, heat: 23.2186, base: 900 },
    daegu: { name: "대구", cook: 23.7742, heat: 23.7742, base: 900 },
    gwangju: { name: "광주", cook: 22.0252, heat: 23.2970, base: 750 },
    daejeon: { name: "대전", cook: 23.2332, heat: 24.0740, base: 850 },
    ulsan: { name: "울산", cook: 22.8770, heat: 22.8770, base: 778 },
    sejong: { name: "세종", cook: 22.3077, heat: 24.4906, base: 820 }
  };
  var GB_ORDER = ["seoul", "gyeonggi", "incheon", "busan", "daegu", "gwangju", "daejeon", "ulsan", "sejong"];
  var GB_THRESHOLD = 516;

  function gbCalc(reg, use, mj) {
    var cookMj = 0, heatMj = 0;
    if (use === "both" && Math.abs(reg.cook - reg.heat) < 1e-9) {
      cookMj = mj;
      heatMj = 0;
    } else if (use === "both") {
      cookMj = Math.min(mj, GB_THRESHOLD);
      heatMj = Math.max(mj - GB_THRESHOLD, 0);
    } else if (use === "cook") {
      cookMj = mj;
    } else {
      heatMj = mj;
    }
    var cookCost = Math.floor(cookMj * reg.cook + 1e-7);
    var heatCost = Math.floor(heatMj * reg.heat + 1e-7);
    var energy = cookCost + heatCost;
    var sum = reg.base + energy;
    var vat = Math.floor(sum * 0.1 + 1e-7);
    var total = Math.floor((sum + vat) / 10 + 1e-7) * 10;
    return { cookMj: cookMj, heatMj: heatMj, cookCost: cookCost, heatCost: heatCost, energy: energy, sum: sum, vat: vat, total: total };
  }

  function gbUseLabel(use) {
    return use === "cook" ? "취사만" : (use === "heat" ? "개별난방만" : "취사·난방 겸용");
  }

  function calcGasBill(f, r) {
    var key = val(f, "region");
    var use = val(f, "use");
    showWhen(f, [key]);
    var unit = val(f, "unitIn") === "mj" ? "mj" : "m3";
    var unitEl = document.getElementById("gb-usage-unit");
    if (unitEl) unitEl.textContent = unit === "mj" ? "MJ" : "㎥";
    var regIn;
    if (key === "custom") {
      regIn = {
        name: "직접 입력",
        base: num(f, "cBase"),
        cook: num(f, "cCook"),
        heat: num(f, "cHeat") > 0 ? num(f, "cHeat") : num(f, "cCook")
      };
      if (regIn.base <= 0 || regIn.cook <= 0) return showError(r, "기본요금과 단가를 입력해 주세요.");
    } else {
      regIn = GB_REGIONS[key] || GB_REGIONS.seoul;
    }
    if (use !== "both" && use !== "cook" && use !== "heat") use = "both";
    var usage = num(f, "usage");
    if (usage <= 0) return showError(r, "가스 사용량을 입력해 주세요.");
    if (usage > 50000) return showError(r, "사용량이 너무 큽니다. 50,000 이하로 입력해 주세요.");
    var heatVal = num(f, "heat"), corr = num(f, "corr");
    if (heatVal < 35 || heatVal > 50) return showError(r, "평균열량은 35~50MJ/㎥ 사이로 입력해 주세요.");
    if (corr < 0.5 || corr > 1.5) return showError(r, "보정계수는 0.5~1.5 사이로 입력해 주세요.");
    var mj, m3;
    if (unit === "m3") { m3 = usage; mj = usage * corr * heatVal; } else { mj = usage; m3 = 0; }
    ok(r);

    var e = gbCalc(regIn, use, mj);
    var seoul = gbCalc(GB_REGIONS.seoul, use, mj);
    var diffText;
    if (key === "seoul") diffText = "서울 기준";
    else if (key === "custom") diffText = "서울 기준 " + won(seoul.total) + " (입력 단가 " + won(e.total) + ")";
    else {
      var d = e.total - seoul.total;
      diffText = d === 0 ? "서울과 같음" : (d > 0 ? "서울보다 " + won(d) + " 비쌈 (서울 " + won(seoul.total) + ")" : "서울보다 " + won(-d) + " 저렴 (서울 " + won(seoul.total) + ")");
    }

    var parts = [];
    if (e.cookMj > 0) parts.push("취사 " + fmt(Math.round(e.cookMj)) + "MJ × " + regIn.cook.toFixed(4) + "원 = " + won(e.cookCost));
    if (e.heatMj > 0) parts.push("난방 " + fmt(Math.round(e.heatMj)) + "MJ × " + regIn.heat.toFixed(4) + "원 = " + won(e.heatCost));
    if (!parts.length) parts.push(won(0));
    var energyTxt = parts.join(" + ");

    var perM3 = corr * heatVal;
    var cutTxt = "—";
    if (mj > perM3) {
      var lower = gbCalc(regIn, use, mj - perM3);
      cutTxt = "약 " + won(e.total - lower.total) + " 절약 (" + won(lower.total) + ")";
    }

    var rateTxt;
    if (Math.abs(regIn.cook - regIn.heat) < 1e-9) rateTxt = regIn.cook.toFixed(4) + "원/MJ (취사·난방 동일)";
    else rateTxt = "취사 " + regIn.cook.toFixed(4) + " · 난방 " + regIn.heat.toFixed(4) + "원/MJ";

    var rows = '<table><thead><tr><th>지역</th><th>취사 단가</th><th>난방 단가</th><th>기본요금</th><th>같은 사용량 요금</th></tr></thead><tbody>';
    GB_ORDER.forEach(function (k) {
      var g = GB_REGIONS[k];
      var t = gbCalc(g, use, mj).total;
      rows += "<tr" + (k === key ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + g.name + "</td><td>" + g.cook.toFixed(4) + "</td><td>" + g.heat.toFixed(4) + "</td><td>" + fmt(g.base) + "원</td><td>" + fmt(t) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var rows2 = '<table><thead><tr><th>계량기 사용량</th><th>사용열량</th><th>이 지역 예상 요금</th></tr></thead><tbody>';
    [50, 100, 150, 200, 250, 300, 400, 500].forEach(function (u) {
      var umj = u * corr * heatVal;
      var ut = gbCalc(regIn, use, umj).total;
      rows2 += "<tr" + (unit === "m3" && Math.abs(u - m3) < 0.5 ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + fmt(u) + "㎥</td><td>" + fmt(Math.round(umj)) + "MJ</td><td>" + fmt(ut) + "원</td></tr>";
    });
    rows2 += "</tbody></table>";

    var note = regIn.name + " 주택용 2026년 12월 1일 적용 요금표(부가세 별도) 기준입니다. ";
    if (unit === "m3") note += "계량기 사용량 " + fmt(m3) + "㎥에 평균열량 " + heatVal + "MJ/㎥와 보정계수 " + corr + "을 적용해 사용열량 " + fmt(Math.round(mj)) + "MJ를 구했습니다. ";
    else note += "고지서의 사용열량 " + fmt(Math.round(mj)) + "MJ를 그대로 사용했습니다. ";
    if (use === "both" && Math.abs(regIn.cook - regIn.heat) > 1e-9) note += "취사·난방 겸용은 516MJ까지 취사 단가를 쓰고, 넘는 " + fmt(Math.round(e.heatMj)) + "MJ에는 난방 단가를 적용했습니다. ";
    else if (use === "both") note += "이 지역은 취사와 난방 단가가 같아 516MJ 구분 없이 같은 단가를 적용했습니다. ";
    note += "사용요금 " + won(e.energy) + "에 기본요금 " + won(regIn.base) + "을 더한 " + won(e.sum) + "에 부가세 10% " + won(e.vat) + "을 붙여 청구 예상액 " + won(e.total) + "이 나왔습니다(10원 미만 버림). ";
    note += "주택용은 계절에 따라 단가가 달라지지 않습니다. 사회적 배려대상 할인·계량기 교체비·검침일 차이는 반영하지 않았고, 원료비는 매월 연동되어 2027년 1월 요금표부터 달라질 수 있습니다.";

    paint(r, {
      total: fmt(e.total),
      sub: regIn.name + " · " + gbUseLabel(use) + " · " + fmt(Math.round(mj)) + "MJ" + (m3 ? " (" + fmt(m3) + "㎥)" : "") + " · 부가세 포함",
      base: won(regIn.base),
      energy: energyTxt,
      vat: won(e.vat),
      mj: fmt(Math.round(mj)) + "MJ" + (m3 ? " (" + fmt(m3) + "㎥ × " + heatVal + "MJ × " + corr + ")" : " (고지서 사용열량)"),
      rate: rateTxt,
      unit: (e.total / mj).toFixed(1) + "원/MJ",
      diff: diffText,
      cut: cutTxt,
      table: { html: rows + rows2 },
      note: note
    });
  }

  /* ---------------- 54. 수도요금·하수도요금 ---------------- */
  var WB_SEWAGE_YEAR = { "2026": 480, "2027": 560, "2028": 630, "2029": 700, "2030": 770 };
  var WB_BASE_SEOUL = { 15: 1080, 20: 3000, 25: 5200, 32: 9400, 40: 16000, 50: 25000, 65: 38900, 75: 52300, 100: 89000, 125: 143000, 150: 195000, 200: 277000, 250: 375000, 300: 465000, 350: 565000, 400: 615000 };
  var WB_REGIONS = {
    seoul: { name: "서울", water: 580, load: 170 },
    busan: { name: "부산", water: 920, load: 149.8, base15: 1200, tiers: [[10, 580], [10, 750], [10, 790], [Infinity, 1110]], tierText: "10㎥까지 580 · 20㎥까지 750 · 30㎥까지 790 · 30㎥ 초과 1,110원" },
    incheon: { name: "인천", water: 620, load: 170, base15: 990, tiers: [[10, 410], [10, 670], [Infinity, 1030]], tierText: "10㎥까지 410 · 20㎥까지 670 · 20㎥ 초과 1,030원" }
  };

  function wbTier(tiers, u) {
    var left = u, cost = 0;
    for (var i = 0; i < tiers.length; i++) {
      var take = Math.min(left, tiers[i][0]);
      cost += take * tiers[i][1];
      left -= take;
      if (left <= 0) break;
    }
    if (left > 0) cost += left * tiers[tiers.length - 1][1];
    return cost;
  }

  function wbTierDetail(tiers, u) {
    var left = u, parts = [];
    for (var i = 0; i < tiers.length; i++) {
      var take = Math.min(left, tiers[i][0]);
      if (take > 0) parts.push((Math.round(take * 10) / 10).toLocaleString("ko-KR") + "㎥×" + tiers[i][1] + "원");
      left -= take;
      if (left <= 0) break;
    }
    if (left > 0) parts.push((Math.round(left * 10) / 10).toLocaleString("ko-KR") + "㎥×" + tiers[tiers.length - 1][1] + "원");
    return parts.join(" + ");
  }

  function wbCalc(regionKey, yearKey, diamKey, monthUsage, custom) {
    if (regionKey === "seoul") {
      var sw = WB_SEWAGE_YEAR[yearKey] || 480;
      var d = Number(diamKey) || 15;
      var base = WB_BASE_SEOUL[d] || WB_BASE_SEOUL[15];
      var waterUse = Math.floor(monthUsage * 580 / 10 + 1e-7) * 10;
      var sewage = Math.floor(monthUsage * sw / 10 + 1e-7) * 10;
      var load = Math.floor(monthUsage * 170 / 10 + 1e-7) * 10;
      return { base: base, water: waterUse, waterRate: 580, sewage: sewage, sewageRate: sw, load: load, loadRate: 170, monthly: base + waterUse + sewage + load, tiered: false };
    }
    if (regionKey === "custom") {
      var cw = Math.floor(monthUsage * custom.water / 10 + 1e-7) * 10;
      var cs = Math.floor(monthUsage * custom.sewage / 10 + 1e-7) * 10;
      var cl = Math.floor(monthUsage * custom.load / 10 + 1e-7) * 10;
      return { base: custom.base, water: cw, waterRate: custom.water, sewage: cs, sewageRate: custom.sewage, load: cl, loadRate: custom.load, monthly: custom.base + cw + cs + cl, tiered: false };
    }
    var g = WB_REGIONS[regionKey] || WB_REGIONS.seoul;
    var w = Math.floor(monthUsage * g.water / 10 + 1e-7) * 10;
    var s = Math.floor(wbTier(g.tiers, monthUsage) / 10 + 1e-7) * 10;
    var l = Math.floor(monthUsage * g.load / 10 + 1e-7) * 10;
    return { base: g.base15, water: w, waterRate: g.water, sewage: s, sewageRate: null, load: l, loadRate: g.load, monthly: g.base15 + w + s + l, tiered: true, tiers: g.tiers };
  }

  function calcWaterBill(f, r) {
    var region = val(f, "region");
    showWhen(f, [region]);
    if (region !== "seoul" && region !== "busan" && region !== "incheon") region = "custom";
    var period = val(f, "period") === "2" ? 2 : 1;
    var usage = num(f, "usage");
    if (usage <= 0) return showError(r, "사용량을 입력해 주세요.");
    if (usage > 10000) return showError(r, "사용량이 너무 큽니다. 10,000㎥ 이하로 입력해 주세요.");
    var yearKey = val(f, "year");
    if (!WB_SEWAGE_YEAR[yearKey]) yearKey = "2026";
    var diamKey = val(f, "diam") || "15";
    var custom = { base: num(f, "cBase"), water: num(f, "cWater"), sewage: num(f, "cSewage"), load: num(f, "cLoad") };
    if (region === "custom" && (custom.base <= 0 || custom.water <= 0)) return showError(r, "기본요금과 상수도 단가를 입력해 주세요.");
    var monthUsage = usage / period;
    if (region === "seoul") monthUsage = Math.floor(monthUsage * 10 + 1e-9) / 10;
    else monthUsage = Math.round(monthUsage * 100) / 100;
    var m = wbCalc(region, yearKey, diamKey, monthUsage, custom);
    ok(r);
    var bill = m.monthly * period;
    var regionName = region === "seoul" ? "서울" : region === "busan" ? "부산" : region === "incheon" ? "인천" : "직접 입력";

    var sewageTxt;
    if (m.tiered) sewageTxt = won(m.sewage) + " (" + wbTierDetail(m.tiers, monthUsage) + ")";
    else sewageTxt = won(m.sewage) + " (" + fmt(monthUsage) + "㎥ × " + m.sewageRate + "원)";

    var sewRateTxt;
    if (region === "seoul") sewRateTxt = m.sewageRate + "원/㎥ (" + yearKey + "년)";
    else if (region === "custom") sewRateTxt = m.sewageRate + "원/㎥ (직접 입력)";
    else sewRateTxt = "구간별: " + WB_REGIONS[region].tierText;

    var nextTxt;
    if (region === "seoul") {
      if (yearKey === "2030") nextTxt = "2030년 이후 인상 일정 없음";
      else {
        var ny = String(Number(yearKey) + 1);
        var nm = wbCalc("seoul", ny, diamKey, monthUsage, null).monthly * period;
        nextTxt = won(nm) + " (+" + won(nm - bill) + " · 하수도 " + WB_SEWAGE_YEAR[ny] + "원)";
      }
    } else if (region === "custom") nextTxt = "요금표 개정 시 달라짐";
    else nextTxt = "요금표 개정 시 달라짐";

    var cutTxt = "—";
    if (monthUsage > 1) {
      var lowerM = wbCalc(region, yearKey, diamKey, monthUsage - 1, custom).monthly;
      cutTxt = "약 " + won(m.monthly - lowerM);
    }

    var rows = '<table><thead><tr><th>한 달 사용량</th><th>상수도</th><th>하수도</th><th>물이용부담금</th><th>월 합계</th></tr></thead><tbody>';
    [5, 10, 15, 20, 25, 30, 40, 50].forEach(function (u) {
      var x = wbCalc(region, yearKey, diamKey, u, custom);
      rows += "<tr" + (Math.abs(u - monthUsage) < 0.05 ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + u + "㎥</td><td>" + fmt(x.base + x.water) + "원</td><td>" + fmt(x.sewage) + "원</td><td>" + fmt(x.load) + "원</td><td>" + fmt(x.monthly) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var rows2 = "";
    if (region === "seoul") {
      rows2 = '<table><thead><tr><th>연도</th><th>하수도 단가</th><th>1㎥당 합계</th><th>15mm·월 20㎥</th></tr></thead><tbody>';
      ["2026", "2027", "2028", "2029", "2030"].forEach(function (yk) {
        var yx = wbCalc("seoul", yk, "15", 20, null);
        var yTotal = yx.waterRate + yx.sewageRate + yx.loadRate;
        rows2 += "<tr" + (yk === yearKey ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + yk + (yk === "2030" ? "년부터" : "년") + "</td><td>" + yx.sewageRate + "원</td><td>" + fmt(yTotal) + "원</td><td>" + fmt(yx.monthly) + "원</td></tr>";
      });
      rows2 += "</tbody></table>";
    }

    var note;
    if (region === "seoul") {
      note = "서울 가정용은 상수도 580원/㎥ 단일요율(2023년부터 누진 폐지), 물이용부담금 170원/㎥, " + diamKey + "mm 기본요금 " + won(m.base) + "입니다. 하수도는 2026년 480원/㎥에서 2030년 770원/㎥까지 매년 오르며, 선택한 " + yearKey + "년 단가는 " + m.sewageRate + "원/㎥입니다. ";
    } else if (region === "busan") {
      note = "부산 가정용은 상수도 920원/㎥, 하수도 구간별(" + WB_REGIONS.busan.tierText + "), 물이용부담금 149.8원/㎥(낙동강 수계), 15mm 기본요금 1,200원입니다. 부산·인천은 15mm 계량기 기준이므로 다른 구경은 고지서의 기본요금을 확인하세요. ";
    } else if (region === "incheon") {
      note = "인천 가정용은 상수도 620원/㎥, 하수도 구간별(" + WB_REGIONS.incheon.tierText + "), 물이용부담금 170원/㎥, 15mm 기본요금 990원입니다. 인천은 15mm 계량기 기준이므로 다른 구경은 고지서의 기본요금을 확인하세요. ";
    } else {
      note = "직접 입력한 기본요금과 단가로 계산했습니다. 하수도가 사용량 구간별 누진인 지역은 이 계산기(단일 단가)와 고지서가 다를 수 있습니다. ";
    }
    if (period === 2) note += "2개월 고지 사용량 " + fmt(usage) + "㎥를 한 달 몫 " + fmt(monthUsage) + "㎥로 나눠 항목마다 10원 미만을 버린 뒤 2개월 치로 계산했습니다. ";
    else note += "한 달 사용량 " + fmt(monthUsage) + "㎥ 기준으로 항목마다 10원 미만을 버렸습니다. ";
    note += "수도요금에는 부가가치세가 없습니다. 감면(기초생활수급·다자녀·전자고지 등)과 누수 조정, 아파트 단지 일괄계약은 반영하지 않았습니다.";

    paint(r, {
      total: fmt(bill),
      sub: regionName + " · " + (region === "seoul" ? diamKey + "mm · " : "15mm 기준 · ") + (period === 2 ? "2개월 고지 (월 " + fmt(monthUsage) + "㎥)" : "월 " + fmt(monthUsage) + "㎥") + (region === "seoul" ? " · " + yearKey + "년 하수도 " + m.sewageRate + "원/㎥" : ""),
      base: won(m.base) + " (" + (region === "seoul" ? diamKey + "mm" : region === "custom" ? "입력값" : "15mm") + ")",
      water: won(m.water) + " (" + fmt(monthUsage) + "㎥ × " + m.waterRate + "원)",
      sewage: sewageTxt,
      load: won(m.load) + " (" + fmt(monthUsage) + "㎥ × " + m.loadRate + "원)",
      monthly: won(m.monthly),
      bill: won(bill) + " (" + period + "개월)",
      unit: fmt(Math.round(m.monthly / monthUsage)) + "원/㎥",
      cut: cutTxt,
      next: nextTxt,
      sewRate: sewRateTxt,
      table: { html: rows + rows2 },
      note: note
    });
  }

  /* ---------------- 55. 아동수당·부모급여 총수령액 ---------------- */
  var CA_REGIONS = {
    metro: { name: "수도권", amt: 100000 },
    nonmetro: { name: "비수도권", amt: 105000 },
    depopA: { name: "인구감소지역(우대)", amt: 110000 },
    depopB: { name: "인구감소지역(특별)", amt: 120000 }
  };
  var CA_NOW_Y = 2026, CA_NOW_M = 12;

  function caParts(m, care, rate) {
    var out = { child: 0, parent: 0, care: 0, parentCash: 0, parentVoucher: 0, cash: 0, voucher: 0, total: 0 };
    if (m < 0 || m > 155) return out;
    out.child = rate;
    out.total += rate;
    out.cash += rate;
    if (m < 24) {
      var amt = m < 12 ? 1000000 : 500000;
      out.parent = amt;
      out.total += amt;
      if (care === "daycare") {
        if (m < 12) { out.parentVoucher = 584000; out.parentCash = amt - 584000; }
        else { out.parentVoucher = amt; out.parentCash = 0; }
      } else {
        out.parentCash = amt;
      }
      out.cash += out.parentCash;
      out.voucher += out.parentVoucher;
    }
    if (care === "home" && m >= 24 && m < 86) {
      out.care = 100000;
      out.total += 100000;
      out.cash += 100000;
    }
    return out;
  }

  function caYmAdd(by, bm, addM) {
    var idx = by * 12 + (bm - 1) + addM;
    return { y: Math.floor(idx / 12), m: idx % 12 + 1 };
  }

  function calcChildAllowance(f, r) {
    var by = Math.round(num(f, "birthY")), bm = Math.round(num(f, "birthM"));
    if (!by || !bm) return showError(r, "출생 연도와 월을 선택해 주세요.");
    if (by < 2017 || by > 2026 || bm < 1 || bm > 12) return showError(r, "2017년 이후 출생아를 선택해 주세요.");
    var ageMonths = (CA_NOW_Y - by) * 12 + (CA_NOW_M - bm);
    if (ageMonths < 0) return showError(r, "아직 태어나지 않은 달이 선택되어 계산할 수 없습니다.");
    if (ageMonths > 155) return showError(r, "2026년 12월 기준 만 13세가 지나 아동수당 지급 대상이 아닙니다.");
    var care = val(f, "care") === "daycare" ? "daycare" : "home";
    var regKey = val(f, "region");
    var reg = CA_REGIONS[regKey] || CA_REGIONS.metro;
    var isDepop = reg.name.indexOf("인구감소") >= 0;
    var voucherAdd = isDepop && checked(f, "voucher") ? 10000 : 0;
    var rate = reg.amt + voucherAdd;
    ok(r);

    var cur = caParts(ageMonths, care, rate);
    var tot = { child: 0, parent: 0, care: 0, cash: 0, voucher: 0, total: 0 };
    var next12 = 0;
    for (var m = ageMonths; m <= 155; m++) {
      var p = caParts(m, care, rate);
      tot.child += p.child; tot.parent += p.parent; tot.care += p.care; tot.cash += p.cash; tot.voucher += p.voucher; tot.total += p.total;
      if (m < ageMonths + 12) next12 += p.total;
    }
    var y2026 = 0;
    for (var k = 1; k <= 12; k++) {
      var km = (2026 - by) * 12 + (k - bm);
      if (km >= 0 && km <= 155) y2026 += caParts(km, care, rate).total;
    }

    var ageTxt = ageMonths < 12 ? "생후 " + ageMonths + "개월" : Math.floor(ageMonths / 12) + "세 " + (ageMonths % 12) + "개월";
    var childEnd = caYmAdd(by, bm, 155);
    var parentEnd = caYmAdd(by, bm, 23);

    var curParentTxt;
    if (cur.parent <= 0) curParentTxt = "없음 (24개월 이후)";
    else if (care === "daycare") curParentTxt = won(cur.parent) + " (보육료 " + won(cur.parentVoucher) + (cur.parentCash > 0 ? " + 현금 " + won(cur.parentCash) : " · 현금 차액 없음") + ")";
    else curParentTxt = won(cur.parent) + " (현금)";

    var rows = '<table><thead><tr><th>연령</th><th>부모급여</th><th>아동수당</th><th>양육수당</th><th>연간 합계</th></tr></thead><tbody>';
    var firstAge = Math.floor(ageMonths / 12);
    for (var a = firstAge; a <= 12; a++) {
      var s = Math.max(ageMonths, a * 12);
      var e = Math.min(155, a * 12 + 11);
      var sum = { parent: 0, child: 0, care: 0, total: 0 };
      for (var mm = s; mm <= e; mm++) { var q = caParts(mm, care, rate); sum.parent += q.parent; sum.child += q.child; sum.care += q.care; sum.total += q.total; }
      var cnt = e - s + 1;
      rows += "<tr" + (a === firstAge ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + a + "세" + (a === 0 ? " (0~11개월)" : "") + (cnt < 12 ? " · " + cnt + "개월" : "") + "</td><td>" + (sum.parent ? manwon(sum.parent) : "—") + "</td><td>" + manwon(sum.child) + "</td><td>" + (sum.care ? manwon(sum.care) : "—") + "</td><td>" + manwon(sum.total) + "</td></tr>";
    }
    rows += "</tbody></table>";

    var rows2 = '<table><thead><tr><th>거주 지역</th><th>아동수당 월액</th><th>남은 기간 아동수당</th></tr></thead><tbody>';
    Object.keys(CA_REGIONS).forEach(function (k) {
      var rr = CA_REGIONS[k].amt;
      rows2 += "<tr" + (k === regKey ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + CA_REGIONS[k].name + "</td><td>" + fmt(rr) + "원</td><td>" + manwon(rr * (156 - ageMonths)) + "</td></tr>";
    });
    rows2 += "</tbody></table>";

    var note = "2026년 12월 19일 기준으로 지금부터 받을 수 있는 금액입니다. 아동수당은 2017년 이후 출생아가 만 13세 생일 전달까지 받고(아동수당법 부칙), 2026년 4월 지급분부터 만 9세 미만으로 넓어졌으며 2026년 1~3월분은 소급됐습니다. 지금 " + ageMonths + "개월 기준 남은 아동수당 " + (156 - ageMonths) + "개월분 " + manwon(tot.child) + "을 계산했습니다. ";
    if (care === "home") note += "가정양육이므로 부모급여를 현금으로 전액 받고, 24~85개월(62개월) 동안 가정양육수당 월 10만원을 더했습니다. ";
    else note += "어린이집 이용 시 부모급여는 0세 보육료 58만 4천원 + 현금 41만 6천원, 1세는 50만원 전액이 보육료 바우처로 지급됩니다(1세반 보육료 51만 5천원과의 차액 1만 5천원은 별도 보육료 지원). 24개월 이후에는 가정양육수당 대신 보육료가 지원되므로 양육수당은 넣지 않았습니다. ";
    note += "지역 추가지급(수도권 10만·비수도권 10만 5천·인구감소 우대 11만·특별 12만)은 2026년 4월부터 적용됐고, 인구감소지역에서 지역사랑상품권으로 받으면 월 1만원이 더해집니다. ";
    note += "2026년 제도와 금액이 그대로 유지된다고 가정했습니다. 2027년 금액 변동, 지자체 출산장려금, 농어촌·장애아동 양육수당, 이미 지난 달까지 받은 금액은 반영하지 않았습니다.";

    paint(r, {
      total: fmt(tot.total),
      sub: "2026년 12월 기준 · " + ageTxt + " · " + (care === "daycare" ? "어린이집 이용" : "가정양육") + " · " + reg.name + " 아동수당 " + fmt(rate) + "원/월" + (voucherAdd ? " (상품권 +1만 포함)" : ""),
      curParent: curParentTxt,
      curChild: won(cur.child),
      curCare: cur.care > 0 ? won(cur.care) + " (현금)" : (ageMonths < 24 && care === "home" ? "없음 (24개월부터)" : (care === "daycare" ? "없음 (보육료 지원)" : "없음 (86개월 이상)")),
      curCash: won(cur.cash),
      curVoucher: cur.voucher > 0 ? won(cur.voucher) : "없음",
      year2026: manwon(y2026),
      next12: manwon(next12),
      totChild: manwon(tot.child),
      totParent: manwon(tot.parent),
      totCare: manwon(tot.care),
      totCash: manwon(tot.cash),
      totVoucher: tot.voucher > 0 ? manwon(tot.voucher) : "없음",
      childEnd: childEnd.y + "년 " + childEnd.m + "월 (만 13세 생일 전달)",
      parentEnd: parentEnd.y + "년 " + parentEnd.m + "월 (24개월 직전)",
      table: { html: rows + rows2 },
      note: note
    });
  }

  /* ---------------- 56. 이사 비용·중개·등기 부대비용 ---------------- */
  var MV_BASE = [[8, 300000, 500000], [15, 500000, 800000], [24, 750000, 1250000], [34, 1050000, 1750000], [44, 1450000, 2400000], [55, 2000000, 3200000]];
  var MV_BANDS = [["원룸 (10평 이하)", 0, 10, 300000, 500000], ["투룸 (15평 안팎)", 10, 18, 500000, 800000], ["20평대", 18, 27, 750000, 1250000], ["30평대", 27, 37, 1050000, 1750000], ["40평대", 37, 47, 1450000, 2400000], ["50평 이상", 47, 999, 2000000, 3200000]];
  var MV_LOAD = { small: [0.9, 0.95], normal: [1, 1], large: [1.1, 1.2] };
  var MV_WHEN = { weekday: [1, 1], weekend: [1.1, 1.2], peakw: [1.1, 1.2], peakboth: [1.2, 1.3] };
  var MV_SALE = [[50000000, 0.006, 250000], [200000000, 0.005, 800000], [900000000, 0.004, 0], [1200000000, 0.005, 0], [1500000000, 0.006, 0], [Infinity, 0.007, 0]];
  var MV_RENT = [[50000000, 0.005, 200000], [100000000, 0.004, 300000], [600000000, 0.003, 0], [1200000000, 0.004, 0], [1500000000, 0.005, 0], [Infinity, 0.006, 0]];
  var MV_SALE_LABEL = ["5,000만원 미만", "5,000만~2억원 미만", "2억~9억원 미만", "9억~12억원 미만", "12억~15억원 미만", "15억원 이상"];
  var MV_RENT_LABEL = ["5,000만원 미만", "5,000만~1억원 미만", "1억~6억원 미만", "6억~12억원 미만", "12억~15억원 미만", "15억원 이상"];

  function mvBase(py) {
    if (py <= MV_BASE[0][0]) {
      var r0 = py / MV_BASE[0][0];
      return [MV_BASE[0][1] * r0, MV_BASE[0][2] * r0];
    }
    for (var i = 0; i < MV_BASE.length - 1; i++) {
      var a = MV_BASE[i], b = MV_BASE[i + 1];
      if (py <= b[0]) {
        var t = (py - a[0]) / (b[0] - a[0]);
        return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      }
    }
    var last = MV_BASE[MV_BASE.length - 1];
    return [last[1], last[2]];
  }

  function mvLadder(floors) {
    if (floors <= 5) return [120000, 180000];
    if (floors <= 10) return [150000, 210000];
    if (floors <= 15) return [180000, 240000];
    if (floors <= 20) return [220000, 310000];
    return [300000, 400000];
  }

  function mvBand(amount, table) {
    for (var i = 0; i < table.length; i++) { if (amount < table[i][0]) return i; }
    return table.length - 1;
  }

  function mvRound10k(n) { return Math.round(n / 10000) * 10000; }

  function mvBondRatio(std, metro) {
    if (std < 20000000) return 0;
    if (std < 50000000) return 13;
    if (std < 100000000) return metro ? 19 : 14;
    if (std < 160000000) return metro ? 21 : 16;
    if (std < 260000000) return metro ? 23 : 18;
    if (std < 600000000) return metro ? 26 : 21;
    return metro ? 31 : 26;
  }

  function mvLawyerBase(base) {
    if (base <= 50000000) return 210000;
    if (base <= 100000000) return 210000 + (base - 50000000) * 10 / 10000;
    if (base <= 300000000) return 260000 + (base - 100000000) * 9 / 10000;
    if (base <= 500000000) return 440000 + (base - 300000000) * 8 / 10000;
    if (base <= 1000000000) return 600000 + (base - 500000000) * 7 / 10000;
    if (base <= 2000000000) return 950000 + (base - 1000000000) * 5 / 10000;
    if (base <= 20000000000) return 1450000 + (base - 2000000000) * 4 / 10000;
    return 8650000 + (base - 20000000000) * 1 / 10000;
  }

  function calcMovingCost(f, r) {
    var ladder = val(f, "ladder");
    var deal = val(f, "deal");
    showWhen(f, [deal, ladder]);
    var labelEl = document.getElementById("mv-amount-label");
    if (labelEl) labelEl.textContent = deal === "jeonse" ? "전세보증금" : "매매가";

    var py = num(f, "pyeong"), km = num(f, "dist");
    if (py < 3 || py > 150) return showError(r, "평수는 3~150평 사이로 입력해 주세요.");
    if (km < 0 || km > 1000) return showError(r, "이사 거리는 0~1,000km 사이로 입력해 주세요.");
    var loadKey = val(f, "load");
    if (!MV_LOAD[loadKey]) loadKey = "normal";
    var whenKey = val(f, "when");
    if (!MV_WHEN[whenKey]) whenKey = "weekday";
    var loadLabel = loadKey === "small" ? "짐 적음" : (loadKey === "large" ? "짐 많음" : "짐 보통");
    var whenLabel = whenKey === "weekday" ? "평일 비수기" : (whenKey === "weekend" ? "주말·손 없는 날" : (whenKey === "peakw" ? "성수기 평일" : "성수기 주말·손 없는 날"));

    var base = mvBase(py);
    var dLow = Math.max(0, (km - 30) / 25) * 80000;
    var dHigh = Math.max(0, (km - 30) / 25) * 120000;
    var lad = ladder === "both" ? 2 : (ladder === "one" ? 1 : 0);
    var floors = Math.round(num(f, "floors")) || 10;
    var ladRange = mvLadder(floors);
    var loadL = MV_LOAD[loadKey][0], loadH = MV_LOAD[loadKey][1], whenL = MV_WHEN[whenKey][0], whenH = MV_WHEN[whenKey][1];
    var moveLow = mvRound10k((base[0] + dLow) * loadL * whenL + lad * ladRange[0]);
    var moveHigh = mvRound10k((base[1] + dHigh) * loadH * whenH + lad * ladRange[1]);
    if (moveHigh < moveLow) moveHigh = moveLow;
    var moveMid = mvRound10k((moveLow + moveHigh) / 2);

    var amount = num(f, "amount"), deposit = num(f, "deposit"), monthly = num(f, "monthly");
    var dealAmount = 0, basis = "";
    if (deal === "monthly") {
      if (monthly <= 0) return showError(r, "월세를 입력해 주세요.");
      dealAmount = deposit + monthly * 100;
      basis = "보증금 + 월세×100";
      if (dealAmount < 50000000) { dealAmount = deposit + monthly * 70; basis = "보증금 + 월세×70"; }
    } else {
      if (amount <= 0) return showError(r, "매매가 또는 전세보증금을 입력해 주세요.");
      dealAmount = amount;
      basis = deal === "sale" ? "매매가 기준" : "전세보증금 기준";
    }

    var tb = deal === "sale" ? MV_SALE : MV_RENT;
    var labels = deal === "sale" ? MV_SALE_LABEL : MV_RENT_LABEL;
    var band = mvBand(dealAmount, tb);
    var rate = tb[band][1], limit = tb[band][2];
    var cap = Math.floor((limit > 0 ? Math.min(dealAmount * rate, limit) : dealAmount * rate) + 1e-6);
    var agreed = num(f, "agree");
    var fee = agreed > 0 ? Math.floor(Math.min(dealAmount * agreed / 100, cap) + 1e-6) : cap;
    var vatRate = num(f, "vat") / 100;
    var vat = Math.floor(fee * vatRate + 1e-6);
    var feeTotal = fee + vat;

    var acq = 0, edu = 0, agri = 0, stamp = 0, bondBuy = 0, bondCost = 0, regFee = 0, lawyerBaseFee = 0, lawyerAgency = 0, lawyerVat = 0, lawyerTotal = 0, regTotal = 0, std = 0, ratio = 0, acqRate = 0;
    if (deal === "sale") {
      var price = amount;
      std = num(f, "stdPrice") > 0 ? num(f, "stdPrice") : price;
      acqRate = haStdRate(price);
      acq = floor10(price * acqRate);
      edu = floor10(acq * 0.1);
      if (val(f, "area") === "big") agri = floor10(price * 0.002);
      stamp = price <= 100000000 ? 0 : (price <= 1000000000 ? 150000 : 350000);
      var metro = val(f, "region") !== "other";
      ratio = mvBondRatio(std, metro);
      if (ratio > 0) {
        var raw = std * ratio / 1000;
        bondBuy = Math.floor(raw / 10000) * 10000 + ((raw % 10000) >= 5000 ? 10000 : 0);
        bondCost = floor10(bondBuy * num(f, "bond") / 100);
      }
      regFee = 15000;
      lawyerBaseFee = Math.floor(mvLawyerBase(price));
      lawyerAgency = 100000 + 50000 + (bondBuy > 0 ? 40000 : 0) + 40000 + 6000;
      lawyerVat = floor10((lawyerBaseFee + lawyerAgency) * 0.1);
      lawyerTotal = checked(f, "lawyer") ? (lawyerBaseFee + lawyerAgency + lawyerVat) : 0;
      regTotal = acq + edu + agri + stamp + bondCost + regFee + lawyerTotal;
    }
    ok(r);
    var total = moveMid + feeTotal + regTotal;

    var moveRangeTxt = won(moveLow) + " ~ " + won(moveHigh) + " (중간 " + won(moveMid) + ")";
    var moveBasisTxt = fmt(py) + "평 · " + fmt(km) + "km · " + loadLabel + " · " + whenLabel + (km > 30 ? " · 거리 추가 " + won(Math.round(dLow)) + "~" + won(Math.round(dHigh)) : " · 거리 추가 없음");
    var ladderTxt = ladder === "none" || !lad ? "사용 안 함 (엘리베이터)" : (lad === 2 ? "양쪽 " : "한쪽 ") + floors + "층 · " + won(ladRange[0]) + "~" + won(ladRange[1]) + (lad === 2 ? " (총 " + won(ladRange[0] * 2) + "~" + won(ladRange[1] * 2) + ")" : "");
    var feeTxt = agreed > 0 ? "협의 " + agreed + "% = " + won(fee) + " (상한 " + won(cap) + ")" : won(cap);

    var rows = '<table><thead><tr><th>평수 구간</th><th>포장이사 예상 범위</th></tr></thead><tbody>';
    MV_BANDS.forEach(function (b) {
      var on = py >= b[1] && py < b[2];
      rows += "<tr" + (on ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + b[0] + "</td><td>" + fmt(b[3]) + "원 ~ " + fmt(b[4]) + "원</td></tr>";
    });
    rows += "</tbody></table>";

    var rows2 = '<table><thead><tr><th>거래금액</th><th>상한요율</th><th>한도액</th></tr></thead><tbody>';
    for (var i = 0; i < labels.length; i++) {
      rows2 += "<tr" + (i === band ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + labels[i] + "</td><td>" + (Math.round(tb[i][1] * 1000) / 10) + "%</td><td>" + (tb[i][2] > 0 ? fmt(tb[i][2]) + "원" : "—") + "</td></tr>";
    }
    rows2 += "</tbody></table>";

    var rows3 = "";
    if (deal === "sale") {
      rows3 = '<table><thead><tr><th>1주택 취득가액</th><th>취득세율</th></tr></thead><tbody>';
      var std6 = 0.01, std6to9 = haRateText(haStdRate(Math.min(amount, 900000000))), std9 = 0.03;
      var curBand = amount <= 600000000 ? 0 : (amount <= 900000000 ? 1 : 2);
      rows3 += "<tr" + (curBand === 0 ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>6억원 이하</td><td>" + haRateText(std6) + "</td></tr>";
      rows3 += "<tr" + (curBand === 1 ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>6억원 초과 9억원 이하</td><td>(취득가액 × 2 ÷ 3억원 − 3)% · 현재 " + std6to9 + "</td></tr>";
      rows3 += "<tr" + (curBand === 2 ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>9억원 초과</td><td>" + haRateText(std9) + "</td></tr></tbody></table>";
    }

    var note = "포장이사 범위는 2026년 이사 견적 플랫폼과 업체 공개 시세를 바탕으로 한 참고값입니다. 평수 기준 " + won(base[0]) + "~" + won(base[1]) + "에 거리 추가(30km 초과 25km당 8만~12만원), 짐·날짜 배율, 사다리차를 반영해 1만원 단위로 반올림했습니다. 실제 견적은 방문 확인 후 정해지므로 같은 조건으로 3곳 이상 비교하세요. ";
    note += "중개보수는 " + (deal === "sale" ? "매매" : deal === "jeonse" ? "전세" : "월세") + " 거래의 " + (deal === "sale" ? "매매가" : deal === "jeonse" ? "전세보증금" : "월세 환산 거래금액(" + basis + ")") + " " + won(dealAmount) + "을 기준으로 상한요율 " + (Math.round(rate * 10000) / 100) + "%" + (limit > 0 ? "(한도 " + fmt(limit) + "원)" : "") + "를 적용해 한쪽 상한 " + won(cap) + "을 구했습니다. ";
    if (agreed > 0) note += "입력한 협의 요율이 상한을 넘으면 상한으로 잘랐습니다. ";
    note += "부가세는 중개사무소 과세유형에 따른 금액이고, 매매는 매도인·매수인, 임대차는 임대인·임차인이 각각 같은 기준으로 냅니다. ";
    if (deal === "sale") {
      note += "등기는 1주택 표준세율 기준입니다. 취득세 " + haRateText(acqRate) + "(" + won(acq) + ") + 지방교육세 " + won(edu) + (agri > 0 ? " + 농어촌특별세 " + won(agri) : "") + ", 인지세 " + (stamp > 0 ? won(stamp) : "없음(1억원 이하 면제)") + ", 국민주택채권(시가표준액 " + won(std) + " × " + ratio + "/1,000 = 매입 " + won(bondBuy) + " × 할인율 → 부담 " + won(bondCost) + ")";
      note += ", 등기신청수수료 " + won(regFee) + ", 법무사 보수 " + (checked(f, "lawyer") ? "기본보수 상한 " + won(lawyerBaseFee) + " + 대행료 " + won(lawyerAgency) + " + 부가세 " + won(lawyerVat) + " = " + won(lawyerTotal) : "미포함(직접 등기)") + "을 더해 등기 부대비용 합계 " + won(regTotal) + "입니다. ";
      note += "생애최초 감면·다주택 중과·법인 취득·지분 거래는 반영하지 않았습니다. 국민주택채권 할인율은 매일 바뀌므로 잔금일 우리은행 고시값을 넣으세요. ";
    } else {
      note += "전세·월세 거래는 소유권 이전이 없어 취득세와 등기 부대비용을 넣지 않았습니다. 전세권 설정 등기를 따로 하면 등록면허세(전세금의 0.2%)와 지방교육세(그 20%)가 들고, 대항력은 전입신고와 확정일자로 확보합니다. ";
    }
    note += "총 예상비용은 포장이사 중간값 + 중개보수 한쪽 합계 + 등기 부대비용 합계입니다.";

    paint(r, {
      total: fmt(total),
      sub: "포장이사 " + fmt(moveLow) + "~" + fmt(moveHigh) + "원 · 중개 " + won(feeTotal) + (deal === "sale" ? " · 등기 " + won(regTotal) : " · 등기 없음") + " (한쪽 기준)",
      moveRange: moveRangeTxt,
      moveMid: won(moveMid),
      moveBasis: moveBasisTxt,
      ladderOut: ladderTxt,
      dealAmount: won(dealAmount) + " (" + basis + ")",
      rate: (Math.round(rate * 10000) / 100) + "%" + (limit > 0 ? " (한도 " + fmt(limit) + "원)" : ""),
      fee: feeTxt,
      vat: vat > 0 ? won(vat) + " (" + (vatRate * 100) + "%)" : "없음",
      feeTotal: won(feeTotal) + " (양쪽 " + won(feeTotal * 2) + ")",
      acq: deal === "sale" ? won(acq) + " (" + haRateText(acqRate) + ")" : "매매만 해당",
      edu: deal === "sale" ? won(edu) : "매매만 해당",
      agri: deal === "sale" ? (agri > 0 ? won(agri) : "해당 없음 (85㎡ 이하)") : "매매만 해당",
      stamp: deal === "sale" ? (stamp > 0 ? won(stamp) : "없음 (1억원 이하 면제)") : "매매만 해당",
      bondOut: deal === "sale" ? (bondBuy > 0 ? "매입 " + won(bondBuy) + " → 부담 " + won(bondCost) + " (" + ratio + "/1,000 · " + num(f, "bond") + "%)" : "매입 대상 아님 (2천만원 미만)") : "매매만 해당",
      lawyerOut: deal === "sale" ? (checked(f, "lawyer") ? won(lawyerTotal) + " (기본 " + fmt(lawyerBaseFee) + " + 대행 " + fmt(lawyerAgency) + " + VAT " + fmt(lawyerVat) + ")" : "미포함 (직접 등기)") : "매매만 해당",
      regFee: deal === "sale" ? won(regFee) + " (전자표준양식)" : "매매만 해당",
      regTotal: deal === "sale" ? won(regTotal) : "매매만 해당",
      table: { html: rows + rows2 + rows3 },
      note: note
    });
  }

  /* ---------------- 57. 연말정산 환급·추가납부 ---------------- */
  var YT_BRACKETS = [
    [14000000, 0.06, 0],
    [50000000, 0.15, 1260000],
    [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000],
    [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000],
    [Infinity, 0.45, 65940000]
  ];
  function ytBracketTax(base) {
    for (var i = 0; i < YT_BRACKETS.length; i++) {
      var b = YT_BRACKETS[i];
      if (base <= b[0]) return Math.max(0, Math.floor(base * b[1] - b[2]));
    }
    return 0;
  }

  function calcYearendTax(f, r) {
    var gross = num(f, "gross");
    if (gross <= 0) return showError(r, "총급여를 입력해 주세요.");
    if (gross > 2000000000) return showError(r, "총급여는 20억원 이하로 입력해 주세요.");
    var family = Math.max(1, Math.min(11, Math.round(num(f, "family")) || 1));
    var child20 = Math.max(0, Math.min(10, Math.round(num(f, "child20")) || 0));
    var childtax = Math.max(0, Math.min(10, Math.round(num(f, "childtax")) || 0));
    var credit = Math.max(0, num(f, "credit"));
    var debit = Math.max(0, num(f, "debit"));
    var market = Math.max(0, num(f, "market"));
    var transit = Math.max(0, num(f, "transit"));
    var cultureInput = Math.max(0, num(f, "culture"));
    var medical = Math.max(0, num(f, "medical"));
    var education = Math.max(0, num(f, "education"));
    var rentInput = Math.max(0, num(f, "rent"));
    var pensionInput = Math.max(0, num(f, "pension"));
    var withheldIn = Math.max(0, num(f, "withheld"));

    /* 근로소득공제 (소득세법 제47조) */
    var wd;
    if (gross <= 5000000) wd = gross * 0.7;
    else if (gross <= 15000000) wd = 3500000 + (gross - 5000000) * 0.4;
    else if (gross <= 45000000) wd = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) wd = 12000000 + (gross - 45000000) * 0.05;
    else wd = 14750000 + (gross - 100000000) * 0.02;
    wd = Math.floor(Math.min(wd, 20000000));
    var earned = gross - wd;

    /* 4대보험 근로자 부담 — 2026년 요율(급여 실수령액 계산기와 같은 방식) */
    var monthly = gross / 12;
    var pensionBase = Math.min(Math.max(Math.floor(monthly / 1000) * 1000, 410000), 6590000);
    var pensionM = floor10(pensionBase * 0.0475);
    var healthRaw = Math.floor(monthly * 0.0719);
    var healthTotalM = Math.min(Math.max(healthRaw, 20160), 9183480);
    var healthM = Math.floor(healthTotalM / 2);
    var careM = floor10(healthM * 0.9448 / 7.19);
    var employM = floor10(monthly * 0.009);
    var pensionDed = pensionM * 12;
    var specialIns = (healthM + careM + employM) * 12;

    var basicDed = 1500000 * family;

    /* 신용카드 등 소득공제 (2026년 사용분) */
    var under70 = gross <= 70000000;
    var culture = under70 ? cultureInput : 0;
    var threshold = Math.floor(gross * 0.25);
    var totalUse = credit + debit + market + transit + culture;
    var appliedCard = credit * 0.15 + debit * 0.30 + culture * 0.30 + market * 0.40 + transit * 0.40;
    var cut = 0.15 * Math.min(threshold, credit);
    var left = Math.max(0, threshold - credit);
    cut += 0.30 * Math.min(left, debit + culture);
    left = Math.max(0, left - debit - culture);
    cut += 0.40 * Math.min(left, market + transit);
    var rawCard = Math.max(0, appliedCard - cut);
    var cardBase = under70
      ? (child20 === 0 ? 3000000 : child20 === 1 ? 3500000 : 4000000)
      : (child20 === 0 ? 2500000 : child20 === 1 ? 2750000 : 3000000);
    var cardExtraCap = under70 ? 3000000 : 2000000;
    var cardExtraAvail = market * 0.40 + transit * 0.40 + culture * 0.30;
    var cardExtra = Math.min(Math.max(rawCard - cardBase, 0), Math.min(cardExtraCap, cardExtraAvail));
    var cardDed = Math.floor(Math.min(rawCard, cardBase) + cardExtra);

    /* 자녀세액공제 (2026년 귀속: 만 9세 이상 20세 이하, 2017년생 제외) */
    var childCredit = 0;
    if (childtax === 1) childCredit = 250000;
    else if (childtax === 2) childCredit = 550000;
    else if (childtax >= 3) childCredit = 550000 + (childtax - 2) * 400000;

    /* 연금계좌 세액공제 */
    var lowRate = gross <= 55000000;
    var pensionCap = Math.min(pensionInput, 9000000);
    var pensionCredit = Math.floor(pensionCap * (lowRate ? 0.165 : 0.132));

    /* 월세 세액공제 (2026년 귀속 연 1,000만원 한도) */
    var rentEligible = gross <= 80000000;
    var rentBase = rentEligible ? Math.min(rentInput, 10000000) : 0;
    var rentRate = gross <= 55000000 ? 0.17 : 0.15;
    var rentCredit = Math.floor(rentBase * rentRate);

    /* 의료비·교육비 세액공제 */
    var medFloor = Math.floor(gross * 0.03);
    var medBase = Math.max(0, medical - medFloor);
    var medCredit = Math.floor(medBase * 0.15);
    var eduCredit = Math.floor(education * 0.15);

    function ytOption(useSpecial) {
      var taxable = Math.max(0, Math.floor(earned - basicDed - pensionDed - (useSpecial ? specialIns : 0) - cardDed));
      var computed = ytBracketTax(taxable);
      var wcRaw = computed <= 1300000 ? computed * 0.55 : 715000 + (computed - 1300000) * 0.30;
      var wcLimit;
      if (gross <= 33000000) wcLimit = 740000;
      else if (gross <= 70000000) wcLimit = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
      else if (gross <= 120000000) wcLimit = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
      else wcLimit = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
      var workerCredit = Math.floor(Math.min(wcRaw, wcLimit));
      var credits = workerCredit + childCredit + pensionCredit + (useSpecial ? (rentCredit + medCredit + eduCredit) : 130000);
      var creditApplied = Math.min(credits, computed);
      return { taxable: taxable, computed: computed, workerCredit: workerCredit, credits: credits, creditApplied: creditApplied, decision: computed - creditApplied };
    }
    var optA = ytOption(true);
    var optB = ytOption(false);
    var useSpecial = optA.decision <= optB.decision;
    var chosen = useSpecial ? optA : optB;
    ok(r);

    /* 기납부세액 — 입력이 없으면 2026년 간이세액표로 추정 */
    var found = ganiLookup(monthly, family);
    var childCut = child20 === 1 ? 20830 : child20 === 2 ? 45830 : child20 >= 3 ? 45830 + (child20 - 2) * 33330 : 0;
    var monthTax = Math.max(0, found.tax - childCut);
    var estWithheld = monthTax * 12;
    var withheldIsEst = withheldIn <= 0;
    var withheld = withheldIsEst ? estWithheld : withheldIn;
    var withheldLocal = Math.floor(withheld * 0.1);
    var decisionLocal = Math.floor(chosen.decision * 0.1);
    var diff = withheld - chosen.decision;
    var diffLocal = withheldLocal - decisionLocal;
    var diffTotal = diff + diffLocal;

    var verdict = diffTotal > 0 ? "예상 환급" : diffTotal < 0 ? "예상 추가납부" : "환급·추가납부 없음";
    function ytSigned(n) { return n > 0 ? "환급 " + won(n) : n < 0 ? "추가납부 " + won(-n) : "0원"; }

    var rows = '<table><thead><tr><th>구분</th><th>특별공제 적용</th><th>표준세액공제 13만원</th></tr></thead><tbody>';
    rows += "<tr><td>과세표준</td><td>" + fmt(optA.taxable) + "</td><td>" + fmt(optB.taxable) + "</td></tr>";
    rows += "<tr><td>산출세액</td><td>" + fmt(optA.computed) + "</td><td>" + fmt(optB.computed) + "</td></tr>";
    rows += "<tr><td>근로소득세액공제</td><td>" + fmt(optA.workerCredit) + "</td><td>" + fmt(optB.workerCredit) + "</td></tr>";
    rows += "<tr><td>세액공제 합계</td><td>" + fmt(optA.creditApplied) + "</td><td>" + fmt(optB.creditApplied) + "</td></tr>";
    rows += "<tr" + (useSpecial ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>결정세액</td><td>" + fmt(optA.decision) + "</td><td>" + fmt(optB.decision) + "</td></tr>";
    rows += "</tbody></table>";

    var note = "2026년 귀속(2027년 1~2월 연말정산) 기준으로 계산한 추정치입니다. ";
    note += useSpecial
      ? "특별소득공제(건강·장기요양·고용보험료)와 특별세액공제를 적용하는 편이 표준세액공제 13만원보다 유리해 그쪽을 적용했습니다. "
      : "표준세액공제 13만원을 적용하는 편이 더 유리해 특별소득공제와 의료비·교육비·월세 세액공제는 빼고 계산했습니다. ";
    note += "4대보험료 공제는 2026년 요율로 추정했고(국민연금 " + won(pensionDed) + ", 건강·장기요양·고용 " + won(specialIns) + "), ";
    if (withheldIsEst) note += "기납부 소득세는 " + found.source + " 기준으로 월 " + won(monthTax) + " × 12개월을 추정했습니다. ";
    else note += "기납부 소득세는 입력한 금액 " + won(withheld) + "을 썼습니다. ";
    if (rentInput > 0 && !rentEligible) note += "총급여가 8,000만원을 넘어 월세 세액공제는 적용되지 않았습니다. ";
    if (!lowRate && pensionInput > 0) note += "총급여가 5,500만원을 넘어 연금계좌 세액공제율 13.2%를 적용했습니다. ";
    if (childtax > 0) note += "자녀세액공제는 2026년 귀속 대상(만 9세 이상 20세 이하, 2017년생 제외) " + childtax + "명 기준 " + won(childCredit) + "입니다. ";
    if (!under70 && cultureInput > 0) note += "총급여 7,000만원 초과로 문화체육 사용분 " + won(cultureInput) + "은 카드 공제에서 빠졌습니다. ";
    if (totalUse <= threshold) note += "신용카드 등 사용액이 최저사용금액 " + won(threshold) + "에 못 미쳐 카드 소득공제는 0원입니다. ";
    note += "기부금·보장성 보험료·주택자금 공제, 의료비·교육비 한도는 반영하지 않았습니다. 실제 결정세액은 회사 연말정산과 국세청 간소화 자료에 따라 달라질 수 있습니다.";

    paint(r, {
      total: fmt(Math.abs(diffTotal)),
      sub: verdict + " · 결정세액 " + won(chosen.decision) + " · 기납부 " + won(withheld) + (withheldIsEst ? " (간이세액표 추정)" : " (입력값)"),
      verdict: verdict,
      incomeDiff: ytSigned(diff),
      localDiff: ytSigned(diffLocal),
      decision: won(chosen.decision),
      decisionLocal: won(decisionLocal),
      computed: won(chosen.computed),
      taxable: won(chosen.taxable),
      earnedDed: won(wd),
      basicDed: won(basicDed) + " (" + family + "명 × 150만원)",
      pensionDed: won(pensionDed) + " (추정)",
      specialIns: useSpecial ? won(specialIns) + " (추정)" : "0원 (표준세액공제 선택)",
      cardDed: won(cardDed),
      totalCredit: won(chosen.creditApplied),
      workerCredit: won(chosen.workerCredit),
      childCredit: childtax > 0 ? won(childCredit) : "0원",
      pensionCredit: won(pensionCredit) + (pensionInput > 9000000 ? " (900만원 한도)" : ""),
      rentCredit: rentCredit > 0 ? won(rentCredit) : "0원",
      medCredit: medCredit > 0 ? won(medCredit) : "0원",
      eduCredit: eduCredit > 0 ? won(eduCredit) : "0원",
      standardCredit: useSpecial ? "0원 (특별공제 적용)" : "130,000원",
      withheld: won(withheld) + (withheldIsEst ? " (간이세액표 추정)" : " (입력값)"),
      withheldLocal: won(withheldLocal),
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 58. 신용점수·대출 금리 차이 ---------------- */
  var CS_BANDS = [
    { label: "900점 초과", min: 901, bank: 6.42, savings: 12.94 },
    { label: "801~900점", min: 801, bank: 7.16, savings: 13.90 },
    { label: "701~800점", min: 701, bank: 8.10, savings: 14.55 },
    { label: "601~700점", min: 601, bank: 9.27, savings: 14.73 },
    { label: "501~600점", min: 501, bank: 9.07, savings: 15.65 },
    { label: "401~500점", min: 401, bank: 8.86, savings: 19.67 },
    { label: "301~400점", min: 301, bank: 10.78, savings: 17.80 },
    { label: "300점 이하", min: 0, bank: 9.36, savings: 17.12 }
  ];

  function csMonthly(P, annualRate, n, method) {
    var r = annualRate / 100 / 12;
    var monthly, totalInterest;
    if (method === "principal") {
      monthly = P / n + P * r;
      totalInterest = P * r * (n + 1) / 2;
    } else if (method === "bullet") {
      monthly = P * r;
      totalInterest = P * r * n;
    } else {
      monthly = r > 0 ? P * r / (1 - Math.pow(1 + r, -n)) : P / n;
      totalInterest = monthly * n - P;
    }
    return { monthly: monthly, totalInterest: Math.max(0, totalInterest) };
  }

  function calcCreditScoreLoan(f, r) {
    var amount = num(f, "amount"), term = Math.round(num(f, "term")), score = num(f, "score");
    if (amount <= 0) return showError(r, "대출 금액을 입력해 주세요.");
    if (term < 1 || term > 40) return showError(r, "대출 기간은 1~40년 사이로 입력해 주세요.");
    if (score < 0 || score > 1000) return showError(r, "신용점수는 0~1,000점 사이로 입력해 주세요.");
    var myRateIn = num(f, "myRate");
    if (myRateIn < 0 || myRateIn > 40) return showError(r, "실제 금리는 0~40% 사이로 입력해 주세요.");
    var n = term * 12;
    var method = val(f, "method");
    if (method !== "principal" && method !== "bullet") method = "equal";
    var methodName = method === "principal" ? "원금균등" : method === "bullet" ? "만기일시" : "원리금균등";
    var isBank = val(f, "sector") !== "savings";
    var sectorName = isBank ? "은행권" : "저축은행";
    var band = CS_BANDS[CS_BANDS.length - 1];
    for (var i = 0; i < CS_BANDS.length; i++) {
      if (score >= CS_BANDS[i].min) { band = CS_BANDS[i]; break; }
    }
    var rate = isBank ? band.bank : band.savings;
    var topRate = isBank ? CS_BANDS[0].bank : CS_BANDS[0].savings;
    var otherRate = isBank ? band.savings : band.bank;
    var otherName = isBank ? "저축은행" : "은행권";
    var my = csMonthly(amount, rate, n, method);
    var top = csMonthly(amount, topRate, n, method);
    var other = csMonthly(amount, otherRate, n, method);
    var plus1 = csMonthly(amount, rate + 1, n, method);
    var actualOut = "입력 안 함";
    if (myRateIn > 0) {
      var actual = csMonthly(amount, myRateIn, n, method);
      var ad = actual.totalInterest - my.totalInterest;
      actualOut = "연 " + myRateIn + "% · 월 " + won(actual.monthly) + " · 총이자 " + won(actual.totalInterest) + " (구간 중앙값 대비 " + (ad > 0 ? "+" : ad < 0 ? "−" : "") + won(Math.abs(ad)) + ")";
    }
    ok(r);

    var rows = '<table><thead><tr><th>신용점수 구간</th><th>금리</th><th>월 상환액</th><th>총 이자</th><th>내 구간 대비 총이자</th></tr></thead><tbody>';
    CS_BANDS.forEach(function (b) {
      var br = isBank ? b.bank : b.savings;
      var c = csMonthly(amount, br, n, method);
      var d = c.totalInterest - my.totalInterest;
      rows += "<tr" + (b === band ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + b.label + "</td><td>" + br.toFixed(2) + "%</td><td>" + fmt(c.monthly) + "원</td><td>" + fmt(c.totalInterest) + "원</td><td>" + (Math.abs(d) < 1 ? "—" : (d > 0 ? "+" : "−") + fmt(Math.abs(d)) + "원") + "</td></tr>";
    });
    rows += "</tbody></table>";

    var note = "2026년 11월 금융감독원 금융상품통합비교공시 개인신용대출의 신용점수 구간별 대출금리 중앙값으로 계산했습니다. " + sectorName + " " + band.label + " 구간은 연 " + rate.toFixed(2) + "%입니다. ";
    if (method === "principal") note += "원금균등은 첫 달 상환액을 표시하고 매달 조금씩 줄어듭니다. ";
    if (method === "bullet") note += "만기일시는 매달 이자만 내고 마지막 달에 원금과 이자를 함께 냅니다. ";
    note += "표의 ‘내 구간 대비 총이자’는 내 구간보다 많으면 +, 적으면 −입니다. 공시 금리는 해당 구간에 실제 취급된 대출의 평균적 수준이고, 실제 금리는 소득·직장·재직기간·기존 부채·우대조건에 따라 달라집니다. KCB와 NICE 점수는 서로 다를 수 있습니다.";

    paint(r, {
      total: fmt(my.monthly),
      sub: "신용점수 " + Math.round(score) + "점 · " + band.label + " · " + sectorName + " 중앙값 연 " + rate.toFixed(2) + "% · " + term + "년 " + methodName + (method === "principal" ? " · 첫 달 기준" : method === "bullet" ? " · 이자 기준" : ""),
      bandOut: band.label + " (" + Math.round(score) + "점)",
      rateOut: "연 " + rate.toFixed(2) + "% (" + sectorName + " 중앙값)",
      monthlyOut: won(my.monthly) + (method === "principal" ? " (첫 달)" : method === "bullet" ? " (월 이자)" : ""),
      interestOut: won(my.totalInterest),
      totalOut: won(amount + my.totalInterest),
      topRate: "연 " + topRate.toFixed(2) + "%",
      topDiffMonth: Math.abs(my.monthly - top.monthly) < 1 ? "0원 (최상위 구간)" : "+" + won(my.monthly - top.monthly) + " 더 냄",
      topDiffTotal: Math.abs(my.totalInterest - top.totalInterest) < 1 ? "0원 (최상위 구간)" : "+" + won(my.totalInterest - top.totalInterest) + " 더 씀",
      onePcTotal: "+" + won(plus1.totalInterest - my.totalInterest) + " (연 " + (rate + 1).toFixed(2) + "% 기준)",
      otherOut: "연 " + otherRate.toFixed(2) + "% · 월 " + won(other.monthly) + " · 총이자 " + won(other.totalInterest) + " (" + otherName + ")",
      myRateOut: actualOut,
      table: { html: rows },
      note: note
    });
  }

  /* ---------------- 59. 청약 예치금·월납입 인정액 ---------------- */
  var HS_DEPOSIT = {
    seoul: [3000000, 6000000, 10000000, 15000000],
    metro: [2500000, 4000000, 7000000, 10000000],
    city: [2000000, 3000000, 4000000, 5000000]
  };
  var HS_REGION_LABEL = { seoul: "서울·부산", metro: "기타 광역시", city: "기타 시·군" };
  var HS_AREA_LABEL = ["85㎡ 이하", "102㎡ 이하", "135㎡ 이하", "모든 면적"];
  var HS_AREA_IDX = { "85": 0, "102": 1, "135": 2, all: 3 };
  var HS_ZONE = {
    capital: { label: "수도권", months: 12, pays: 12 },
    noncapital: { label: "수도권 외", months: 6, pays: 6 },
    regulated: { label: "투기과열지구·청약과열지역", months: 24, pays: 24 }
  };

  function calcHousingSubscriptionFee(f, r) {
    var monthly = num(f, "monthly"), months = Math.round(num(f, "months"));
    if (monthly < 20000 || monthly > 500000) return showError(r, "월 납입액은 2만원 이상 50만원 이하로 입력해 주세요.");
    if (months < 1 || months > 600) return showError(r, "납입 기간은 1~600개월 사이로 입력해 주세요.");
    var region = val(f, "region");
    if (!HS_DEPOSIT[region]) region = "seoul";
    var areaKey = val(f, "area");
    if (HS_AREA_IDX[areaKey] === undefined) areaKey = "85";
    var areaIdx = HS_AREA_IDX[areaKey];
    var zoneKey = val(f, "zone");
    if (!HS_ZONE[zoneKey]) zoneKey = "capital";
    var zone = HS_ZONE[zoneKey];
    ok(r);

    var paid = monthly * months;
    var recMonthly = Math.min(monthly, 250000);
    var recTotal = recMonthly * months;
    var excessMonthly = Math.max(0, monthly - 250000);
    var excessTotal = paid - recTotal;
    var need = HS_DEPOSIT[region][areaIdx];
    var short = Math.max(0, need - paid);
    var monthsToNeed = short > 0 ? Math.ceil(short / monthly) : 0;
    var reached = paid >= need;
    var periodOk = months >= zone.months && months >= zone.pays;
    var future5 = recMonthly * 60;
    var annualPaid = Math.min(monthly * 12, 3000000);
    var taxDeduct = Math.floor(annualPaid * 0.4);

    var rows = '<table><thead><tr><th>전용면적</th><th>서울·부산</th><th>기타 광역시</th><th>기타 시·군</th></tr></thead><tbody>';
    for (var a = 0; a < 4; a++) {
      rows += "<tr" + (a === areaIdx ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + HS_AREA_LABEL[a] + "</td>";
      ["seoul", "metro", "city"].forEach(function (rg) {
        rows += "<td" + (rg === region && a === areaIdx ? ' style="font-weight:700"' : "") + ">" + fmt(HS_DEPOSIT[rg][a]) + "원</td>";
      });
      rows += "</tr>";
    }
    rows += "</tbody></table>";

    var rows2 = '<table><thead><tr><th>월 납입액</th><th>월 인정액</th><th>5년(60회) 인정액</th><th>10년(120회) 인정액</th></tr></thead><tbody>';
    [100000, 200000, 250000, 300000, 500000].forEach(function (m) {
      var rec = Math.min(m, 250000);
      rows2 += "<tr" + (m === Math.round(monthly) ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + fmt(m) + "원</td><td>" + fmt(rec) + "원</td><td>" + fmt(rec * 60) + "원</td><td>" + fmt(rec * 120) + "원</td></tr>";
    });
    rows2 += "</tbody></table>";

    var note = "2026년 현행 「주택공급에 관한 규칙」 기준입니다. 국민주택 저축총액은 월납입금 25만원까지만 인정되어 실제 납입 " + won(paid) + " 중 " + won(recTotal) + "이 인정됩니다." + (excessTotal > 0 ? " 한도 때문에 " + won(excessTotal) + "은 인정되지 않습니다. " : " ");
    note += "민영주택 예치기준은 " + HS_REGION_LABEL[region] + " 거주자 " + HS_AREA_LABEL[areaIdx] + " 기준 " + won(need) + "이며, 통장 잔액(넣은 금액 전액)을 기준으로 봅니다. ";
    if (reached) note += "현재 납입액으로 예치금 요건은 충족합니다. ";
    else note += "예치금까지 " + won(short) + "이 부족합니다. ";
    if (!periodOk) note += "1순위 가입기간·납입횟수 요건이 아직 부족합니다. ";
    note += "이자, 선납·연체 처리, 2024년 11월 1일 이전 10만원 한도 회차, 미성년자 60회·가점 5년 한도는 반영하지 않았습니다.";

    paint(r, {
      total: fmt(recTotal),
      sub: "실제 납입 " + won(paid) + " · 월 인정 " + won(recMonthly) + " × " + months + "개월 · 민영 예치기준 " + won(need) + (reached ? " 충족" : "까지 " + won(short) + " 부족"),
      paid: won(paid),
      recMonthly: won(recMonthly) + (monthly > 250000 ? " (한도 적용)" : ""),
      excessMonthly: excessMonthly > 0 ? won(excessMonthly) : "없음",
      recTotal: won(recTotal),
      excessTotal: excessTotal > 0 ? won(excessTotal) : "없음",
      regionArea: HS_REGION_LABEL[region] + " · " + HS_AREA_LABEL[areaIdx],
      need: won(need),
      status: reached ? "충족 (잔액 " + won(paid) + ")" : "부족 (" + won(short) + " 모자람)",
      short: reached ? "없음" : won(short),
      monthsToNeed: reached ? "이미 충족" : "약 " + monthsToNeed + "개월 (월 " + won(monthly) + "씩)",
      zoneReq: zone.label + " " + zone.months + "개월·" + zone.pays + "회 이상",
      periodStatus: periodOk ? "충족 (" + months + "개월·" + months + "회)" : "부족 (" + Math.max(0, zone.months - months) + "개월·" + Math.max(0, zone.pays - months) + "회 부족)",
      future5: won(future5) + " (월 " + won(recMonthly) + " × 60개월)",
      taxDeduct: "최대 " + won(taxDeduct) + " (연 납입 " + won(monthly * 12) + "의 40%, 300만원 한도)",
      table: { html: rows + rows2 },
      note: note
    });
  }

  /* ---------------- 60. 양육비 산정기준표 ---------------- */
  var CP_AVG = [
    [621000, 752000, 945000, 1098000, 1245000, 1401000, 1582000, 1789000, 1997000, 2095000, 2207000],
    [631000, 759000, 949000, 1113000, 1266000, 1422000, 1598000, 1807000, 2017000, 2116000, 2245000],
    [648000, 767000, 959000, 1140000, 1292000, 1479000, 1614000, 1850000, 2065000, 2137000, 2312000],
    [667000, 782000, 988000, 1163000, 1318000, 1494000, 1630000, 1887000, 2137000, 2180000, 2405000],
    [679000, 790000, 998000, 1280000, 1423000, 1598000, 1711000, 1984000, 2159000, 2223000, 2476000],
    [703000, 957000, 1227000, 1402000, 1604000, 1794000, 1964000, 2163000, 2246000, 2540000, 2883000]
  ];
  var CP_LOW = [
    [264000, 687000, 849000, 1022000, 1172000, 1324000, 1492000, 1686000, 1894000, 2047000, 2152000],
    [268000, 696000, 855000, 1032000, 1190000, 1345000, 1511000, 1703000, 1913000, 2067000, 2181000],
    [272000, 708000, 864000, 1050000, 1217000, 1386000, 1547000, 1733000, 1958000, 2102000, 2225000],
    [281000, 725000, 886000, 1076000, 1241000, 1407000, 1563000, 1759000, 2013000, 2159000, 2293000],
    [295000, 735000, 895000, 1140000, 1352000, 1511000, 1655000, 1848000, 2072000, 2192000, 2350000],
    [319000, 831000, 1093000, 1315000, 1504000, 1700000, 1880000, 2064000, 2205000, 2394000, 2712000]
  ];
  var CP_HIGH = [
    [686000, 848000, 1021000, 1171000, 1323000, 1491000, 1685000, 1893000, 2046000, 2151000, null],
    [695000, 854000, 1031000, 1189000, 1344000, 1510000, 1702000, 1912000, 2066000, 2180000, null],
    [707000, 863000, 1049000, 1216000, 1385000, 1546000, 1732000, 1957000, 2101000, 2224000, null],
    [724000, 885000, 1075000, 1240000, 1406000, 1562000, 1758000, 2012000, 2158000, 2292000, null],
    [734000, 894000, 1139000, 1351000, 1510000, 1654000, 1847000, 2071000, 2191000, 2349000, null],
    [830000, 1092000, 1314000, 1503000, 1699000, 1879000, 2063000, 2204000, 2393000, 2711000, null]
  ];
  var CP_AGE_LABEL = ["0~2세", "3~5세", "6~8세", "9~11세", "12~14세", "15~18세"];
  var CP_BAND_LABEL = ["200만원 미만", "200~300만원 미만", "300~400만원 미만", "400~500만원 미만", "500~600만원 미만", "600~700만원 미만", "700~800만원 미만", "800~900만원 미만", "900~1,000만원 미만", "1,000~1,200만원 미만", "1,200만원 이상"];
  var CP_MIN = [264000, 268000, 272000, 281000, 295000, 319000];

  function cpAgeIndex(age) { return age <= 2 ? 0 : age <= 5 ? 1 : age <= 8 ? 2 : age <= 11 ? 3 : age <= 14 ? 4 : 5; }

  function calcChildSupportGuide(f, r) {
    var payer = Math.max(0, num(f, "payer")), carer = Math.max(0, num(f, "carer"));
    if (payer + carer <= 0) return showError(r, "부모의 월 세전 소득을 입력해 주세요.");
    var ages = [];
    var a1 = Math.round(num(f, "age1")), a2 = Math.round(num(f, "age2")), a3 = Math.round(num(f, "age3"));
    if (a1 >= 0 && a1 <= 18) ages.push(a1);
    if (a2 >= 0 && a2 <= 18) ages.push(a2);
    if (a3 >= 0 && a3 <= 18) ages.push(a3);
    if (!ages.length) return showError(r, "자녀 나이를 선택해 주세요.");
    var region = val(f, "region");
    var regionFactor = region === "city" ? 1.079 : region === "rural" ? 0.835 : 1;
    var regionOut = region === "city" ? "도시 ×1.079 (해설서 참고)" : region === "rural" ? "농어촌 ×0.835 (해설서 참고)" : "적용 안 함 (×1)";
    var addon = Math.max(0, num(f, "medical")) + Math.max(0, num(f, "education"));
    ok(r);

    var combined = payer + carer;
    var band;
    if (combined < 2000000) band = 0;
    else if (combined < 12000000) band = Math.min(9, Math.floor(combined / 1000000) - 1);
    else band = 10;

    var sumAvg = 0, sumLow = 0, sumHigh = 0, highOpen = false;
    var usedIdx = [];
    var childRows = '<table><thead><tr><th>자녀</th><th>나이 구간</th><th>표준양육비(평균)</th><th>양육비 구간</th></tr></thead><tbody>';
    ages.forEach(function (age, idx) {
      var ai = cpAgeIndex(age);
      usedIdx.push(ai);
      var avg = CP_AVG[ai][band], low = CP_LOW[ai][band], high = CP_HIGH[ai][band];
      sumAvg += avg;
      sumLow += low;
      if (high === null) highOpen = true; else sumHigh += high;
      childRows += "<tr><td>자녀 " + (idx + 1) + " (만 " + age + "세)</td><td>" + CP_AGE_LABEL[ai] + "</td><td>" + fmt(avg) + "원</td><td>" + fmt(low) + "원 ~ " + (high === null ? "이상" : fmt(high) + "원") + "</td></tr>";
    });
    childRows += "</tbody></table>";
    if (highOpen) sumHigh = sumAvg;

    var countFactor = ages.length === 1 ? 1.065 : ages.length >= 3 ? 0.783 : 1;
    var adjustedTotal = Math.round(sumAvg * countFactor * regionFactor + addon);
    var lowerTotal = sumLow * countFactor * regionFactor + addon;
    var upperTotal = sumHigh * countFactor * regionFactor + addon;
    var share = payer / combined;
    var sharePct = Math.round(share * 1000) / 10;
    var payerAmt = Math.round(adjustedTotal * share);
    var carerAmt = adjustedTotal - payerAmt;
    var rangeLow = Math.round(lowerTotal * share);
    var rangeHigh = Math.round(upperTotal * share);
    var minSupport = 0;
    usedIdx.forEach(function (ai) { minSupport += CP_MIN[ai]; });

    var rows2 = '<table><thead><tr><th>자녀 나이 구간</th><th>표준양육비(평균)</th><th>양육비 구간</th></tr></thead><tbody>';
    for (var ai = 0; ai < 6; ai++) {
      var h = CP_HIGH[ai][band];
      rows2 += "<tr" + (usedIdx.indexOf(ai) >= 0 ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + CP_AGE_LABEL[ai] + "</td><td>" + fmt(CP_AVG[ai][band]) + "원</td><td>" + fmt(CP_LOW[ai][band]) + "원 ~ " + (h === null ? "이상" : fmt(h) + "원") + "</td></tr>";
    }
    rows2 += "</tbody></table>";

    var note = "서울가정법원 2021년 양육비 산정기준표(2022.3.1 시행, 2026년 현행)를 기준으로 계산한 참고액입니다. ";
    note += "부모 합산 월 세전소득 " + won(combined) + "은 " + CP_BAND_LABEL[band] + " 구간이라 자녀별 평균양육비 합계 " + won(sumAvg) + "을 썼습니다. ";
    if (countFactor !== 1) note += "자녀 " + ages.length + "명에 따라 자녀 수 계수 ×" + countFactor + "를 반영했습니다. ";
    if (region !== "none") note += "거주지역 참고계수 ×" + regionFactor + "를 반영했습니다(해설서는 실제 물가 자료로 가감하는 것이 바람직하다고 봅니다). ";
    if (addon > 0) note += "고액 치료·교육비 " + won(addon) + "을 총액에 더했습니다. ";
    note += "비양육자 소득 비율 " + sharePct + "%(" + won(payer) + " ÷ " + won(combined) + ")를 곱한 금액이 비양육자 월 부담액입니다. ";
    if (payer <= 0 || carer <= 0) note += "한쪽 소득이 0원이면 실제로는 추정소득을 인정하거나 최저양육비 분담을 검토해야 하므로 이 결과를 그대로 쓰지 마세요. ";
    note += "산정기준표는 법적 구속력이 없고, 재산상황·개인회생·특수비용 등에 따라 법원이 달리 정할 수 있습니다.";

    paint(r, {
      total: fmt(payerAmt),
      sub: "부모 합산 " + manwon(combined) + " · 자녀 " + ages.length + "명(" + ages.map(function (a) { return "만 " + a + "세"; }).join("·") + ") · 비양육자 분담 " + sharePct + "% · 조정 후 양육비 " + manwon(adjustedTotal),
      combined: won(combined) + " (비양육자 " + won(payer) + " + 양육자 " + won(carer) + ")",
      bandOut: CP_BAND_LABEL[band],
      shareOut: sharePct + "% (" + won(payer) + " ÷ " + won(combined) + ")",
      stdSum: won(sumAvg) + " (자녀 1명당 평균 합계)",
      childFactor: ages.length + "명 → ×" + countFactor + (ages.length === 1 ? " (1명 가산)" : ages.length >= 3 ? " (3명 이상 감산)" : " (2명 기준)"),
      regionOut: regionOut,
      addon: addon > 0 ? won(addon) : "없음",
      totalSupport: won(adjustedTotal),
      payerAmount: won(payerAmt),
      carerAmount: won(carerAmt),
      rangeOut: "비양육자 " + won(rangeLow) + " ~ " + won(rangeHigh) + (highOpen ? " (1,200만원 이상 구간은 상한 없음)" : ""),
      annual: won(payerAmt * 12),
      minSupport: won(minSupport) + " (자녀별 최저양육비 합계)",
      table: { html: childRows + rows2 },
      note: note
    });
  }

  /* ---------------- 61. 전기차 충전비 vs 주유비·유지비 ---------------- */
  var VG_PRESET = {
    slow: { label: "공공 완속(30kW 미만)", rate: 295.0 },
    mid: { label: "공공 중속(30~50kW)", rate: 307.2 },
    fast: { label: "공공 급속(50~100kW)", rate: 325.6 },
    fast2: { label: "공공 급속(100~200kW)", rate: 348.4 },
    ultra: { label: "공공 초급속(200kW 이상)", rate: 393.1 }
  };
  var VG_SEASON = { other: "기타계절", summer: "하계(7~8월)", winter: "동계(12~2월)" };

  function vgHome(houseUse, evMonthly, season) {
    var before = ebCompute("low", season, houseUse, 5.0);
    var after = ebCompute("low", season, houseUse + evMonthly, 5.0);
    var inc = after.total - before.total;
    return { before: before.total, after: after.total, delta: inc, rate: evMonthly > 0 ? inc / evMonthly : 0 };
  }

  function calcEvVsGas(f, r) {
    var charge = val(f, "charge") || "slow";
    showWhen(f, [charge]);
    var km = num(f, "km");
    var years = Math.round(num(f, "years"));
    var eff = num(f, "eff");
    var iceEff = num(f, "iceEff");
    var fuelPrice = num(f, "fuelPrice");
    var cc = Math.round(num(f, "cc"));
    var icIns = num(f, "icIns"), evIns = num(f, "evIns");
    var maint = num(f, "maint"), evMaint = num(f, "evMaint");
    if (km <= 0 || km > 200000) return showError(r, "연 주행거리는 1~200,000km 사이로 입력해 주세요.");
    if (years < 1) years = 1;
    if (eff <= 0 || eff > 20) return showError(r, "전비는 0~20km/kWh 사이로 입력해 주세요.");
    if (iceEff <= 0 || iceEff > 60) return showError(r, "내연기관 연비는 0~60km/L 사이로 입력해 주세요.");
    if (fuelPrice <= 0) return showError(r, "유류 단가를 입력해 주세요.");
    if (cc < 500 || cc > 7000) return showError(r, "배기량은 500~7,000cc 사이로 입력해 주세요.");
    if (icIns < 0 || evIns < 0 || maint < 0 || evMaint < 0) return showError(r, "보험료·정비비는 0원 이상이어야 합니다.");

    var evMonthlyKwh = km / eff / 12;
    var season = val(f, "season");
    if (!VG_SEASON[season]) season = "other";
    var houseUse = num(f, "houseUse");
    var evRate, evRateText, homeInfo = null;
    if (charge === "home") {
      if (houseUse <= 0 || houseUse > 5000) return showError(r, "우리 집 월 전기사용량은 1~5,000kWh 사이로 입력해 주세요.");
      if (houseUse + evMonthlyKwh > 20000) return showError(r, "월 전기사용량이 너무 큽니다. 주행거리나 사용량을 확인해 주세요.");
      homeInfo = vgHome(houseUse, evMonthlyKwh, season);
      evRate = homeInfo.rate;
      evRateText = "집 충전 환산 " + evRate.toFixed(1) + "원/kWh (" + VG_SEASON[season] + " · 월 " + fmt(houseUse) + "kWh → " + fmt(houseUse + evMonthlyKwh) + "kWh)";
    } else if (charge === "custom") {
      evRate = num(f, "rate");
      if (evRate <= 0 || evRate > 2000) return showError(r, "충전 단가는 0~2,000원/kWh 사이로 입력해 주세요.");
      evRateText = "직접 입력 " + evRate.toFixed(1) + "원/kWh";
    } else {
      var pre = VG_PRESET[charge] || VG_PRESET.slow;
      evRate = pre.rate;
      evRateText = pre.label + " " + pre.rate.toFixed(1) + "원/kWh";
    }
    ok(r);

    var evKwh = km / eff;
    var evEnergyYear = evKwh * evRate;
    var iceL = km / iceEff;
    var icEnergyYear = iceL * fuelPrice;
    var evTax = 130000;
    var perCc = cc <= 1000 ? 80 : (cc <= 1600 ? 140 : 200);
    var icBase = cc * perCc;
    var icEdu = floor10(icBase * 0.3);
    var icTax = icBase + icEdu;

    var evYear = evEnergyYear + evTax + evIns + evMaint;
    var icYear = icEnergyYear + icTax + icIns + maint;
    var evTotal = evYear * years, icTotal = icYear * years;
    var save = icTotal - evTotal;
    var energyDiff = icEnergyYear - evEnergyYear;
    var evKm = evYear / km, icKm = icYear / km;

    var homeUseForTable = houseUse >= 1 ? houseUse : 350;
    var homeRow = vgHome(homeUseForTable, evMonthlyKwh, season);
    var tableRows = [
      { key: "slow", label: "공공 완속 (30kW 미만)", rate: VG_PRESET.slow.rate },
      { key: "mid", label: "공공 중속 (30~50kW)", rate: VG_PRESET.mid.rate },
      { key: "fast", label: "공공 급속 (50~100kW)", rate: VG_PRESET.fast.rate },
      { key: "fast2", label: "공공 급속 (100~200kW)", rate: VG_PRESET.fast2.rate },
      { key: "ultra", label: "공공 초급속 (200kW 이상)", rate: VG_PRESET.ultra.rate },
      { key: "home", label: "집 충전 (주택용 누진 반영)", rate: homeRow.rate }
    ];
    var tbl = '<table><thead><tr><th>충전 방법</th><th>단가</th><th>연 충전비</th><th>' + years + '년 충전비</th><th>연 유류비 대비</th></tr></thead><tbody>';
    tableRows.forEach(function (row) {
      var yCost = evKwh * row.rate;
      var d = icEnergyYear - yCost;
      tbl += "<tr" + (charge === row.key ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + row.label + "</td><td>" + row.rate.toFixed(1) + "원</td><td>" + fmt(yCost) + "원</td><td>" + fmt(yCost * years) + "원</td><td>" + (d >= 0 ? "−" : "+") + fmt(Math.abs(d)) + "원</td></tr>";
    });
    tbl += "</tbody></table>";

    var note = "연 " + fmt(km) + "km 주행 기준입니다. 전기차는 " + fmt(evKwh) + "kWh(전비 " + eff + "km/kWh), 내연기관은 " + fmt(iceL) + "L(연비 " + iceEff + "km/L)를 씁니다. ";
    if (charge === "home" && homeInfo) {
      note += "집 충전은 월 " + fmt(houseUse) + "kWh에서 " + fmt(houseUse + evMonthlyKwh) + "kWh로 늘었을 때 전기요금이 " + won(homeInfo.before) + "에서 " + won(homeInfo.after) + "로 " + won(homeInfo.delta) + " 늘어난 것을 충전량으로 나눈 단가입니다. ";
    }
    note += "전기차 자동차세는 본세 10만원 + 지방교육세 3만원 = 13만원, 내연기관 자동차세는 " + fmt(cc) + "cc × " + perCc + "원 + 지방교육세 30% = " + won(icTax) + "입니다. ";
    note += "보험료·정비비는 입력한 참고값이고 차값·보조금·감가상각·할부이자는 넣지 않았습니다. 겨울철 전비 하락(20~30%)과 유가 변동은 직접 값을 바꿔 확인하세요. ";
    note += "전기차 취득세는 2026년 12월 31일까지 최대 140만원 감면됩니다.";

    paint(r, {
      eyebrow: save >= 0 ? "비교 기간 전기차 절감액" : "비교 기간 전기차 추가 비용",
      total: fmt(Math.abs(save)),
      sub: years + "년 총 유지비 전기차 " + won(evTotal) + " vs 내연기관 " + won(icTotal) + " · 연 " + fmt(km) + "km 기준",
      evRateOut: evRateText,
      evEnergy: won(evEnergyYear) + " (연 " + fmt(evKwh) + "kWh × " + evRate.toFixed(1) + "원)",
      icEnergy: won(icEnergyYear) + " (연 " + fmt(iceL) + "L × " + fmt(fuelPrice) + "원)",
      energyDiff: energyDiff >= 0 ? "전기차가 연 " + won(energyDiff) + " 적음" : "전기차가 연 " + won(-energyDiff) + " 많음",
      evTax: won(evTax) + " (본세 10만 + 교육세 3만)",
      icTax: won(icTax) + " (" + fmt(cc) + "cc × " + perCc + "원 + 교육세 30%)",
      evYear: won(evYear) + " (충전 " + won(evEnergyYear) + " + 세금 " + won(evTax) + " + 보험 " + won(evIns) + " + 정비 " + won(evMaint) + ")",
      icYear: won(icYear) + " (유류 " + won(icEnergyYear) + " + 세금 " + won(icTax) + " + 보험 " + won(icIns) + " + 정비 " + won(maint) + ")",
      perKm: Math.round(evKm) + "원 / " + Math.round(icKm) + "원",
      evTotal: won(evTotal) + " (" + years + "년)",
      icTotal: won(icTotal) + " (" + years + "년)",
      monthly: won(evYear / 12) + " / " + won(icYear / 12),
      acq: "최대 1,400,000원 (2026.12.31까지)",
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 62. 풍차돌리기 적금 ---------------- */
  function calcWindmill(f, r) {
    var P = num(f, "monthly");
    var annual = num(f, "rate");
    var N = Math.round(num(f, "months"));
    var compound = val(f, "rateMode") === "compound";
    var taxKey = val(f, "tax") || "general";
    if (P <= 0) return showError(r, "매달 새로 넣는 돈을 입력해 주세요.");
    if (annual < 0 || annual > 20) return showError(r, "연 이자율은 0~20% 사이로 입력해 주세요.");
    if (N < 1 || N > 60) return showError(r, "총 가입 기간은 1~60개월 사이로 입력해 주세요.");
    ok(r);

    var term = 12;
    var rm = annual / 100 / 12;
    var acctPrincipal = P * term;
    var acctInterest;
    if (rm <= 0) acctInterest = 0;
    else if (compound) acctInterest = P * (1 + rm) * (Math.pow(1 + rm, term) - 1) / rm - acctPrincipal;
    else acctInterest = P * rm * term * (term + 1) / 2;
    acctInterest = Math.max(0, acctInterest);
    var tAcct = depTax(acctInterest, taxKey);
    var acctNet = acctInterest - tAcct.tax;
    var acctTotal = acctPrincipal + acctNet;

    var totalPrincipal = acctPrincipal * N;
    var totalInterest = acctInterest * N;
    var totalTax = tAcct.tax * N;
    var totalNet = acctNet * N;
    var grandTotal = totalPrincipal + totalNet;
    var taxRate = taxKey === "exempt" ? 0 : taxKey === "general" ? 0.154 : taxKey === "ts95" ? 0.095 : 0.059;
    var afterTaxAnnual = annual * (1 - taxRate);
    var afterRate = totalPrincipal > 0 ? totalNet / totalPrincipal * 100 * 12 / term : 0;

    var rowsHtml = '<table><thead><tr><th>회차</th><th>가입</th><th>만기</th><th>납입 원금</th><th>세전 이자</th><th>이자소득세</th><th>세후 이자</th><th>만기 수령액</th></tr></thead><tbody>';
    for (var i = 1; i <= N; i++) {
      rowsHtml += "<tr" + (i === 1 ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + i + "호기</td><td>" + i + "개월차</td><td>" + (i + term) + "개월차</td><td>" + fmt(acctPrincipal) + "원</td><td>" + fmt(acctInterest) + "원</td><td>" + fmt(tAcct.tax) + "원</td><td>" + fmt(acctNet) + "원</td><td>" + fmt(acctTotal) + "원</td></tr>";
    }
    rowsHtml += "</tbody></table>";

    var note = "매달 " + won(P) + "씩 1년 만기 적금을 새로 만들어 총 " + N + "개를 부으면, 13개월차부터 매달 " + won(acctTotal) + "이 들어옵니다. ";
    note += "이자 방식은 " + (compound ? "월복리" : "단리(만기일시)") + ", 이자율은 연 " + annual + "%이고, 이자에 " + (taxKey === "exempt" ? "세금을 떼지 않았습니다(비과세)." : (taxRate * 100).toFixed(1) + "%를 뗍니다.") + " ";
    note += "적금 1개의 세전 이자는 " + won(acctInterest) + ", 세금은 " + won(tAcct.tax) + ", 세후 이자는 " + won(acctNet) + "입니다. ";
    note += "같은 금액을 같은 기간 예치하면 평균 예치기간이 같아 일반 적금과 이자 차이는 거의 없고, 대신 1년 뒤부터 매달 목돈이 들어옵니다. 만기금을 다시 넣지 않으면 풍차는 멈춥니다. 중도해지하면 약정이율을 받지 못하고, 같은 금융회사 예금자보호 한도는 1인당 원금과 이자를 합쳐 5,000만원입니다.";

    paint(r, {
      total: fmt(acctTotal),
      sub: "월 " + won(P) + " × 12개월 · 세후 이자 " + won(acctNet) + " · 총 " + N + "개 적금이면 총 납입 " + manwon(totalPrincipal),
      monthlyOut: won(P) + " (매달 1개 적금)",
      acctPrincipal: won(acctPrincipal) + " (" + fmt(P) + "원 × 12개월)",
      acctInterest: won(acctInterest),
      acctTax: won(tAcct.tax) + " (" + (taxKey === "exempt" ? "비과세" : "세율 " + (taxRate * 100).toFixed(1) + "%") + ")",
      acctNet: won(acctNet),
      firstMaturity: "가입 13개월차 (1호기 만기) · 이후 매달",
      countOut: N + "개 (매달 1개씩)",
      totalPrincipal: won(totalPrincipal),
      totalInterest: won(totalInterest),
      totalTax: won(totalTax),
      totalNet: won(totalNet),
      grandTotal: won(grandTotal),
      afterTaxRate: annual + "% → " + afterTaxAnnual.toFixed(2) + "% (세후)",
      afterRate: afterRate.toFixed(2) + "% (1호기 납입 원금 기준)",
      table: { html: rowsHtml },
      note: note
    });
  }

  /* ---------------- 63. 비상금·목돈 모으기 목표 ---------------- */
  function efRequired(goal, current, annual, n) {
    var rm = annual / 100 / 12;
    var fvCur = current * Math.pow(1 + rm, n);
    var remain = goal - fvCur;
    if (remain <= 0) return 0;
    if (rm <= 0) return remain / n;
    return remain * rm / (Math.pow(1 + rm, n) - 1);
  }
  function efFuture(current, monthly, annual, n) {
    var rm = annual / 100 / 12;
    if (rm <= 0) return current + monthly * n;
    return current * Math.pow(1 + rm, n) + monthly * ((Math.pow(1 + rm, n) - 1) / rm);
  }
  function calcEmergencyFund(f, r) {
    var goal = num(f, "goal"), current = num(f, "current");
    var months = Math.round(num(f, "months")), annual = num(f, "rate");
    var income = num(f, "income"), save = num(f, "save");
    if (goal <= 0) return showError(r, "목표 금액을 입력해 주세요.");
    if (current < 0) return showError(r, "이미 모은 금액은 0원 이상이어야 합니다.");
    if (months < 1 || months > 600) return showError(r, "목표 기간은 1~600개월 사이로 입력해 주세요.");
    if (annual < 0 || annual > 20) return showError(r, "연 수익률은 0~20% 사이로 입력해 주세요.");
    if (income < 0 || save < 0) return showError(r, "월 생활비와 저축 가능액은 0원 이상이어야 합니다.");
    ok(r);

    var rm = annual / 100 / 12;
    var already = current >= goal;
    var pmt = already ? 0 : efRequired(goal, current, annual, months);
    var projected = already ? current * Math.pow(1 + rm, months) : efFuture(current, pmt, annual, months);
    var interest = already ? projected - current : goal - current - pmt * months;

    var saveMonths = null, saveBal = current;
    if (already) { saveMonths = 0; saveBal = current; }
    else if (save > 0) {
      for (var m = 1; m <= 1200; m++) {
        saveBal = saveBal * (1 + rm) + save;
        if (saveBal >= goal) { saveMonths = m; break; }
      }
    }
    var saveInterest = saveMonths !== null ? saveBal - current - save * saveMonths : 0;
    var saveText;
    if (saveMonths === 0) saveText = "이미 목표를 채웠습니다";
    else if (saveMonths === null) saveText = save > 0 ? "1,200개월(100년)로도 부족" : "월 저축 가능액을 입력해 주세요";
    else {
      var done = addMonths(new Date(), saveMonths);
      var yr = Math.floor(saveMonths / 12), mo = saveMonths % 12;
      var span = (yr ? yr + "년 " : "") + (mo ? mo + "개월" : "") || "0개월";
      saveText = saveMonths + "개월 (약 " + span.trim() + " 후 · " + done.getFullYear() + "년 " + (done.getMonth() + 1) + "월)";
    }

    var rec3 = income * 3, rec6 = income * 6;
    var hurry = efRequired(goal, current, annual, 12);

    var tbl = '<table><thead><tr><th>목표 기간</th><th>매달 모아야 할 금액</th><th>총 납입액</th><th>목표 시점 이자</th></tr></thead><tbody>';
    [6, 12, 24, 36, 60].forEach(function (n) {
      var req = already ? 0 : efRequired(goal, current, annual, n);
      var tot = req * n;
      var it = already ? current * Math.pow(1 + rm, n) - current : goal - current - tot;
      tbl += "<tr" + (n === months ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + n + "개월" + (n % 12 === 0 ? " (" + (n / 12) + "년)" : "") + "</td><td>" + fmt(req) + "원</td><td>" + fmt(tot) + "원</td><td>" + fmt(it) + "원</td></tr>";
    });
    tbl += "</tbody></table>";

    var note = already
      ? "이미 목표 금액을 채웠습니다. 지금 돈을 그대로 두면 " + months + "개월 뒤 " + won(projected) + "이 됩니다. "
      : "목표 " + won(goal) + "까지 " + months + "개월 남았고, 이미 모은 " + won(current) + "에 연 " + annual + "% 수익률을 적용하면 매달 " + won(pmt) + "씩 모아야 합니다. ";
    note += "이 계산은 매달 말 납입·월 복리 가정이고 이자소득세 15.4%는 떼지 않았습니다. ";
    if (income > 0) note += "월 생활비 " + won(income) + " 기준 권장 비상금은 3개월치 " + won(rec3) + ", 6개월치 " + won(rec6) + "입니다. 이 목표 금액은 월 생활비의 " + (goal / income).toFixed(1) + "개월치입니다. ";
    if (!already && save > 0 && saveMonths !== null) note += "매달 " + won(save) + "을 넣으면 " + saveMonths + "개월 뒤 목표를 넘어서고, 그때까지 이자는 약 " + won(saveInterest) + "입니다. ";
    note += "비상금은 파킹통장·MMF·수시입출금 예금처럼 바로 꺼낼 수 있는 곳에 두고, 예금자보호 한도(금융회사별 1인당 5,000만원)를 확인하세요.";

    paint(r, {
      total: fmt(pmt),
      sub: already ? "이미 목표 금액을 채웠습니다 · " + months + "개월 뒤 " + won(projected) : months + "개월 후 " + won(goal) + " 목표 · 현재 " + won(current) + " + 이자 " + won(interest),
      goalOut: won(goal),
      currentOut: won(current),
      remainOut: won(Math.max(0, goal - current)),
      monthsOut: months + "개월",
      interestOut: won(interest),
      projectedOut: won(projected),
      saveMonthsOut: saveText,
      saveInterestOut: saveMonths === null ? "—" : won(saveInterest),
      emergencyOut: "3개월 " + won(rec3) + " / 6개월 " + won(rec6),
      coverOut: income > 0 ? (goal / income).toFixed(1) + "개월치" : "월 생활비를 입력하세요",
      hurryOut: "매달 " + won(hurry),
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 64. 퇴직연금 DB형 vs DC형 ---------------- */
  function pdDcAt(salary, years, g, rate) {
    var rm = Math.pow(1 + rate, 1 / 12) - 1;
    var bal = 0;
    for (var y = 1; y <= years; y++) {
      var dep = salary * Math.pow(1 + g, y - 1) / 144;
      for (var m = 0; m < 12; m++) bal = bal * (1 + rm) + dep;
    }
    return bal;
  }
  function calcPensionDbDc(f, r) {
    var salary = num(f, "salary");
    var years = Math.round(num(f, "years"));
    var gIn = num(f, "growth"), rIn = num(f, "ret");
    if (salary <= 0) return showError(r, "첫해 연봉을 입력해 주세요.");
    if (years < 1 || years > 40) return showError(r, "근속 기간은 1~40년 사이로 입력해 주세요.");
    if (gIn < -10 || gIn > 20) return showError(r, "임금상승률은 -10~20% 사이로 입력해 주세요.");
    if (rIn < -10 || rIn > 30) return showError(r, "운용수익률은 -10~30% 사이로 입력해 주세요.");
    ok(r);

    var g = gIn / 100, rA = rIn / 100;
    var rm = Math.pow(1 + rA, 1 / 12) - 1;
    var balance = 0, contrib = 0;
    var yearly = [];
    for (var y = 1; y <= years; y++) {
      var annualWage = salary * Math.pow(1 + g, y - 1);
      var monthlyWage = annualWage / 12;
      var dep = monthlyWage / 12;
      var yearContrib = 0;
      for (var m = 0; m < 12; m++) {
        balance = balance * (1 + rm) + dep;
        yearContrib += dep;
      }
      contrib += yearContrib;
      yearly.push({ year: y, wage: annualWage, contrib: yearContrib, balance: balance, db: monthlyWage * y });
    }
    var finalMonthly = salary * Math.pow(1 + g, years - 1) / 12;
    var db = finalMonthly * years;
    var dc = balance;
    var diff = dc - db;
    var gain = dc - contrib;

    var lo = -0.5, hi = 0.5, breakEven = null;
    if (pdDcAt(salary, years, g, hi) >= db && pdDcAt(salary, years, g, lo) <= db) {
      for (var it = 0; it < 80; it++) {
        var mid = (lo + hi) / 2;
        if (pdDcAt(salary, years, g, mid) < db) lo = mid; else hi = mid;
      }
      breakEven = (lo + hi) / 2 * 100;
    }
    var sameRate = pdDcAt(salary, years, g, g) - db;
    var spread = rIn - gIn;

    var tbl = '<table><thead><tr><th>연차</th><th>연 임금총액</th><th>DC 연 부담금</th><th>DC 누적 적립금</th><th>그 해 퇴직 시 DB 퇴직금</th></tr></thead><tbody>';
    yearly.forEach(function (row) {
      tbl += "<tr" + (row.year === years ? ' style="background:rgba(255,255,255,.07)"' : "") + "><td>" + row.year + "년차</td><td>" + fmt(row.wage) + "원</td><td>" + fmt(row.contrib) + "원</td><td>" + fmt(row.balance) + "원</td><td>" + fmt(row.db) + "원</td></tr>";
    });
    tbl += "</tbody></table>";

    var note = "첫해 연봉 " + won(salary) + ", " + years + "년 근속, 임금상승률 연 " + gIn + "%, DC 운용수익률 연 " + rIn + "% 가정입니다. ";
    note += "DB형은 마지막 해 월 임금 " + won(finalMonthly) + " × " + years + "년 = " + won(db) + "이고, DC형은 사업주 부담금 " + won(contrib) + "에 운용수익 " + won(gain) + "이 더해진 " + won(dc) + "입니다. ";
    if (breakEven !== null) note += "DC형이 DB형과 같아지는 운용수익률은 연 " + breakEven.toFixed(2) + "%입니다. ";
    if (diff >= 0) note += "운용수익률이 임금상승률보다 높으면 DC형이, 낮으면 DB형이 유리해집니다. ";
    else note += "이 조건에서는 임금이 오르는 속도가 운용수익률보다 빨라 DB형이 더 많습니다. ";
    note += "DB형은 회사가 운용 책임을 지고(최소적립비율 100%), DC형은 근로자가 운용 책임을 집니다(연간 임금총액의 1/12 이상 사업주 납입). DB→DC 전환은 가능하지만 DC→DB는 안 됩니다. 세전 기준이며 퇴직소득세·IRP 이전·연금 수령 감면은 두 유형이 같습니다.";

    paint(r, {
      total: fmt(Math.abs(diff)),
      sub: (diff >= 0 ? "DC형이 " : "DB형이 ") + won(Math.abs(diff)) + " 더 많아요 · DB형 " + manwon(db) + " vs DC형 " + manwon(dc),
      dbOut: won(db) + " (" + years + "년 × 월 " + won(finalMonthly) + ")",
      dcOut: won(dc),
      diffOut: (diff >= 0 ? "+" : "−") + won(Math.abs(diff)) + " (DC − DB)",
      finalMonthly: won(finalMonthly) + " (" + years + "년차 월 임금)",
      contribOut: won(contrib) + " (연간 임금총액의 1/12)",
      gainOut: gain >= 0 ? won(gain) + " (수익률 연 " + rIn + "%)" : "−" + won(-gain) + " (운용손실)",
      breakEven: breakEven === null ? "—" : "연 " + breakEven.toFixed(2) + "%",
      spreadOut: (spread > 0 ? "+" : "") + spread.toFixed(1) + "%p (" + (spread > 0 ? "운용수익률이 더 높음" : spread < 0 ? "임금상승률이 더 높음" : "같음") + ")",
      sameRateOut: "DC " + won(db + sameRate) + " (DB 대비 " + (sameRate >= 0 ? "+" : "−") + won(Math.abs(sameRate)) + ")",
      table: { html: tbl },
      note: note
    });
  }


  /* ---------------- 65. 실손의료비 1~4세대 자기부담금 ---------------- */
  function smCalc(gen, sub, visit, org, g, n, already) {
    var res = { gSelf: 0, nSelf: 0, method: "", cap: "" };
    var total = g + n;
    var fx3 = org === "clinic" ? 10000 : org === "hospital" ? 15000 : org === "general" ? 15000 : org === "tertiary" ? 20000 : 8000;
    function alloc(d) {
      d = Math.max(0, Math.min(d, total));
      if (total > 0) { res.gSelf = d * g / total; res.nSelf = d * n / total; }
    }
    if (gen === "gen4") {
      if (visit === "inpatient") {
        var gs = g * 0.20, ns = n * 0.30;
        var rem = Math.max(0, 2000000 - already);
        if (gs > rem) { gs = Math.min(g, rem); res.cap = "급여 입원 자기부담 연간 200만원 한도"; }
        res.gSelf = gs; res.nSelf = ns;
        res.method = "급여 20% · 비급여 30% (입원은 최소공제 없음)";
      } else {
        var fx4 = (org === "general" || org === "tertiary") ? 20000 : 10000;
        var gs4 = Math.min(g, Math.max(g * 0.20, fx4));
        var ns4 = Math.min(n, Math.max(n * 0.30, 30000));
        if (g - gs4 > 200000) gs4 = g - 200000;
        if (n - ns4 > 200000) ns4 = n - 200000;
        res.gSelf = gs4; res.nSelf = ns4;
        res.method = "급여 max(20%, " + fmt(fx4) + "원) · 비급여 max(30%, 30,000원)";
        if (g - gs4 >= 200000 || n - ns4 >= 200000) res.cap = "통원 회당 보장한도 20만원";
      }
      return res;
    }
    if (gen === "gen1") {
      var r1 = sub === "life" ? 0.20 : 0;
      res.gSelf = g * r1; res.nSelf = n * r1;
      res.method = r1 ? "급여·비급여 합산 20% (가입 상품별 상이)" : "자기부담 0% (손해보험사 · 가입 상품별 상이)";
      return res;
    }
    var rg, rn, fixedOnly = false;
    if (gen === "gen3") {
      rg = sub === "sel2" ? 0.20 : 0.10; rn = 0.20;
    } else if (sub === "sel1") {
      rg = 0.10; rn = 0.10; fixedOnly = visit !== "inpatient";
    } else if (sub === "std") {
      rg = 0.20; rn = 0.20;
    } else {
      rg = 0.10; rn = 0.20;
    }
    if (visit === "inpatient") {
      var d = g * rg + n * rn;
      if (d > 2000000) { d = 2000000; res.cap = "입원 자기부담 연간 200만원 한도"; }
      alloc(d);
      res.method = "급여 " + Math.round(rg * 100) + "% · 비급여 " + Math.round(rn * 100) + "% (입원 · 연 200만원 한도)";
    } else {
      var rateD = g * rg + n * rn;
      var raw = fixedOnly ? fx3 : Math.max(fx3, rateD);
      if (total - raw > 300000) { raw = Math.max(0, total - 300000); res.cap = "통원 회당 보장한도 30만원"; }
      alloc(raw);
      res.method = fixedOnly ? ("통원 정액 공제 " + fmt(fx3) + "원")
        : ("통원 max(정액 " + fmt(fx3) + "원, 급여 " + Math.round(rg * 100) + "% + 비급여 " + Math.round(rn * 100) + "%)");
    }
    return res;
  }

  function smGrade(p) {
    if (p <= 0) return "1등급 · 할인 약 5% (직전 1년 비급여 보험금 없음)";
    if (p < 1000000) return "2등급 · 유지 (100만원 미만, 할인·할증 없음)";
    if (p < 1500000) return "3등급 · 할증 +100% (100만~150만원)";
    if (p < 3000000) return "4등급 · 할증 +200% (150만~300만원)";
    return "5등급 · 할증 +300% (300만원 이상)";
  }

  function calcSilsonMedical(f, r) {
    var gen = val(f, "gen") || "gen4";
    var visit = val(f, "visit") || "outpatient";
    showWhen(f, [gen, visit]);
    var sub = "";
    if (gen === "gen1") sub = val(f, "gen1") || "som";
    else if (gen === "gen2") sub = val(f, "gen2") || "std";
    else if (gen === "gen3") sub = val(f, "gen3") || "std";
    var org = val(f, "org") || "clinic";
    var cov = Math.max(0, num(f, "covered"));
    var non = Math.max(0, num(f, "noncovered"));
    if (cov <= 0 && non <= 0) return showError(r, "급여 또는 비급여 본인부담금을 입력해 주세요.");
    if (cov > 100000000 || non > 100000000) return showError(r, "진료비는 각각 1억원 이하로 입력해 주세요.");
    var already = gen === "gen4" && visit === "inpatient" ? Math.max(0, num(f, "already")) : 0;
    var paid = Math.max(0, num(f, "paid"));
    ok(r);

    var total = cov + non;
    var cur = smCalc(gen, sub, visit, org, cov, non, already);
    var self = cur.gSelf + cur.nSelf;
    var claim = Math.max(0, total - self);
    var eff = total > 0 ? self / total * 100 : 0;
    var gLabel = gen === "gen1" ? (sub === "life" ? "1세대 생명보험(20%)" : "1세대 손해보험(0%)")
      : gen === "gen2" ? (sub === "sel1" ? "2세대 선택형Ⅰ(10%)" : sub === "std" ? "2세대 표준형(20%)" : "2세대 선택형Ⅱ(급여10·비급여20)")
      : gen === "gen3" ? (sub === "sel2" ? "3세대 선택형Ⅱ(급여20·비급여20)" : "3세대 기본형(급여10·비급여20)")
      : "4세대(급여20·비급여30)";
    var vLabel = visit === "inpatient" ? "입원" : "통원";

    var combos = [
      ["1세대 손해보험(0%)", "gen1", "som"],
      ["1세대 생명보험(20%)", "gen1", "life"],
      ["2세대 선택형Ⅰ(10%)", "gen2", "sel1"],
      ["2세대 표준형(20%)", "gen2", "std"],
      ["2세대 선택형Ⅱ(급여10·비급여20)", "gen2", "sel2"],
      ["3세대 기본형(급여10·비급여20)", "gen3", "std"],
      ["3세대 선택형Ⅱ(급여20·비급여20)", "gen3", "sel2"],
      ["4세대(급여20·비급여30)", "gen4", ""]
    ];
    var tbl = '<table><thead><tr><th>세대·유형</th><th>자기부담금</th><th>예상 청구액</th></tr></thead><tbody>';
    for (var i = 0; i < combos.length; i++) {
      var cb = combos[i];
      var rr = smCalc(cb[1], cb[2], visit, org, cov, non, already);
      var ss = rr.gSelf + rr.nSelf;
      var cc = Math.max(0, total - ss);
      var on = (gen === cb[1] && (gen === "gen4" || sub === cb[2]));
      tbl += "<tr" + (on ? ' style="background:rgba(255,255,255,.07);font-weight:700"' : "") + "><td>" + cb[0] + "</td><td>" + won(ss) + "</td><td>" + won(cc) + "</td></tr>";
    }
    tbl += "</tbody></table>";

    var note = gLabel + " · " + vLabel + " 기준입니다. 보상대상 진료비 " + won(cov) + "(급여) + " + won(non) + "(비급여) = " + won(total) + "에서 ";
    note += "공제금액 " + won(self) + "을 빼고 " + won(claim) + "을 청구할 수 있습니다(실효 자기부담률 " + pct1(eff) + "). ";
    note += "공제 방식은 " + cur.method + "입니다. ";
    if (cur.cap) note += cur.cap + "이 적용되었습니다. ";
    if (gen === "gen4") note += "최근 1년 비급여 보험금 " + won(paid) + " 기준 비급여 특약 보험료 등급은 " + smGrade(paid) + "이며, 할증은 전체 보험료가 아니라 비급여 특약 보험료(전체의 60% 수준)에만 붙습니다. ";
    if (gen === "gen3") note += "도수치료·비급여 주사·비급여 MRI 같은 3대 비급여 특약은 자기부담 max(2만원, 30%)로 따로 계산하므로 이 결과에 넣지 않았습니다. ";
    if (gen === "gen1" || gen === "gen2") note += "1·2세대는 가입 시기와 상품마다 공제 기준이 달라, 가입 약관의 자기부담금 표를 함께 확인하세요. ";
    note += "본인부담상한제로 공단에서 돌려받은 금액은 실손 보상 대상에서 빠집니다.";

    paint(r, {
      total: fmt(claim),
      sub: "자기부담금 " + won(self) + " · 총 진료비 " + won(total) + " (" + gLabel + " · " + vLabel + ")",
      totalCost: won(total) + " (급여 " + won(cov) + " + 비급여 " + won(non) + ")",
      self: won(self) + " (" + pct1(eff) + ")",
      claim: won(claim),
      gSelf: won(cur.gSelf) + " / 청구 " + won(cov - cur.gSelf),
      nSelf: won(cur.nSelf) + " / 청구 " + won(non - cur.nSelf),
      method: cur.method,
      cap: cur.cap || "해당 없음",
      grade: gen === "gen4" ? smGrade(paid) : "— (4세대 비급여 특약만 적용)",
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 66. 신생아 특례 디딤돌·버팀목 대출 ---------------- */
  var NL_DIDIMDOL = [
    { up: 20000000, rates: [1.80, 1.90, 2.00, 2.05] },
    { up: 40000000, rates: [2.15, 2.25, 2.35, 2.40] },
    { up: 60000000, rates: [2.40, 2.50, 2.60, 2.65] },
    { up: 85000000, rates: [2.65, 2.75, 2.85, 2.90] },
    { up: 100000000, rates: [2.90, 3.00, 3.10, 3.20] },
    { up: 130000000, rates: [3.20, 3.30, 3.40, 3.50] },
    { up: 150000000, rates: [3.50, 3.60, 3.70, 3.80], dual: true },
    { up: 170000000, rates: [3.85, 3.95, 4.05, 4.15], dual: true },
    { up: 200000000, rates: [4.20, 4.30, 4.40, 4.50], dual: true }
  ];
  var NL_BEOTIMOK = [
    { up: 20000000, rates: [1.30, 1.40, 1.50, 1.60] },
    { up: 40000000, rates: [1.60, 1.70, 1.80, 1.90] },
    { up: 60000000, rates: [1.90, 2.00, 2.10, 2.20] },
    { up: 75000000, rates: [2.20, 2.30, 2.40, 2.50] },
    { up: 100000000, rates: [2.55, 2.65, 2.75, 2.85] },
    { up: 130000000, rates: [2.90, 3.00, 3.10, 3.20] },
    { up: 150000000, rates: [3.25, 3.35, 3.45, 3.55], dual: true },
    { up: 170000000, rates: [3.60, 3.70, 3.80, 3.90], dual: true },
    { up: 200000000, rates: [4.00, 4.10, 4.20, 4.30], dual: true }
  ];

  function nlBracket(table, income, dual) {
    for (var i = 0; i < table.length; i++) {
      if (income <= table[i].up && (!table[i].dual || dual)) return table[i];
    }
    return null;
  }

  function calcNewbornLoan(f, r) {
    var product = val(f, "product") || "didimdol";
    showWhen(f, [product]);
    var region = val(f, "region") || "metro";
    var dual = val(f, "earner") === "dual";
    var birthOk = val(f, "birth") !== "no";
    var income = Math.max(0, num(f, "income"));
    var asset = Math.max(0, num(f, "asset"));
    var price = Math.max(0, num(f, "price"));
    var area = Math.max(0, num(f, "area"));
    if (income <= 0) return showError(r, "부부합산 연소득을 입력해 주세요.");
    if (asset <= 0) return showError(r, "부부합산 순자산을 입력해 주세요.");
    if (price <= 0) return showError(r, "주택가격 또는 임차보증금을 입력해 주세요.");
    if (area <= 0 || area > 300) return showError(r, "전용면적은 1~300㎡ 사이로 입력해 주세요.");
    ok(r);

    var isD = product === "didimdol";
    var yearsSel = Math.round(num(f, "years")) || 20;
    var yearsIdx = yearsSel === 10 ? 0 : yearsSel === 15 ? 1 : yearsSel === 20 ? 2 : 3;
    var extra = Math.max(0, Math.round(num(f, "extra")) || 0);
    var first = checked(f, "first");
    var table = isD ? NL_DIDIMDOL : NL_BEOTIMOK;
    var row = nlBracket(table, income, dual);
    var incomeOk = !!row;
    var rateRow = row || table[dual ? 8 : 5];
    var depIdx = price <= 50000000 ? 0 : price <= 100000000 ? 1 : price <= 150000000 ? 2 : 3;
    var baseRate = isD ? rateRow.rates[yearsIdx] : rateRow.rates[depIdx];
    var disc = region === "local" ? 0.2 : 0;
    var floorRate = isD ? 1.2 : 1.0;
    var rate = Math.max(floorRate, Math.round((baseRate - disc) * 100) / 100);

    var assetLimit = isD ? 511000000 : 345000000;
    var assetOk = asset <= assetLimit;
    var priceLimit = isD ? 900000000 : (region === "metro" ? 500000000 : 400000000);
    var priceOk = price <= priceLimit;
    var areaOk = area <= 85 ? 1 : area <= 100 ? 0.5 : 0;

    var checks = [
      ["출산 요건(2023.1.1. 이후 출생아 · 대출접수일 기준 2년 내)", birthOk],
      ["부부합산 연소득 " + (dual ? "2억원 이하(각 1.3억원 이하)" : "1.3억원 이하"), incomeOk],
      ["부부합산 순자산 " + (isD ? "5.11억원" : "3.45억원") + " 이하", assetOk],
      [isD ? "담보주택 평가액 9억원 이하" : "임차보증금 " + (region === "metro" ? "수도권 5억원" : "수도권 외 4억원") + " 이하", priceOk],
      ["전용면적 85㎡ 이하(읍·면 100㎡)", areaOk === 1]
    ];
    var fail = 0, chkText = "";
    for (var i = 0; i < checks.length; i++) {
      if (!checks[i][1]) fail++;
      chkText += (i ? " · " : "") + (checks[i][1] ? "✓ " : "✗ ") + checks[i][0];
    }

    var years = isD ? yearsSel : 2;
    var n = years * 12;
    var rm = rate / 100 / 12;
    var limit, ltv = 0, ltvLimit = 0, dtiLimit = 0;
    if (isD) {
      ltv = (first && region !== "metro") ? 0.80 : 0.70;
      ltvLimit = price * ltv;
      var payCap = income * 0.60 / 12;
      dtiLimit = rm > 0 ? payCap * (1 - Math.pow(1 + rm, -n)) / rm : payCap * n;
      limit = Math.min(400000000, ltvLimit, dtiLimit, price);
    } else {
      limit = Math.min(240000000, price * 0.80);
    }
    limit = Math.floor(limit / 10) * 10;
    var loanIn = Math.max(0, num(f, "loan"));
    var overLimit = loanIn > 0 && loanIn > limit;
    var loan = loanIn > 0 ? Math.min(loanIn, limit) : limit;

    var monthlyPay, totalInt, totalPay, repayAtMaturity;
    if (isD) {
      monthlyPay = rm > 0 ? loan * rm / (1 - Math.pow(1 + rm, -n)) : loan / n;
      totalPay = monthlyPay * n;
      totalInt = totalPay - loan;
      repayAtMaturity = loan;
    } else {
      monthlyPay = loan * rate / 100 / 12;
      totalInt = monthlyPay * 24;
      totalPay = monthlyPay * 12;
      repayAtMaturity = loan;
    }
    var baseSpecial = isD ? 5 : 4, maxSpecial = isD ? 20 : 12;
    var specialYears = Math.min(maxSpecial, baseSpecial + extra * baseSpecial);
    var specialInterest = isD ? 0 : loan * rate / 100 * specialYears;

    var rt = '<table><thead><tr><th>부부합산 연소득</th><th>' + (isD ? "10년" : "보증금 5천 이하") + '</th><th>' + (isD ? "15년" : "1억 이하") + '</th><th>' + (isD ? "20년" : "1.5억 이하") + '</th><th>' + (isD ? "30년" : "1.5억 초과") + '</th></tr></thead><tbody>';
    function incomeLabel(t, idx) {
      var lo = idx === 0 ? 0 : table[idx - 1].up;
      if (t.dual) {
        if (idx === 6) return "맞벌이 1.3억~1.5억";
        if (idx === 7) return "맞벌이 1.5억~1.7억";
        return "맞벌이 1.7억~2억";
      }
      if (idx === 0) return "2천만원 이하";
      if (idx <= 2) return fmt(lo / 10000) + "만원 초과~" + fmt(t.up / 10000) + "만원";
      return fmt(lo / 10000) + "만원 초과~" + (t.up >= 100000000 ? (t.up / 100000000) + "억원" : fmt(t.up / 10000) + "만원");
    }
    for (var j = 0; j < table.length; j++) {
      var t = table[j];
      var hi = row === t;
      rt += "<tr" + (hi ? ' style="background:rgba(255,255,255,.07);font-weight:700"' : "") + "><td>" + incomeLabel(t, j) + "</td>";
      for (var k = 0; k < 4; k++) rt += "<td>" + t.rates[k].toFixed(2) + "%</td>";
      rt += "</tr>";
    }
    rt += "</tbody></table>";

    var verdict = fail === 0 ? "신청 가능(요건 충족)" : "요건 확인 필요(" + fail + "개 미충족)";
    var note = (isD ? "신생아 특례 디딤돌대출" : "신생아 특례 버팀목대출") + " 기준입니다. 부부합산 연소득 " + won(income) + (dual ? "(맞벌이)" : "(외벌이)") + " 구간 특례금리는 연 " + baseRate.toFixed(2) + "%이고, ";
    note += region === "local" ? "수도권 외 지역 0.2%p 인하를 반영해 연 " + rate.toFixed(2) + "%가 됩니다. " : "수도권으로 0.2%p 인하가 없어 연 " + rate.toFixed(2) + "%가 됩니다. ";
    note += "우대금리(청약저축·전자계약·추가출산 등, 합계 최대 0.5%p)는 넣지 않았고 최저 " + (isD ? "1.2%" : "1.0%") + " 아래로는 내려가지 않습니다. ";
    note += "예상 한도는 " + (isD ? "한도 4억원 · LTV " + Math.round(ltv * 100) + "%(" + won(ltvLimit) + ") · DTI 60%(" + won(dtiLimit) + ")" : "한도 2.4억원과 보증금의 80%(" + won(price * 0.80) + ")") + " 중 가장 작은 " + won(limit) + "입니다. ";
    note += "특례금리는 " + (extra ? "기본 " + baseSpecial + "년에 추가 출산 " + extra + "명분 " + (extra * baseSpecial) + "년을 더해 최대 " + specialYears + "년" : "기본 " + baseSpecial + "년(최대 " + maxSpecial + "년까지 연장 가능)") + " 동안 적용되고, 그 뒤에는 신혼부부 금리 등으로 바뀝니다. ";
    if (overLimit) note += "입력한 희망 대출금액이 한도를 넘어 한도까지만 계산했습니다. ";
    note += "자산심사(공단 아니라 주택도시보증공사) 결과와 2025.6.27. 이전 계약 여부에 따라 한도가 달라질 수 있습니다.";

    paint(r, {
      total: fmt(monthlyPay),
      sub: (isD ? "월 원리금균등 상환액 · " + years + "년 · 특례금리 " + rate.toFixed(2) + "%" : "월 이자(만기일시) · 2년 · 특례금리 " + rate.toFixed(2) + "%") + " · " + won(limit) + " 한도",
      verdict: verdict,
      rate: "연 " + rate.toFixed(2) + "% (기본 " + baseRate.toFixed(2) + "%" + (disc ? " − 지방 0.2%p" : "") + ")",
      limit: won(limit),
      loan: won(loan) + (overLimit ? " (한도로 조정)" : ""),
      monthly: won(monthlyPay) + (isD ? " (원리금균등)" : " (이자만)"),
      totalInt: won(totalInt) + (isD ? " (" + years + "년 총 이자)" : " (2년 이자 · 특례 " + specialYears + "년이면 " + won(specialInterest) + ")"),
      totalPay: isD ? won(totalPay) + " (" + years + "년 총 상환액)" : won(totalPay) + " (연 이자)",
      repay: isD ? "— (매달 원금+이자 상환)" : won(repayAtMaturity) + " (2년 만기 일시상환)",
      special: specialYears + "년 (기본 " + baseSpecial + "년" + (extra ? " + 추가출산 " + extra + "명 × " + baseSpecial + "년" : "") + " · 최장 " + maxSpecial + "년)",
      incomeChk: (incomeOk ? "충족" : "초과") + " · " + won(income),
      assetChk: (assetOk ? "충족" : "초과") + " · " + won(asset) + " (기준 " + manwon(assetLimit) + ")",
      priceChk: (priceOk ? "충족" : "초과") + " · " + won(price) + " (기준 " + manwon(priceLimit) + ")",
      areaChk: areaOk === 1 ? "충족 · " + area + "㎡" : (areaOk === 0.5 ? "읍·면 지역만 가능 · " + area + "㎡" : "초과 · " + area + "㎡"),
      ltvLimit: isD ? "LTV " + Math.round(ltv * 100) + "% → " + won(Math.floor(ltvLimit)) + " · DTI 60% → " + won(Math.floor(dtiLimit)) : "보증금 80% → " + won(Math.floor(price * 0.80)),
      checklist: chkText,
      table: { html: rt },
      note: note
    });
  }

  /* ---------------- 67. 국가건강검진 대상자 조회 ---------------- */
  function hcTargets(year, birth, sex, kind, liver, lung) {
    var age = year - birth;
    var parity = (year % 2) === (birth % 2);
    var general = false, reason = "";
    if (age < 20) { reason = "연 나이 " + age + "세(20세 미만)"; }
    else if (kind === "nonoffice") { general = true; reason = "사무직이 아닌 직장가입자 · 매년"; }
    else if (kind === "office") { general = parity; reason = parity ? "직장가입자 사무직 · 출생연도와 같은 짝/홀" : "직장가입자 사무직 · 2년 주기(다음 " + (year + 1) + "년)"; }
    else if (kind === "local_head") { general = parity; reason = parity ? "지역가입자 세대주 · 짝/홀 일치" : "지역가입자 세대주 · 2년 주기(다음 " + (year + 1) + "년)"; }
    else if (kind === "local_member") { general = parity; reason = parity ? "20세 이상 지역가입자·피부양자 · 짝/홀 일치" : "20세 이상 지역가입자·피부양자 · 2년 주기(다음 " + (year + 1) + "년)"; }
    else { general = parity && age <= 64; reason = age > 64 ? "의료급여수급자 일반검진은 20~64세" : (parity ? "의료급여수급자 · 짝/홀 일치" : "의료급여수급자 · 2년 주기(다음 " + (year + 1) + "년)"); }
    var list = [
      { name: "위암", on: age >= 40 && parity, cond: "40세 이상 남·여 · 2년", how: "위내시경(또는 위장조영검사)" },
      { name: "대장암", on: age >= 50, cond: "50세 이상 남·여 · 매년", how: "분변잠혈검사(이상 시 대장내시경)" },
      { name: "간암", on: age >= 40 && liver, cond: "40세 이상 고위험군 · 6개월", how: "간초음파 + 혈청알파태아단백" },
      { name: "유방암", on: sex === "female" && age >= 40 && parity, cond: "40세 이상 여성 · 2년", how: "유방촬영술" },
      { name: "자궁경부암", on: sex === "female" && age >= 20 && parity, cond: "20세 이상 여성 · 2년", how: "자궁경부세포검사" },
      { name: "폐암", on: age >= 54 && age <= 74 && lung && parity, cond: "54~74세 고위험군 · 2년", how: "저선량 흉부CT" }
    ];
    return { age: age, parity: parity, general: general, reason: reason, cancers: list };
  }

  function hcItems(age, sex) {
    var it = ["진찰·상담", "신체계측(키·몸무게·허리둘레·BMI)", "시력·청력", "혈압", "흉부X선", "혈액검사(혈색소·공복혈당·간기능·신장기능)", "요단백", "구강검진"];
    if ((sex === "male" && age >= 24) || (sex === "female" && age >= 40)) it.push("이상지질혈증(4년마다)");
    if (age === 40) it.push("B형간염 항원·항체");
    if (age === 56) it.push("C형간염 항체");
    if (sex === "female" && (age === 54 || age === 60 || age === 66)) it.push("골밀도");
    if (age === 56 || age === 66) it.push("폐기능");
    if (age >= 66) it.push("인지기능장애(2년마다)");
    if ((age >= 20 && age <= 34) || (age >= 35 && age <= 79)) it.push("우울증 선별검사");
    if (age >= 20 && age <= 34) it.push("조기정신증(2년마다)");
    if (age === 40 || age === 50 || age === 60 || age === 70) it.push("생활습관평가");
    if (age === 66 || age === 70 || age === 80) it.push("노인신체기능검사");
    return it;
  }

  function calcHealthCheckup(f, r) {
    var birth = Math.round(num(f, "birth"));
    if (birth < 1900 || birth > 2026) return showError(r, "출생연도를 4자리로 입력해 주세요. (예: 1987)");
    var sex = val(f, "sex") || "female";
    var kind = val(f, "kind") || "office";
    var liver = checked(f, "liver"), lung = checked(f, "lung");
    var year = Math.round(num(f, "year"));
    if (year !== 2026 && year !== 2027) year = 2026;
    ok(r);

    var cur = hcTargets(year, birth, sex, kind, liver, lung);
    var y26 = hcTargets(2026, birth, sex, kind, liver, lung);
    var y27 = hcTargets(2027, birth, sex, kind, liver, lung);
    var y28 = hcTargets(2028, birth, sex, kind, liver, lung);
    var cancerNames = [];
    for (var i = 0; i < cur.cancers.length; i++) if (cur.cancers[i].on) cancerNames.push(cur.cancers[i].name);
    var any = cur.general || cancerNames.length > 0;
    var headline = cur.general ? "일반검진 대상" : (cancerNames.length ? "암검진만 대상" : "해당 없음");
    var nextGen;
    if (cur.general) nextGen = (kind === "nonoffice") ? (year + 1) + "년 (매년)" : (year + 2) + "년";
    else if (!cur.parity) nextGen = (year + 1) + "년";
    else if (cur.age < 20) nextGen = "20세가 되는 해 이후(짝/홀 해당 해)";
    else nextGen = "— (연령 요건 밖)";

    var items = hcItems(cur.age, sex);
    var ct = '<table><thead><tr><th>암종</th><th>대상 기준</th><th>내 해당</th><th>검사</th></tr></thead><tbody>';
    for (var j = 0; j < cur.cancers.length; j++) {
      var c = cur.cancers[j];
      ct += "<tr" + (c.on ? ' style="background:rgba(255,255,255,.07);font-weight:700"' : "") + "><td>" + c.name + "</td><td>" + c.cond + "</td><td>" + (c.on ? "대상" : "비대상") + "</td><td>" + c.how + "</td></tr>";
    }
    ct += "</tbody></table>";
    var yt = '<table><thead><tr><th>연도</th><th>연 나이</th><th>일반검진</th><th>암검진</th></tr></thead><tbody>';
    var ys = [[2026, y26], [2027, y27], [2028, y28]];
    for (var k = 0; k < ys.length; k++) {
      var yy = ys[k][0], tt = ys[k][1], cnames = [];
      for (var m = 0; m < tt.cancers.length; m++) if (tt.cancers[m].on) cnames.push(tt.cancers[m].name);
      yt += "<tr" + (yy === year ? ' style="background:rgba(255,255,255,.07);font-weight:700"' : "") + "><td>" + yy + "년</td><td>" + tt.age + "세</td><td>" + (tt.general ? "대상" : "비대상") + "</td><td>" + (cnames.length ? cnames.join(", ") : "없음") + "</td></tr>";
    }
    yt += "</tbody></table>";

    var note = year + "년 기준 연 나이 " + cur.age + "세(" + year + " − " + birth + "), " + (birth % 2 ? "홀수" : "짝수") + " 해 출생입니다. ";
    note += "일반건강검진은 2년마다 짝수 해에는 짝수 해 출생자, 홀수 해에는 홀수 해 출생자가 대상이 되고(비사무직 직장가입자는 매년), 암검진 중 2년 주기인 위·유방·자궁경부·폐암도 같은 짝/홀 기준을 따릅니다. ";
    note += cur.general ? ("일반검진 항목: " + items.join(" · ") + ". ") : "";
    if (cancerNames.length) note += "암검진 대상: " + cancerNames.join(", ") + ". ";
    note += "공단 나이는 그해 연도에서 출생연도를 뺀 연 나이로 계산하므로 생일과 관계없이 같습니다. 해외 체류·자격 변동·검진 유예로 사람마다 다를 수 있으니 국민건강보험공단 검진대상 조회(1577-1000)로 최종 확인하세요. ";
    note += "대상 해에 못 받은 검진은 다음 해 12월 31일까지 추가 신청할 수 있다고 공단이 안내합니다(개인별 대상 조회 필요). 대장암은 2028년부터 45세부터 대장내시경을 10년 주기로 받는 개편이 추진 중이며, 2026년 현재는 50세 이상 매년 분변잠혈검사입니다.";

    paint(r, {
      total: any ? headline : "해당 없음",
      sub: year + "년 · 연 나이 " + cur.age + "세 · " + (birth % 2 ? "홀수" : "짝수") + " 해 출생 · " + (cur.parity ? "짝/홀 일치" : "짝/홀 불일치"),
      general: (cur.general ? "대상" : "비대상") + " · " + cur.reason,
      nextGen: nextGen,
      y2027: y27.general ? "대상" : "비대상",
      cancers: cancerNames.length ? cancerNames.join(", ") + " (" + cancerNames.length + "종)" : "해당 없음",
      items: cur.general ? items.join(" · ") : "일반검진 비대상",
      y2026: y26.general ? "대상" : "비대상",
      table: { html: ct + '<p class="month-hint" style="margin-top:10px">연도별 일반검진 대상입니다. 옆으로 밀면 전체 열이 보입니다.</p>' + yt },
      note: note
    });
  }

  /* ---------------- 68. 직장인 월급 vs 3.3% 프리랜서 손익분기 ---------------- */
  function calcSalaryVs33(f, r) {
    var monthly = num(f, "monthly");
    if (monthly <= 0) return showError(r, "직장 월급(세전)을 입력해 주세요.");
    if (monthly > 100000000) return showError(r, "월급은 1억원 이하로 입력해 주세요.");
    ok(r);
    var family = Math.max(1, Math.min(11, Math.round(num(f, "family")) || 1));
    var child = Math.max(0, Math.round(num(f, "child")) || 0);
    var years = Math.max(0, num(f, "years"));
    var rateIn = num(f, "rate");
    if (rateIn <= 0 || rateIn > 100) rateIn = 64.1;
    var property = Math.max(0, num(f, "property"));

    var sp = salaryParts(monthly, 0, family, child);
    var monthlyNet = sp.net;
    var annualNet = monthlyNet * 12;
    var leaveDays = years >= 1 ? Math.min(25, 15 + Math.floor((years - 1) / 2)) : 11;
    var dailyOrdinary = monthly / 209 * 8;
    var leavePay = Math.floor(leaveDays * dailyOrdinary);
    var severance = years >= 1 ? Math.floor(monthly) : 0;
    var employeeTotal = annualNet + severance + leavePay;

    function freeAt(monthIncome) {
      var income = monthIncome * 12;
      var baseRate = rateIn / 100;
      var overRate = Math.abs(rateIn - 64.1) < 0.001 ? 0.497 : baseRate;
      var part1 = Math.min(income, 40000000), part2 = Math.max(income - 40000000, 0);
      var expense = Math.floor(part1 * baseRate + part2 * overRate + 1e-7);
      var biz = income - expense;
      var pensionBase = Math.min(Math.max(Math.floor(biz / 12 / 1000) * 1000, 410000), 6590000);
      var pensionM = floor10(pensionBase * 0.095);
      var pensionY = pensionM * 12;
      var incomeMonth = biz / 12;
      var incPrem = Math.floor(incomeMonth * 0.0719 / 10) * 10;
      var propBase = Math.max(0, property - 100000000);
      var g = propBase > 0 ? nhisGrade(propBase / 10000) : { grade: 0, score: 0 };
      var propPrem = Math.floor(g.score * 211.5 / 10) * 10;
      var health = Math.min(Math.max(incPrem + propPrem, 20160), 4591740);
      var care = Math.floor(health * 0.9448 / 7.19 / 10) * 10;
      var healthY = (health + care) * 12;
      var personal = 1500000 * family;
      var base = Math.max(0, biz - personal - pensionY);
      var b = IT_BRACKETS[0];
      for (var i = 0; i < IT_BRACKETS.length; i++) {
        if (base <= IT_BRACKETS[i].up) { b = IT_BRACKETS[i]; break; }
        b = IT_BRACKETS[i];
      }
      var tax = base > 0 ? Math.max(0, Math.floor((base * b.rate - b.cut) / 10 + 1e-7) * 10) : 0;
      var std = Math.min(70000, tax);
      var det = Math.max(0, tax - std);
      var local = Math.floor(det * 0.1 / 10 + 1e-7) * 10;
      var totalTax = det + local;
      var paid = Math.floor(income * 0.033);
      var settle = totalTax - paid;
      var netY = income - totalTax - pensionY - healthY;
      return { income: income, expense: expense, biz: biz, pensionM: pensionM, pensionY: pensionY, health: health, care: care, healthY: healthY, totalTax: totalTax, paid: paid, settle: settle, netY: netY, base: base, tax: tax, rate: b.rate };
    }

    var fs = freeAt(monthly);
    var diff = employeeTotal - fs.netY;
    var lo, hi, mid, it;
    lo = 0; hi = 50000000;
    for (it = 0; it < 70; it++) { mid = (lo + hi) / 2; if (freeAt(mid).netY < employeeTotal) lo = mid; else hi = mid; }
    var bepTotal = Math.ceil(hi / 1000) * 1000;
    lo = 0; hi = 50000000;
    for (it = 0; it < 70; it++) { mid = (lo + hi) / 2; if (freeAt(mid).netY < annualNet) lo = mid; else hi = mid; }
    var bepCash = Math.ceil(hi / 1000) * 1000;

    var tbl = '<table><thead><tr><th>항목</th><th>직장인(4대보험)</th><th>프리랜서(3.3%)</th></tr></thead><tbody>';
    tbl += "<tr><td>월 세전 금액</td><td>" + won(monthly) + "</td><td>" + won(monthly) + "</td></tr>";
    tbl += "<tr><td>4대보험(본인)</td><td>" + won(sp.insurance) + " (연금 " + fmt(sp.pension) + "·건강 " + fmt(sp.health) + "·요양 " + fmt(sp.care) + "·고용 " + fmt(sp.employ) + ")</td><td>국민연금 " + won(fs.pensionM) + " + 건보·요양 " + won(fs.health + fs.care) + " (지역)</td></tr>";
    tbl += "<tr><td>소득세</td><td>" + won(sp.tax + sp.localTax) + " (매월 원천징수)</td><td>" + won(fs.totalTax / 12) + " (연 " + fmt(fs.totalTax) + " ÷ 12, 5월 정산)</td></tr>";
    tbl += "<tr><td>월 수령액</td><td>" + won(monthlyNet) + "</td><td>" + won(monthly * 0.967) + " (3.3% 원천징수 후)</td></tr>";
    tbl += "<tr><td>연 순수령</td><td>" + won(annualNet) + "</td><td>" + won(fs.netY) + " (보험료·종소세 정산 후)</td></tr>";
    tbl += "<tr><td>퇴직금 적립(연)</td><td>" + won(severance) + " (1년당 월급 1개월)</td><td>없음</td></tr>";
    tbl += "<tr><td>연차수당 상당(연)</td><td>" + won(leavePay) + " (" + leaveDays + "일)</td><td>없음</td></tr>";
    tbl += "<tr><td>연 총보상</td><td>" + won(employeeTotal) + "</td><td>" + won(fs.netY) + "</td></tr>";
    tbl += "</tbody></table>";

    var sign = diff >= 0 ? "직장인이" : "프리랜서가";
    var note = "월 세전 " + won(monthly) + " 기준입니다. 직장인은 2026년 요율로 4대보험 본인분 " + won(sp.insurance) + "과 간이세액표 소득세 " + won(sp.tax + sp.localTax) + "를 떼고 월 " + won(monthlyNet) + "(연 " + won(annualNet) + ")을 받습니다. ";
    note += "여기에 1년 근속 시 쌓이는 퇴직금 " + won(severance) + "(세전)과 연차 " + leaveDays + "일분 수당 상당 " + won(leavePay) + "을 더하면 연 총보상은 " + won(employeeTotal) + "입니다. ";
    note += "프리랜서는 연 수입 " + won(fs.income) + "에서 필요경비 " + won(fs.expense) + "를 빼 소득금액 " + won(fs.biz) + "이 잡히고, 지역 국민연금 9.5%(연 " + won(fs.pensionY) + "), 지역 건강보험 7.19%·장기요양(연 " + won(fs.healthY) + "), 종합소득세 " + won(fs.totalTax) + "을 냅니다. ";
    note += "3.3%로 미리 낸 " + won(fs.paid) + "을 빼면 종합소득세 " + (fs.settle >= 0 ? "추가 납부 " + won(fs.settle) : "환급 " + won(-fs.settle)) + "이 발생하고, 연 순수령은 " + won(fs.netY) + "입니다. ";
    note += "결과적으로 연 " + won(Math.abs(diff)) + "(" + sign + " 월 " + won(Math.abs(diff) / 12) + ") 차이입니다. ";
    note += "직장인 총보상과 같아지려면 프리랜서 월 계약금액이 " + won(bepTotal) + "(직장 월급의 " + (bepTotal / monthly * 100).toFixed(1) + "%), 당장 현금 실수령만 같게 하려면 " + won(bepCash) + "이어야 합니다. ";
    note += "필요경비율은 인적용역 단순경비율 64.1%(4,000만원 초과분 49.7%)를 가정했고, 직전 연도 수입 3,600만원 이상이거나 실제 경비가 적으면 기준경비율·장부 신고로 세금이 늘어 프리랜서가 불리해집니다. 재산 보험료는 재산 과세표준을 넣은 경우에만 반영했고, 퇴직금·연차수당은 세전 금액입니다.";

    paint(r, {
      total: fmt(Math.abs(diff)),
      sub: sign + " 연 " + won(Math.abs(diff)) + " 더 많아요 · 월 " + won(Math.abs(diff) / 12) + " 차이 (직장인 총보상 " + manwon(employeeTotal) + " vs 프리랜서 " + manwon(fs.netY) + ")",
      empMonthlyNet: won(monthlyNet) + " (4대보험 " + won(sp.insurance) + " · 세금 " + won(sp.tax + sp.localTax) + " 공제)",
      empAnnualNet: won(annualNet),
      severance: severance ? won(severance) + " (1년당 월급 1개월)" : "없음 (1년 미만)",
      leavePay: won(leavePay) + " (" + leaveDays + "일 × " + won(dailyOrdinary) + ")",
      empTotal: won(employeeTotal),
      freeNetMonthly: won(monthly * 0.967) + " (3.3% 공제 후)",
      freeIncome: won(fs.income) + " (월 " + won(monthly) + " × 12)",
      freeExpense: won(fs.expense) + " (" + rateIn + "% 단순경비율)",
      freeBiz: won(fs.biz),
      freePension: won(fs.pensionY) + " (월 " + won(fs.pensionM) + " · 9.5%)",
      freeHealth: won(fs.healthY) + " (월 " + won(fs.health + fs.care) + ")",
      freeSettle: fs.settle >= 0 ? "추가 납부 " + won(fs.settle) : "환급 " + won(-fs.settle),
      freeTotalTax: won(fs.totalTax) + " (3.3% 기납부 " + won(fs.paid) + ")",
      freeNet: won(fs.netY),
      diffMonthly: won(Math.abs(diff) / 12),
      bepTotal: won(bepTotal) + " (직장 월급의 " + (bepTotal / monthly * 100).toFixed(1) + "%)",
      bepCash: won(bepCash),
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 69. 퇴직소득세 · 실수령액 ---------------- */
  function itTaxOf(base) {
    if (base <= 0) return 0;
    for (var i = 0; i < IT_BRACKETS.length; i++) {
      if (base <= IT_BRACKETS[i].up) return base * IT_BRACKETS[i].rate - IT_BRACKETS[i].cut;
    }
    var last = IT_BRACKETS[IT_BRACKETS.length - 1];
    return base * last.rate - last.cut;
  }

  function calcSeveranceTax(f, r) {
    var hire = D(val(f, "hire")), quit = D(val(f, "quit"));
    if (!hire || !quit) return showError(r, "입사일과 퇴사일을 모두 입력해 주세요.");
    if (quit <= hire) return showError(r, "퇴사일이 입사일보다 뒤여야 합니다.");
    var pay = num(f, "pay");
    if (pay <= 0) return showError(r, "퇴직급여를 입력해 주세요.");
    if (pay > 50000000000) return showError(r, "퇴직급여는 500억원 이하로 입력해 주세요.");
    var exempt = Math.max(0, Math.min(pay, num(f, "exempt")));
    ok(r);

    var months = fullMonths(hire, quit);
    if (addMonths(hire, months) < quit) months += 1;
    if (months < 1) months = 1;
    var years = Math.max(1, Math.ceil(months / 12));
    var taxable = Math.max(0, pay - exempt);
    var serviceDed;
    if (years <= 5) serviceDed = 1000000 * years;
    else if (years <= 10) serviceDed = 5000000 + 2000000 * (years - 5);
    else if (years <= 20) serviceDed = 15000000 + 2500000 * (years - 10);
    else serviceDed = 40000000 + 3000000 * (years - 20);
    var rem = Math.max(0, taxable - serviceDed);
    var conv = Math.floor(rem * 12 / years);
    var convDed;
    if (conv <= 8000000) convDed = conv;
    else if (conv <= 70000000) convDed = 8000000 + (conv - 8000000) * 0.6;
    else if (conv <= 100000000) convDed = 45200000 + (conv - 70000000) * 0.55;
    else if (conv <= 300000000) convDed = 61700000 + (conv - 100000000) * 0.45;
    else convDed = 151700000 + (conv - 300000000) * 0.35;
    convDed = Math.floor(convDed);
    var base = Math.max(0, conv - convDed);
    var convTax = Math.floor(itTaxOf(base));
    var tax = Math.floor(convTax * years / 12);
    var local = Math.floor(tax * 0.1);
    var totalTax = tax + local;
    var net = pay - totalTax;
    var effRate = taxable > 0 ? totalTax / taxable * 100 : 0;
    var bracketRate = "0%";
    for (var i = 0; i < IT_BRACKETS.length; i++) {
      if (base <= IT_BRACKETS[i].up) { bracketRate = Math.round(IT_BRACKETS[i].rate * 100) + "%"; break; }
    }

    var tbl = '<table><thead><tr><th>단계</th><th>금액</th><th>계산</th></tr></thead><tbody>';
    tbl += '<tr><td>① 퇴직급여</td><td>' + won(pay) + '</td><td>세전 퇴직금</td></tr>';
    tbl += '<tr><td>② 비과세 퇴직소득</td><td>' + won(exempt) + '</td><td>법령상 비과세</td></tr>';
    tbl += '<tr><td>③ 과세대상 퇴직소득</td><td>' + won(taxable) + '</td><td>① − ②</td></tr>';
    tbl += '<tr><td>④ 근속연수</td><td>' + years + '년</td><td>' + fmt(months) + '개월 → 1년 미만 끝수 올림</td></tr>';
    tbl += '<tr><td>⑤ 근속연수공제</td><td>' + won(serviceDed) + '</td><td>소득세법 제48조 제1항 제1호</td></tr>';
    tbl += '<tr><td>⑥ 환산급여</td><td>' + won(conv) + '</td><td>(③ − ⑤) × 12 ÷ ' + years + '</td></tr>';
    tbl += '<tr><td>⑦ 환산급여공제</td><td>' + won(convDed) + '</td><td>환산급여 구간별 공제</td></tr>';
    tbl += '<tr><td>⑧ 환산과세표준</td><td>' + won(base) + '</td><td>⑥ − ⑦</td></tr>';
    tbl += '<tr><td>⑨ 환산산출세액</td><td>' + won(convTax) + '</td><td>⑧ × 기본세율(' + bracketRate + ') − 누진공제</td></tr>';
    tbl += '<tr><td>⑩ 퇴직소득세</td><td>' + won(tax) + '</td><td>⑨ ÷ 12 × ' + years + '년</td></tr>';
    tbl += '<tr><td>⑪ 지방소득세</td><td>' + won(local) + '</td><td>⑩ × 10%</td></tr>';
    tbl += '<tr><td>⑫ 세금 합계</td><td>' + won(totalTax) + '</td><td>⑩ + ⑪</td></tr>';
    tbl += '<tr><td>⑬ 실수령액</td><td>' + won(net) + '</td><td>① − ⑫</td></tr>';
    tbl += '</tbody></table>';

    var note = "근속연수 " + years + "년(총 " + fmt(months) + "개월, 1개월 미만 1개월·1년 미만 끝수 1년으로 올림) 기준입니다. ";
    note += "과세대상 퇴직소득 " + won(taxable) + "에서 근속연수공제 " + won(serviceDed) + "을 빼고 12배÷" + years + "년을 한 환산급여는 " + won(conv) + ", 환산급여공제 " + won(convDed) + "를 빼면 환산과세표준은 " + won(base) + "입니다. ";
    note += "여기에 기본세율 " + bracketRate + "를 적용한 환산산출세액 " + won(convTax) + "를 12로 나눠 " + years + "년을 곱하면 퇴직소득세 " + won(tax) + ", 지방소득세 10% " + won(local) + ", 합계 " + won(totalTax) + "입니다. 실효세율은 과세대상 퇴직소득의 " + effRate.toFixed(2) + "%, 실수령액은 " + won(net) + "입니다. ";
    if (totalTax === 0) note += "근속연수공제 범위 안이라 낼 세금이 없습니다. ";
    note += "퇴직금을 IRP·연금으로 나눠 받으면 2026년부터 1~10년차 70%·11~20년차 60%·21년차부터 50%로 퇴직소득세를 감면받습니다(연금소득세 별도). 중간정산·임원 퇴직금 한도·IRP 과세이연 기납부세액은 반영하지 않았습니다.";

    paint(r, {
      total: fmt(net),
      sub: "세금 " + won(totalTax) + " (퇴직소득세 " + won(tax) + " + 지방소득세 " + won(local) + ") · 실효세율 " + effRate.toFixed(2) + "%",
      pay: won(pay),
      exempt: won(exempt),
      taxable: won(taxable),
      years: years + "년 (" + fmt(months) + "개월)",
      serviceDed: won(serviceDed),
      conv: won(conv),
      convDed: won(convDed),
      base: won(base),
      convTax: won(convTax) + " (" + bracketRate + " 구간)",
      tax: won(tax),
      local: won(local),
      taxTotal: won(totalTax),
      effRate: effRate.toFixed(2) + "%",
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 70. 교육비 · 학원비 세액공제 ---------------- */
  function calcEduTaxCredit(f, r) {
    var selfAmt = Math.max(0, num(f, "self"));
    var special = Math.max(0, num(f, "special"));
    var preN = Math.max(0, Math.floor(num(f, "preN")));
    var preAmt = Math.max(0, num(f, "preAmt"));
    var k12N = Math.max(0, Math.floor(num(f, "k12N")));
    var k12Amt = Math.max(0, num(f, "k12Amt"));
    var k12Art = Math.max(0, num(f, "k12Art"));
    var collegeN = Math.max(0, Math.floor(num(f, "collegeN")));
    var collegeAmt = Math.max(0, num(f, "collegeAmt"));
    if (selfAmt + special + preN * preAmt + k12N * (k12Amt + k12Art) + collegeN * collegeAmt <= 0) return showError(r, "교육비를 한 곳 이상 입력해 주세요.");
    ok(r);

    var preElig = preN * Math.min(preAmt, 3000000);
    var k12Per = Math.min(3000000, k12Amt + k12Art);
    var k12Elig = k12N * k12Per;
    var collegeElig = collegeN * Math.min(collegeAmt, 9000000);
    var totalElig = selfAmt + special + preElig + k12Elig + collegeElig;
    var credit = Math.floor(totalElig * 0.15);
    var includingLocal = Math.floor(credit * 1.1);

    function line(label, spent, eligible) {
      return '<tr><td>' + label + '</td><td>' + won(spent) + '</td><td>' + won(eligible) + '</td><td>' + won(Math.floor(eligible * 0.15)) + '</td></tr>';
    }
    var tbl = '<table><thead><tr><th>구분</th><th>지출액</th><th>공제대상</th><th>세액공제 15%</th></tr></thead><tbody>';
    tbl += line('본인 (한도 없음)', selfAmt, selfAmt);
    tbl += line('취학 전 아동 ' + preN + '명 (1명 300만원 한도)', preN * preAmt, preElig);
    tbl += line('초·중·고 ' + k12N + '명 (학교 교육비 + 저학년 예체능 학원비, 1명 300만원 한도)', k12N * (k12Amt + k12Art), k12Elig);
    tbl += line('대학생 ' + collegeN + '명 (1명 900만원 한도)', collegeN * collegeAmt, collegeElig);
    tbl += line('장애인 특수교육비 (한도 없음)', special, special);
    tbl += '<tr style="font-weight:700"><td>합계</td><td>' + won(selfAmt + preN * preAmt + k12N * (k12Amt + k12Art) + collegeN * collegeAmt + special) + '</td><td>' + won(totalElig) + '</td><td>' + won(credit) + '</td></tr>';
    tbl += '</tbody></table>';

    var note = "공제대상 교육비 " + won(totalElig) + "의 15%인 " + won(credit) + "이 예상 세액공제액(소득세)입니다. ";
    note += "근로소득 연말정산에서 지방소득세는 소득세 결정세액의 10%이므로, 세액공제가 그대로 반영되면 지방소득세까지 합쳐 약 " + won(includingLocal) + "을 덜 냅니다(낼 소득세가 충분할 때). ";
    note += "취학 전 아동은 학원·체육시설 수강료와 어린이집·유치원 보육료·급식비가 포함되고, 초·중·고는 교과 학원비가 제외됩니다. 다만 2026년 1월 1일 지출분부터 9세 미만 또는 초등 2학년 이하의 예능(음악·미술·무용)·체육 학원비는 학교 교육비와 합쳐 300만원 한도 안에서 공제됩니다. ";
    note += "세액공제는 산출세액 한도 안에서만 적용되고 한도를 넘은 교육비·남는 공제액은 이월·환급되지 않습니다. 학원비는 연말정산 간소화 서비스에 조회되지 않으면 학원에서 교육비 납입증명서를 발급받아 회사에 제출하세요.";

    paint(r, {
      total: fmt(credit),
      sub: "공제대상 교육비 " + won(totalElig) + " × 15% · 지방소득세 포함 절감 상당 " + won(includingLocal),
      eligible: won(totalElig),
      credit: won(credit),
      includingLocal: won(includingLocal) + " (지방소득세 10% 포함 시)",
      selfOut: won(selfAmt) + " → 세액공제 " + won(Math.floor(selfAmt * 0.15)),
      preOut: preN + "명 · 지출 " + won(preN * preAmt) + " → 공제대상 " + won(preElig) + " · 세액공제 " + won(Math.floor(preElig * 0.15)),
      k12Out: k12N + "명 · 지출 " + won(k12N * (k12Amt + k12Art)) + " → 공제대상 " + won(k12Elig) + " · 세액공제 " + won(Math.floor(k12Elig * 0.15)),
      collegeOut: collegeN + "명 · 지출 " + won(collegeN * collegeAmt) + " → 공제대상 " + won(collegeElig) + " · 세액공제 " + won(Math.floor(collegeElig * 0.15)),
      specialOut: won(special) + " → 세액공제 " + won(Math.floor(special * 0.15)),
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 71. 국내 · 해외주식 양도세 · 수수료 ---------------- */
  function calcStockFeeTax(f, r) {
    var market = val(f, "market") || "dminor";
    var exchange = val(f, "exchange") || "kospi";
    showWhen(f, [market]);
    var buy = num(f, "buy"), sell = num(f, "sell");
    if (buy <= 0 || sell <= 0) return showError(r, "매수 금액과 매도 금액을 모두 입력해 주세요.");
    if (buy > 100000000000 || sell > 100000000000) return showError(r, "금액은 1,000억원 이하로 입력해 주세요.");
    var feeRate = num(f, "feeRate");
    if (feeRate < 0 || feeRate > 5) return showError(r, "수수료율은 0~5% 사이로 입력해 주세요.");
    ok(r);

    var EX_RATE = { kospi: 0.0020, kosdaq: 0.0020, knex: 0.0010 };
    var EX_NAME = { kospi: "코스피", kosdaq: "코스닥", knex: "코넥스" };
    var buyFee = buy * feeRate / 100;
    var sellFee = sell * feeRate / 100;
    var txRate = market === "overseas" ? 0 : (EX_RATE[exchange] || 0.0020);
    var txTax = market === "overseas" ? 0 : sell * txRate;
    var gain = sell - buy - buyFee - sellFee - txTax;
    var basicDed = 0, base = 0, tax = 0, local = 0;
    var rateText = "비과세 (대주주 아님 · 장내)";
    var statusText = "국내 상장주식 소액주주 · 양도소득세 비과세";
    if (market !== "dminor") {
      basicDed = checked(f, "basic") ? Math.min(2500000, Math.max(0, gain)) : 0;
      base = Math.max(0, gain - basicDed);
      if (market === "overseas") {
        tax = floor10(base * 0.20);
        rateText = "20% (해외주식 · 지방소득세 포함 22%)";
        statusText = "해외주식 · 양도소득세 과세 (연 250만원 공제)";
      } else if (checked(f, "smallBiz")) {
        tax = floor10(base * 0.10);
        rateText = "10% (대주주 · 중소기업)";
        statusText = "국내 대주주 · 중소기업 주식 10%";
      } else if (checked(f, "short")) {
        tax = floor10(base * 0.30);
        rateText = "30% (대주주 · 중소기업 외 1년 미만)";
        statusText = "국내 대주주 · 중소기업 외 1년 미만 30%";
      } else if (base <= 300000000) {
        tax = floor10(base * 0.20);
        rateText = "20% (대주주 · 과세표준 3억원 이하)";
        statusText = "국내 대주주 · 20%";
      } else {
        tax = floor10(60000000 + (base - 300000000) * 0.25);
        rateText = "20~25% 누진 (3억원 초과분 25%)";
        statusText = "국내 대주주 · 20~25% 누진";
      }
      local = floor10(tax * 0.10);
    }
    var totalTax = tax + local;
    var fees = buyFee + sellFee;
    var totalCost = fees + txTax + totalTax;
    var net = sell - buy - totalCost;
    var returnPct = net / buy * 100;

    function row(label, txText, taxText, on) {
      return '<tr' + (on ? ' style="background:rgba(255,255,255,.07);font-weight:700"' : '') + '><td>' + label + '</td><td>' + txText + '</td><td>' + taxText + '</td></tr>';
    }
    var tbl = '<table><thead><tr><th>구분</th><th>증권거래세 (매도)</th><th>양도소득세 (지방세 포함)</th></tr></thead><tbody>';
    tbl += row('코스피 소액주주', '0.20%', '비과세', market === 'dminor' && exchange === 'kospi');
    tbl += row('코스닥 소액주주', '0.20%', '비과세', market === 'dminor' && exchange === 'kosdaq');
    tbl += row('코넥스 소액주주', '0.10%', '비과세', market === 'dminor' && exchange === 'knex');
    tbl += row('국내 대주주', '0.20% / 0.10%', '10% · 20~25% · 30% (+지방 10%)', market === 'dmajor');
    tbl += row('해외주식', '없음', '250만원 공제 후 22%', market === 'overseas');
    tbl += '</tbody></table>';

    var note = "";
    if (market === 'dminor') {
      note += "국내 상장주식 소액주주가 증권시장에서 양도한 차익은 양도소득세 과세 대상이 아닙니다. 대신 매도금액의 " + (txRate * 100).toFixed(2) + "%인 증권거래세" + (exchange === 'kospi' ? "(거래세 0.05% + 농어촌특별세 0.15%)" : "") + " " + won(txTax) + "과 매수·매도 수수료 " + won(fees) + "을 냅니다. ";
    } else if (market === 'overseas') {
      note += "해외주식 양도차익 " + won(gain) + "에서 기본공제 " + won(basicDed) + "을 빼면 과세표준은 " + won(base) + "입니다. 양도소득세 20% " + won(tax) + "과 지방소득세 10% " + won(local) + ", 수수료 " + won(fees) + "을 합치면 총비용은 " + won(totalCost) + ", 세후 손익은 " + won(net) + "입니다. ";
      note += "해외주식은 예정신고 없이 다음 해 5월 1~31일 확정신고하며, 결제일 기준환율로 원화 환산합니다. 같은 해 해외주식·국내 대주주 주식 손익을 통산하고 기본공제 250만원은 국내·해외 합쳐 한 번만 받을 수 있습니다. ";
      note += "외국납부세액공제, 환전 수수료(필요경비 불인정), 2026년 한시 RIA 특례는 반영하지 않았습니다.";
    } else {
      note += "국내 대주주 양도차익 " + won(gain) + "에서 기본공제 " + won(basicDed) + "을 빼면 과세표준은 " + won(base) + "입니다. 적용 세율은 " + rateText + "이고 양도소득세 " + won(tax) + ", 지방소득세 10% " + won(local) + ", 수수료 " + won(fees) + ", 증권거래세 " + won(txTax) + "을 합치면 총비용은 " + won(totalCost) + ", 세후 손익은 " + won(net) + "입니다. ";
      note += "대주주는 양도한 달의 말일부터 2개월 내 예정신고하고 다음 해 5월에 확정신고합니다. 증권거래세·농어촌특별세와 위탁매매수수료는 필요경비로 인정되며, 기본공제 250만원은 국내 대주주·해외주식 합산 연 1회입니다. 대주주 판정은 직전 사업연도 종료일 현재 종목당 50억원 이상 또는 지분율 코스피 1%·코스닥 2%·코넥스 4% 기준입니다.";
    }
    if (gain <= 0) note += " 이번 거래는 양도차손이라 양도소득세가 0원입니다. 손실은 같은 해 같은 주식 묶음 안에서만 통산되고 다음 해로 이월되지 않습니다.";

    paint(r, {
      total: fmt(totalCost),
      sub: statusText + " · 세금 " + won(totalTax) + " + 수수료·거래세 " + won(fees + txTax) + " · 세후 손익 " + won(net),
      status: statusText,
      gain: won(gain),
      buyFee: won(buyFee) + " (" + buyFee.toFixed(0) + "원)",
      sellFee: won(sellFee),
      txTax: market === 'overseas' ? "없음 (해외주식)" : won(txTax) + " (" + EX_NAME[exchange] + " " + (txRate * 100).toFixed(2) + "%)",
      basicDed: market === 'dminor' ? "해당 없음 (비과세)" : (basicDed > 0 ? won(basicDed) : "적용 안 함 (다른 거래에서 공제)"),
      base: market === 'dminor' ? "과세 없음" : won(base),
      rate: rateText,
      tax: won(tax),
      local: won(local),
      taxTotal: won(totalTax),
      net: won(net),
      returnPct: returnPct.toFixed(1) + "%",
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 72. 자동차 연간 유지비 총계 ---------------- */
  function calcCarMaintenanceCost(f, r) {
    var km = num(f, "km"), eff = num(f, "eff"), fuelPrice = num(f, "fuelPrice");
    if (km <= 0 || km > 100000) return showError(r, "월 주행거리는 1~100,000km 사이로 입력해 주세요.");
    if (eff <= 0 || eff > 100) return showError(r, "연비는 0~100km/L 사이로 입력해 주세요.");
    if (fuelPrice <= 0 || fuelPrice > 10000) return showError(r, "유가는 0~10,000원/L 사이로 입력해 주세요.");
    var carTax = Math.max(0, num(f, "carTax")), insurance = Math.max(0, num(f, "insurance"));
    var oilCost = Math.max(0, num(f, "oilCost")), oilCycle = num(f, "oilCycle");
    var tireCost = Math.max(0, num(f, "tireCost")), tireCycle = num(f, "tireCycle");
    var brakeCost = Math.max(0, num(f, "brakeCost")), brakeCycle = num(f, "brakeCycle");
    var miscMaint = Math.max(0, num(f, "miscMaint"));
    var monthlyOther = Math.max(0, num(f, "monthlyOther"));
    if (oilCost > 0 && oilCycle <= 0) return showError(r, "엔진오일 교체 주기를 1km 이상으로 입력해 주세요.");
    if (tireCost > 0 && tireCycle <= 0) return showError(r, "타이어 교체 주기를 1km 이상으로 입력해 주세요.");
    if (brakeCost > 0 && brakeCycle <= 0) return showError(r, "브레이크 패드 교체 주기를 1km 이상으로 입력해 주세요.");
    ok(r);

    var annualKm = km * 12;
    var fuel = annualKm / eff * fuelPrice;
    var fuelTxt = (Math.round(fuelPrice * 10) / 10).toLocaleString("ko-KR");
    var oil = oilCycle > 0 ? annualKm / oilCycle * oilCost : 0;
    var tire = tireCycle > 0 ? annualKm / tireCycle * tireCost : 0;
    var brake = brakeCycle > 0 ? annualKm / brakeCycle * brakeCost : 0;
    var supplies = oil + tire + brake + miscMaint;
    var other = monthlyOther * 12;
    var total = fuel + carTax + insurance + supplies + other;
    var monthly = total / 12;
    var perKm = total / annualKm;
    var fuelPerKm = eff > 0 ? fuelPrice / eff : 0;

    var parts = [
      { label: "유류비", val: fuel },
      { label: "자동차세", val: carTax },
      { label: "자동차보험료", val: insurance },
      { label: "엔진오일·필터", val: oil },
      { label: "타이어", val: tire },
      { label: "브레이크 패드", val: brake },
      { label: "기타 정비·소모품", val: miscMaint },
      { label: "주차·통행료·세차 등", val: other }
    ];
    var tbl = '<table><thead><tr><th>항목</th><th>연간</th><th>월</th><th>비중</th></tr></thead><tbody>';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      tbl += '<tr><td>' + p.label + '</td><td>' + won(p.val) + '</td><td>' + won(p.val / 12) + '</td><td>' + pct1(total > 0 ? p.val / total * 100 : 0) + '</td></tr>';
    }
    tbl += '<tr style="font-weight:700"><td>합계</td><td>' + won(total) + '</td><td>' + won(monthly) + '</td><td>100%</td></tr>';
    tbl += '</tbody></table>';

    var note = "연 주행거리 " + fmt(annualKm) + "km(월 " + fmt(km) + "km × 12), 연비 " + eff + "km/L, 유가 " + fmt(fuelPrice) + "원/L 기준입니다. ";
    note += "연료비는 " + fmt(annualKm) + " ÷ " + eff + " = " + fmt(annualKm / eff) + "L × " + fuelTxt + "원 = " + won(fuel) + "입니다. ";
    note += "소모품비는 연 주행거리 ÷ 교체 주기 × 1회 비용으로 환산해 엔진오일 " + won(oil) + ", 타이어 " + won(tire) + ", 브레이크 패드 " + won(brake) + ", 기타 " + won(miscMaint) + "입니다. ";
    note += "연간 총 유지비 " + won(total) + "을 12로 나누면 월 " + won(monthly) + ", 연 주행거리로 나누면 1km당 " + won(perKm) + "입니다(연료비만 보면 1km당 " + won(fuelPerKm) + "). ";
    note += "감가상각·할부이자·고장 수리비·정기검사비는 포함하지 않았습니다. 유가는 2026.12.20 오피넷 전국 평균(휘발유 1,815.2·경유 1,806.8·LPG 1,177.9원/L)이 기본값이고, 자동차세·보험료는 실제 고지서·갱신 안내서 금액으로 바꿔 넣으세요.";

    paint(r, {
      total: fmt(total),
      sub: "월평균 " + won(monthly) + " · 1km당 " + won(perKm) + " · 연 " + fmt(annualKm) + "km 기준",
      monthly: won(monthly),
      perKm: won(perKm) + " (연료비만 " + won(fuelPerKm) + ")",
      annualKm: fmt(annualKm) + "km",
      fuel: won(fuel) + " (" + fmt(annualKm / eff) + "L × " + fuelTxt + "원)",
      tax: won(carTax),
      insurance: won(insurance),
      supplies: won(supplies),
      oil: won(oil),
      tire: won(tire),
      brake: won(brake),
      misc: won(miscMaint),
      other: won(other) + (monthlyOther > 0 ? " (월 " + won(monthlyOther) + ")" : ""),
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 73. 전세보증보험 보증료 (HUG·HF·SGI) ---------------- */
  var JG_HUG = {
    apt: [[0.097, 0.117, 0.137], [0.102, 0.124, 0.146], [0.107, 0.131, 0.154], [0.113, 0.138, 0.164]],
    other: [[0.111, 0.142, 0.172], [0.117, 0.151, 0.184], [0.124, 0.161, 0.197], [0.132, 0.172, 0.211]]
  };
  var JG_HUG_BRACKET = ["1억원 이하", "1억 초과~2억원 이하", "2억 초과~5억원 이하", "5억원 초과"];
  var JG_HUG_RATIO = ["부채비율 70% 이하", "부채비율 70% 초과~80% 이하", "부채비율 80% 초과"];

  function calcJeonseGuarantee(f, r) {
    var debtMode = val(f, "debtMode") || "auto";
    showWhen(f, [debtMode]);
    var deposit = Math.max(0, num(f, "deposit"));
    var price = Math.max(0, num(f, "price"));
    var senior = Math.max(0, num(f, "senior"));
    if (deposit <= 0) return showError(r, "전세보증금을 입력해 주세요.");
    if (price <= 0) return showError(r, "주택가격(시세 또는 공시가격)을 입력해 주세요.");
    ok(r);
    var type = val(f, "type") || "apt";
    var region = val(f, "region") || "metro";
    var years = Math.max(1, num(f, "years") || 2);
    var days = years * 365;
    var houseVal = price * 0.9;
    var debtRatio = debtMode === "manual" ? Math.max(0, num(f, "debt")) : (senior + deposit) / houseVal * 100;
    var isApt = type === "apt";
    var bracket = deposit <= 100000000 ? 0 : deposit <= 200000000 ? 1 : deposit <= 500000000 ? 2 : 3;
    var ratioIdx = debtRatio <= 70 ? 0 : debtRatio <= 80 ? 1 : 2;
    var hugRate = JG_HUG[isApt ? "apt" : "other"][bracket][ratioIdx];
    var hugRaw = Math.round(deposit * hugRate / 100 * days / 365);
    var surcharge = senior > houseVal * 0.5 ? 0.1 : 0;
    var hugSurcharged = Math.round(hugRaw * (1 + surcharge));
    var discMap = { none: 0, newlywed: 0.4, multichild: 0.4, lowincome: 0.6, singleparent: 0.6, senior65: 0.6 };
    var discLabelMap = { none: "없음", newlywed: "신혼부부 40%", multichild: "다자녀 40%", lowincome: "저소득 60%", singleparent: "한부모 60%", senior65: "1인 고령 60%" };
    var discKey = val(f, "discount") || "none";
    var disc = discMap[discKey] || 0;
    var ec = checked(f, "ec");
    var hugFinal = Math.round(hugSurcharged * (1 - disc) * (ec ? 0.97 : 1));

    var ltv = (senior + deposit) / price * 100;
    var hfRate = ltv <= 70 ? 0.04 : ltv <= 80 ? 0.11 : ltv <= 90 ? 0.18 : 0;
    var hfFee = hfRate > 0 ? Math.round(deposit * hfRate / 100 * days / 365) : 0;
    var sgiFactor = ltv <= 50 ? 0.7 : ltv <= 60 ? 0.8 : ltv <= 80 ? 1.0 : ltv <= 90 ? 1.2 : 0;
    var sgiBase = isApt ? 0.229 : 0.260;
    var sgiRate = sgiBase * sgiFactor;
    var sgiFee = sgiFactor > 0 ? Math.round(deposit * sgiRate / 100 * days / 365) : 0;

    var regionCap = region === "metro" ? 700000000 : 500000000;
    var hugLimit = Math.max(0, Math.min(regionCap, Math.floor(houseVal - senior)));
    var hugReasons = [];
    if (deposit > hugLimit) hugReasons.push("보증금이 한도(" + manwon(hugLimit) + ") 초과");
    var seniorCapRatio = type === "house" ? 0.8 : 0.6;
    if (senior > houseVal * seniorCapRatio) hugReasons.push("선순위가 주택가액의 " + Math.round(seniorCapRatio * 100) + "% 초과");
    var hugOk = hugReasons.length === 0;

    var hfReasons = [];
    if (deposit > hugLimit) hfReasons.push("보증금 한도 초과");
    if (senior > houseVal * 0.7) hfReasons.push("선순위 한도 초과");
    if (price > 1200000000) hfReasons.push("주택가격 12억원 초과");
    var hfOk = hfReasons.length === 0;

    var sgiCap = isApt ? Infinity : 1000000000;
    var sgiLimit = Math.max(0, Math.min(sgiCap, Math.floor(houseVal - senior)));
    var sgiReasons = [];
    if (ltv > 90) sgiReasons.push("LTV " + pct1(ltv) + " > 90%");
    if (!isApt && deposit > sgiLimit) sgiReasons.push("보증금이 한도(" + manwon(sgiLimit) + ") 초과");
    var sgiOk = sgiReasons.length === 0 && ltv <= 90;

    var supportKey = val(f, "support") || "none";
    var supportTxt = "— (보증금 3억원 이하 무주택이면 신청 가능)";
    var supportAmt = 0;
    if (supportKey !== "none") {
      if (deposit <= 300000000) {
        if (supportKey === "other") supportAmt = Math.round(Math.min(400000, hugFinal * 0.9));
        else supportAmt = Math.min(400000, hugFinal);
        supportTxt = won(supportAmt) + " (" + (supportKey === "other" ? "낸 보증료의 90%" : "낸 보증료 전액") + " · 최대 40만원)";
      } else {
        supportTxt = "0원 (보증금 3억원 초과로 지원 대상 아님)";
      }
    }

    var adjustTxt = discLabelMap[discKey] + (surcharge ? " · 선순위 50% 초과 할증 10%" : "") + (ec ? " · 전자계약 3%" : "");
    var sub = "연 " + hugRate.toFixed(3) + "% × " + years + "년(" + fmt(days) + "일) · 할인 전 " + won(hugRaw) + " → 적용 후 " + won(hugFinal);
    if (disc === 0 && !ec && surcharge === 0) sub = "연 " + hugRate.toFixed(3) + "% × " + years + "년(" + fmt(days) + "일) · 할인·할증 없음";

    var tbl = '<table><thead><tr><th>기관</th><th>연 요율</th><th>보증료(' + years + '년)</th><th>가입 조건</th></tr></thead><tbody>';
    tbl += '<tr style="background:rgba(255,255,255,.07)"><td>HUG</td><td>' + hugRate.toFixed(3) + '%</td><td>' + fmt(hugFinal) + '원</td><td>' + (hugOk ? "가능" : "불가") + '</td></tr>';
    tbl += '<tr><td>HF</td><td>' + (hfRate > 0 ? hfRate.toFixed(2) + "%" : "—") + '</td><td>' + (hfRate > 0 ? fmt(hfFee) + "원" : "—") + '</td><td>' + (hfOk ? "전세자금보증 이용자만" : "불가") + '</td></tr>';
    tbl += '<tr><td>SGI</td><td>' + (sgiFactor > 0 ? sgiRate.toFixed(3) + "%" : "—") + '</td><td>' + (sgiFactor > 0 ? fmt(sgiFee) + "원" : "—") + '</td><td>' + (sgiOk ? "가능" : "불가") + '</td></tr>';
    tbl += '</tbody></table>';

    var note = "HUG 보증료 = 보증금 " + won(deposit) + " × 연 " + hugRate.toFixed(3) + "% × " + fmt(days) + "일 ÷ 365 = " + won(hugRaw) + "입니다. ";
    note += "부채비율 " + pct1(debtRatio) + "는 " + (debtMode === "manual" ? "직접 입력한 값" : "(선순위 " + manwon(senior) + " + 보증금 " + manwon(deposit) + ") ÷ 주택가액 " + manwon(houseVal) + "(주택가격 " + manwon(price) + " × 90%)") + "으로 " + (isApt ? "아파트" : "기타 주택") + " " + JG_HUG_BRACKET[bracket] + " · " + JG_HUG_RATIO[ratioIdx] + " 칸에 해당합니다. ";
    if (surcharge) note += "선순위채권이 주택가액의 50%를 넘어 10% 할증해 " + won(hugSurcharged) + "이 됐습니다. ";
    if (disc > 0) note += discLabelMap[discKey] + " 할인을 적용했습니다(무주택자만, 중복 불가). ";
    if (ec) note += "전자계약 3% 할인을 별도로 적용했습니다. ";
    note += "HF는 LTV " + pct1(ltv) + "로 연 " + (hfRate > 0 ? hfRate.toFixed(2) + "%" : "요율 없음") + ", SGI는 LTV 계수 " + (sgiFactor > 0 ? sgiFactor.toFixed(1) : "—") + "를 적용한 참고값입니다(HF 우대가구는 0.01~0.03%p 인하). ";
    note += "실제 보증료와 가입 가능 여부는 심사에서 정한 주택가격·계약일수·임대인 등에 따라 달라집니다. 보증료 지원사업은 실제 낸 보증료 기준 최대 40만원입니다.";

    paint(r, {
      total: fmt(hugFinal),
      sub: sub,
      debtRatio: pct1(debtRatio) + (debtMode === "manual" ? " (직접 입력)" : " ((선순위 " + manwon(senior) + " + 보증금 " + manwon(deposit) + ") ÷ 주택가액 " + manwon(houseVal) + ")"),
      houseVal: won(Math.round(houseVal)) + " (주택가격 " + manwon(price) + " × 90%)",
      hugRate: "연 " + hugRate.toFixed(3) + "% (" + (isApt ? "아파트" : "기타") + " · " + JG_HUG_BRACKET[bracket] + " · " + JG_HUG_RATIO[ratioIdx] + ")",
      hugBase: won(hugRaw),
      hugAdjust: adjustTxt,
      hfFee: hfRate > 0 ? won(hfFee) + " (LTV " + pct1(ltv) + " → 연 " + hfRate.toFixed(2) + "%)" : "LTV 90% 초과로 가입 불가",
      sgiFee: sgiFactor > 0 ? won(sgiFee) + " (LTV " + pct1(ltv) + " → 계수 " + sgiFactor.toFixed(1) + " · 연 " + sgiRate.toFixed(3) + "%)" : "LTV 90% 초과로 가입 불가",
      hugLimit: manwon(hugLimit) + " (" + (region === "metro" ? "수도권" : "수도권 외") + " 상한 " + manwon(regionCap) + " · 주택가액 90% − 선순위 " + manwon(Math.max(0, houseVal - senior)) + " 중 작은 금액)",
      hugOk: hugOk ? "가능" : "불가 — " + hugReasons.join(", "),
      hfOk: hfOk ? "자격 충족 (전세자금보증 이용자만)" : "불가 — " + hfReasons.join(", "),
      sgiOk: sgiOk ? "가능" : "불가 — " + sgiReasons.join(", "),
      support: supportTxt,
      net: won(hugFinal - supportAmt),
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 74. 2026~2027 다자녀 혜택 ---------------- */
  function calcMultiChildBenefit(f, r) {
    var count = Math.round(num(f, "count")) || 1;
    var youngest = Math.round(num(f, "youngest"));
    if (youngest < 0 || youngest >= 18) return showError(r, "막내 자녀 만 나이를 0~17세로 입력해 주세요. 18세 미만 자녀가 기준이라 18세 이상이면 계산할 수 없습니다.");
    var region = val(f, "region") || "seoul";
    var household = val(f, "household") || "4";
    var elecBill = Math.max(0, num(f, "elec"));
    var transit = Math.max(0, num(f, "transit"));
    var heating = val(f, "heating") || "citygas";
    var gasUse = val(f, "gas") || "cooking_heating";
    var carPrice = Math.max(0, num(f, "carPrice"));
    var carType = val(f, "carType") || "passenger5";
    var applyCar = checked(f, "applyCar");
    ok(r);

    var is3 = count >= 3, is2 = count === 2;

    /* 자동차 취득세 */
    var base = Math.round(carPrice / 1.1);
    var carRate = (carType === "van" || carType === "truck") ? 0.05 : 0.07;
    var tax0 = floor10(base * carRate);
    var carRelief = 0, carPay = tax0, carNote = "1자녀는 감면 대상 아님";
    if (applyCar && count >= 2 && tax0 > 0) {
      var smallPassenger = carType === "passenger5";
      if (is3) {
        if (smallPassenger) { carRelief = Math.min(tax0, 1400000); carNote = "3자녀 이상 면제 (6인승 이하 140만원 한도)"; }
        else if (tax0 <= 2000000) { carRelief = tax0; carNote = "3자녀 이상 면제"; }
        else { carRelief = floor10(tax0 * 0.85); carNote = "3자녀 이상 면제 · 200만원 초과분 15% 최소납부"; }
      } else {
        if (smallPassenger) { carRelief = tax0 <= 1400000 ? floor10(tax0 * 0.5) : 700000; carNote = "2자녀 50% 경감 (6인승 이하 70만원 한도)"; }
        else { carRelief = floor10(tax0 * 0.5); carNote = "2자녀 50% 경감"; }
      }
      carPay = tax0 - carRelief;
    } else if (!applyCar) carNote = "감면 미신청";

    /* 전기요금 */
    var elecEligible = is3 || household === "5" || youngest < 3;
    var elecMonth = elecEligible ? Math.min(floor10(elecBill * 0.3), 16000) : 0;
    var elecYear = elecMonth * 12;

    /* 도시가스·지역난방 */
    var gasYear = 0, gasTxt = "0원 (3자녀 이상만 대상)";
    if (is3) {
      if (heating === "citygas") {
        if (gasUse === "cooking") { gasYear = 420 * 12; gasTxt = "취사 전용 월 420원 × 12개월"; }
        else { gasYear = 18000 * 4 + 2470 * 8; gasTxt = "동절기(12~3월) 월 18,000원 × 4 + 그 외 월 2,470원 × 8"; }
      } else if (heating === "district") { gasYear = 4000 * 12; gasTxt = "지역난방 월 4,000원 × 12개월"; }
      else gasTxt = "도시가스·지역난방 아님";
    }

    /* K-패스 */
    var kRate = is3 ? 0.5 : is2 ? 0.3 : 0;
    var kMonth = transit > 0 && kRate > 0 ? floor10(transit * kRate) : 0;
    var kYear = kMonth * 12;

    var recurring = elecYear + gasYear + kYear;
    var firstYear = carRelief + recurring;

    var childTax = count === 1 ? 250000 : count === 2 ? 550000 : 550000 + (count - 2) * 400000;
    var highway = is3 ? "주말·공휴일 20%" : is2 ? "주말·공휴일 10%" : "해당 없음";
    var sewer;
    if (region === "seoul") sewer = count >= 2 ? "서울 하수도 30% 감면 (2026.3 납기분부터)" : "해당 없음";
    else if (region === "incheon") sewer = is3 ? "인천 하수도 20% 감면" : is2 ? "인천 하수도 10% 감면" : "해당 없음";
    else sewer = "지자체별 상이 (주민센터 확인)";
    var special = count >= 2 ? "가능 (미성년 자녀 2명 이상)" : "해당 없음 (2명 이상)";
    var daycare = count >= 2 ? "2자녀 이상 우선입소 1순위" + (youngest < 6 ? " · 막내가 어린이집 연령(만 0~5세)" : "") : "해당 없음 (2명 이상)";

    var benefits = [];
    if (carRelief > 0) benefits.push("자동차 취득세");
    if (elecEligible) benefits.push("전기요금");
    if (gasYear > 0) benefits.push(heating === "district" ? "지역난방" : "도시가스");
    if (kYear > 0) benefits.push("K-패스");
    if (count >= 2) benefits.push("고속도로");
    if ((region === "seoul" || region === "incheon") && count >= 2) benefits.push("하수도");
    if (count >= 2) benefits.push("특별공급");
    if (count >= 2) benefits.push("어린이집 우선입소");
    if (is3) benefits.push("개별소비세");
    if (is3) benefits.push("국민연금 크레딧");
    benefits.push("자녀세액공제");

    var tbl = '<table><thead><tr><th>혜택</th><th>금액·요건</th><th>신청처</th></tr></thead><tbody>';
    tbl += "<tr><td>자동차 취득세</td><td>" + (carRelief > 0 ? "감면 " + fmt(carRelief) + "원 · 납부 " + fmt(carPay) + "원 (" + carNote + ")" : carNote + " · 산출 " + fmt(tax0) + "원") + "</td><td>시·군·구 차량등록</td></tr>";
    tbl += "<tr><td>전기요금</td><td>" + (elecEligible ? "월 " + fmt(elecMonth) + "원 · 연 " + fmt(elecYear) + "원 (30%, 월 1.6만원 한도)" : "대상 아님 (3자녀·5인 가구·36개월 미만 영아)") + "</td><td>한전ON·123</td></tr>";
    tbl += "<tr><td>도시가스·지역난방</td><td>" + gasTxt + (gasYear > 0 ? " = 연 " + fmt(gasYear) + "원" : "") + "</td><td>도시가스사·난방사업자</td></tr>";
    tbl += "<tr><td>K-패스</td><td>" + (kRate > 0 ? (is3 ? "3자녀 50%" : "2자녀 30%") + " · 월 " + fmt(kMonth) + "원 · 연 " + fmt(kYear) + "원" : "2자녀 이상 대상") + "</td><td>K-패스 앱</td></tr>";
    tbl += "<tr><td>고속도로 통행료</td><td>" + highway + " (주말·공휴일, 재정고속도로, 2029.8.21까지)</td><td>하이패스 홈페이지</td></tr>";
    tbl += "<tr><td>하수도 요금</td><td>" + sewer + "</td><td>상수도사업본부·주민센터</td></tr>";
    tbl += "<tr><td>다자녀 특별공급</td><td>" + special + "</td><td>청약홈</td></tr>";
    tbl += "<tr><td>자녀세액공제</td><td>" + fmt(childTax) + "원 (연말정산, 만 9세 이상 자녀)</td><td>국세청</td></tr>";
    tbl += "<tr><td>개별소비세</td><td>" + (is3 ? "신차 출고 시 300만원 한도 면제" : "3자녀 이상 대상") + "</td><td>차량 구매처·세무서</td></tr>";
    tbl += "</tbody></table>";

    var sub = "연간 반복 " + won(recurring) + " + 자동차 취득세 1회 " + won(carRelief) + " (" + count + "자녀 · 막내 " + youngest + "세)";
    var note = "18세 미만 " + count + "자녀, 막내 만 " + youngest + "세 기준입니다. ";
    if (tax0 > 0) note += "자동차 과세표준 " + won(base) + "(부가세 포함 " + won(carPrice) + " ÷ 1.1), 세율 " + Math.round(carRate * 100) + "% → 산출 취득세 " + won(tax0) + "에서 " + won(carRelief) + "을 감면해 " + won(carPay) + "을 냅니다. ";
    if (elecEligible) note += "전기요금은 " + (is3 ? "3자녀 이상" : household === "5" ? "5인 이상 가구" : "36개월 미만 영아") + " 요건으로 월 " + won(elecMonth) + "(" + won(elecBill) + "의 30%, 월 1.6만원 한도)입니다. ";
    if (gasYear > 0) note += "도시가스·지역난방은 " + gasTxt + "로 연 " + won(gasYear) + "입니다. ";
    if (kRate > 0) note += "K-패스는 월 대중교통비 " + won(transit) + "의 " + Math.round(kRate * 100) + "%로 월 " + won(kMonth) + "입니다(월 15회 이상 이용). ";
    note += "자녀세액공제 " + won(childTax) + "은 위 절감액 합계에 넣지 않았습니다(연말정산에서 결정세액 한도 내 공제). ";
    note += "혜택은 자동 적용되지 않으므로 한전·도시가스사·지자체·청약홈에 따로 신청해야 하고, 지자체 조례·예산에 따라 달라질 수 있습니다.";

    paint(r, {
      total: fmt(firstYear),
      sub: sub,
      family: count + "명 (18세 미만) · 막내 " + youngest + "세",
      count: benefits.length + "개 — " + benefits.join(", "),
      car: carRelief > 0 ? "감면 " + won(carRelief) + " · 납부 " + won(carPay) + " (" + carNote + ")" : carNote + " · 산출 " + won(tax0),
      elecMonth: elecEligible ? won(elecMonth) + " (" + won(elecBill) + "의 30%, 한도 16,000원)" : "대상 아님",
      elecYear: won(elecYear),
      gasYear: gasYear > 0 ? won(gasYear) + " (" + gasTxt + ")" : gasTxt,
      kpassMonth: kRate > 0 && transit > 0 ? won(kMonth) + " (" + Math.round(kRate * 100) + "%)" : (kRate > 0 ? "대중교통비를 입력하세요" : "2자녀 이상 대상"),
      kpassYear: won(kYear),
      recurring: won(recurring),
      childTax: won(childTax) + " (" + count + "자녀 · 만 9세 이상 기준)",
      highway: highway,
      sewer: sewer,
      special: special,
      daycare: daycare,
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 75. 자영업자 건강보험·국민연금 비교 ---------------- */
  function calcSelfEmployedInsurance(f, r) {
    var income = Math.max(0, num(f, "income"));
    var property = Math.max(0, num(f, "property"));
    var deposit = Math.max(0, num(f, "deposit"));
    var rent = Math.max(0, num(f, "rent"));
    if (income <= 0 && property <= 0 && deposit <= 0 && rent <= 0) return showError(r, "사업소득금액이나 재산을 하나 이상 입력해 주세요.");
    ok(r);
    var avgWage = Math.max(0, num(f, "avgWage"));
    var yellowPay = Math.max(0, num(f, "yellow"));
    var hasCar = checked(f, "car");

    /* 지역가입 */
    var incomeMonth = income / 12;
    var incomePrem = floor10(incomeMonth * 0.0719);
    var propBase = Math.max(0, property + (deposit + rent * 40) * 0.3 - 100000000);
    var g = propBase > 0 ? nhisGrade(propBase / 10000) : { grade: 0, score: 0 };
    var propPrem = floor10(g.score * 211.5);
    var rawHealth = incomePrem + propPrem;
    var healthLocal = Math.min(Math.max(rawHealth, 20160), 4591740);
    var careLocal = floor10(healthLocal * 0.9448 / 7.19);
    var pBaseLocal = Math.min(Math.max(Math.floor(income / 12 / 1000) * 1000, 410000), 6590000);
    var pensionLocal = floor10(pBaseLocal * 0.095);
    var localTotal = healthLocal + careLocal + pensionLocal;

    /* 임의계속 (건강보험) */
    var basicHealth = floor10(avgWage * 0.0719 * 0.5);
    var extraHealth = floor10(Math.max(0, income - 20000000) / 12 * 0.0719);
    var healthCont = basicHealth + extraHealth;
    var careCont = floor10(healthCont * 0.9448 / 7.19);
    var pensionCont = pensionLocal;
    var contTotal = healthCont + careCont + pensionCont;

    /* 직장가입 (대표) */
    var wageMonth = Math.floor(income / 12 / 1000) * 1000;
    var healthTotalW = Math.min(Math.max(Math.floor(wageMonth * 0.0719), 20160), 9183480);
    var healthMine = Math.floor(healthTotalW / 2);
    var careMine = floor10(healthMine * 0.9448 / 7.19);
    var pBaseWork = Math.min(Math.max(wageMonth, 410000), 6590000);
    var pensionMine = floor10(pBaseWork * 0.0475);
    var pensionBoss = floor10(pBaseWork * 0.0475);
    var workMine = healthMine + careMine + pensionMine;
    var workTotal = workMine + healthMine + careMine + pensionBoss;

    var diffCont = contTotal - localTotal;
    var diffWork = workTotal - localTotal;
    var cheapest = "지역가입";
    var minVal = localTotal;
    if (contTotal < minVal) { minVal = contTotal; cheapest = "임의계속"; }
    if (workTotal < minVal) { minVal = workTotal; cheapest = "직장가입(본인+사업주)"; }
    var cheapestTxt = cheapest + " — 월 " + won(minVal) + (minVal === localTotal ? " (지역가입 기준)" : " (지역가입 대비 " + won(localTotal - minVal) + " 적음)");

    var brackets = [[14000000, 0.06], [50000000, 0.15], [88000000, 0.24], [150000000, 0.35], [300000000, 0.38], [500000000, 0.40], [1000000000, 0.42], [Infinity, 0.45]];
    var marginal = 0.45;
    for (var i = 0; i < brackets.length; i++) { if (income <= brackets[i][0]) { marginal = brackets[i][1]; break; } }
    var marginalWithLocal = marginal * 1.1;

    var yellowLimit = income <= 40000000 ? 6000000 : income <= 60000000 ? 5000000 : income <= 100000000 ? 4000000 : 2000000;
    var yellowDeduct = Math.min(yellowPay, yellowLimit);
    var yellowSave = Math.round(yellowDeduct * marginalWithLocal);
    var annualHealth = (healthLocal + careLocal) * 12;
    var healthSave = Math.round(annualHealth * marginalWithLocal);
    var annualPension = pensionLocal * 12;
    var pensionSave = Math.round(annualPension * marginalWithLocal);
    var totalSave = yellowSave + healthSave + pensionSave;

    var tbl = '<table><thead><tr><th>항목</th><th>지역가입</th><th>임의계속</th><th>직장가입</th></tr></thead><tbody>';
    tbl += '<tr><td>건강보험료</td><td>' + fmt(healthLocal) + '</td><td>' + fmt(healthCont) + '</td><td>' + fmt(healthMine) + '</td></tr>';
    tbl += '<tr><td>장기요양</td><td>' + fmt(careLocal) + '</td><td>' + fmt(careCont) + '</td><td>' + fmt(careMine) + '</td></tr>';
    tbl += '<tr><td>국민연금</td><td>' + fmt(pensionLocal) + '</td><td>' + fmt(pensionCont) + '</td><td>' + fmt(pensionMine) + '</td></tr>';
    tbl += '<tr style="font-weight:700"><td>월 합계</td><td>' + fmt(localTotal) + '</td><td>' + fmt(contTotal) + '</td><td>' + fmt(workTotal) + ' (본인 ' + fmt(workMine) + ')</td></tr>';
    tbl += '</tbody></table>';

    var note = "2026년 건강보험료율 7.19%, 장기요양보험료율 0.9448%(건보료의 13.14%), 재산 점수당 211.5원, 국민연금 9.5%로 계산했습니다. ";
    note += "지역가입: 소득월액 " + won(incomeMonth) + " × 7.19% = " + won(incomePrem) + (g.score ? " + 재산 " + g.grade + "등급 " + fmt(g.score) + "점 × 211.5원 = " + won(propPrem) : " · 재산 공제 후 0원") + " → 건강보험료 " + won(healthLocal) + "(월 20,160~4,591,740원 범위), 장기요양 " + won(careLocal) + ", 국민연금 기준소득월액 " + won(pBaseLocal) + " × 9.5% = " + won(pensionLocal) + "입니다. ";
    note += "임의계속: 평균 보수월액 " + won(avgWage) + " × 7.19% × 50% = " + won(basicHealth) + (extraHealth > 0 ? " + 보수 외 소득 2,000만원 초과분(" + won(income - 20000000) + ") ÷ 12 × 7.19% = " + won(extraHealth) : " · 보수 외 소득 2,000만원 초과분 없음") + " → 장기요양 " + won(careCont) + ", 국민연금은 지역가입과 같이 " + won(pensionCont) + "입니다(최대 36개월, 퇴직 전 18개월 중 직장가입 1년 이상·첫 고지 납부기한 2개월 내 신청). ";
    note += "직장가입: 대표 보수월액 " + won(wageMonth) + "(사업소득 ÷ 12)으로 건강보험 본인 몫 " + won(healthMine) + ", 장기요양 " + won(careMine) + ", 국민연금 본인 몫 " + won(pensionMine) + "이고, 사업주 몫을 더하면 월 " + won(workTotal) + "입니다(직원 1명 이상 고용 필요). ";
    note += "한계세율 " + Math.round(marginal * 100) + "%(지방소득세 포함 " + pct1(marginalWithLocal * 100) + ") 기준으로 노란우산 공제 " + won(yellowDeduct) + " → " + won(yellowSave) + ", 지역 건보료 필요경비 (" + won(healthLocal + careLocal) + " × 12) → " + won(healthSave) + ", 국민연금 소득공제 → " + won(pensionSave) + "입니다. ";
    if (hasCar) note += "자동차는 2024년 2월분부터 지역 건보료 부과가 폐지되어 0원입니다. ";
    note += "경감(노인·장애인·한부모·농어촌 22% 등)과 소득·재산 조정, 사업장 정산은 반영하지 않았으므로 실제 고지액은 공단(1577-1000)·국민연금공단(1355)에서 확인하세요.";

    paint(r, {
      total: fmt(localTotal),
      sub: "건강 " + won(healthLocal) + " + 장기요양 " + won(careLocal) + " + 국민연금 " + won(pensionLocal) + " · 연 " + manwon(localTotal * 12),
      incomePrem: won(incomePrem) + " (" + won(incomeMonth) + " × 7.19%)",
      propertyPrem: g.score ? won(propPrem) + " (" + g.grade + "등급 " + fmt(g.score) + "점 × 211.5원)" : "0원 (공제 후 재산 없음)",
      healthLocal: won(healthLocal),
      careLocal: won(careLocal) + " (건보료의 13.14%)",
      pensionLocal: won(pensionLocal) + " (기준소득월액 " + won(pBaseLocal) + " × 9.5%)",
      contTotal: won(contTotal) + " (건강 " + won(healthCont) + " + 장기요양 " + won(careCont) + " + 연금 " + won(pensionCont) + ")",
      workTotal: won(workTotal) + " (건강 " + won(healthMine) + " + 장기요양 " + won(careMine) + " + 연금 " + won(pensionMine) + " × 2)",
      workMine: won(workMine) + " (본인 몫)",
      diffCont: diffCont === 0 ? "0원" : (diffCont < 0 ? won(-diffCont) + " 적음" : won(diffCont) + " 많음"),
      diffWork: diffWork === 0 ? "0원" : (diffWork < 0 ? won(-diffWork) + " 적음" : won(diffWork) + " 많음"),
      cheapest: cheapestTxt,
      car: hasCar ? "0원 (2024.2분기부터 자동차 부과 폐지)" : "자동차 없음",
      marginal: Math.round(marginal * 100) + "% (지방소득세 포함 " + pct1(marginalWithLocal * 100) + ")",
      yellowLimit: "연 " + manwon(yellowLimit) + " (사업소득금액 " + manwon(income) + " 기준)",
      yellowSave: won(yellowSave) + " (공제 " + won(yellowDeduct) + " × " + pct1(marginalWithLocal * 100) + ")",
      healthSave: won(healthSave) + " (연 건보료 " + won(annualHealth) + " × " + pct1(marginalWithLocal * 100) + ")",
      pensionSave: won(pensionSave) + " (연 국민연금 " + won(annualPension) + " × " + pct1(marginalWithLocal * 100) + ")",
      totalSave: won(totalSave),
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 76. 영유아·초등 건강검진·예방접종 일정 ---------------- */
  var KC_TODAY = new Date(2026, 11, 21);
  var KC_CHECKUPS = [
    { name: "1차 영유아 건강검진", rule: "생후 14~35일", d0: 13, d1: 34 },
    { name: "2차 영유아 건강검진", rule: "생후 4~6개월", m0: 4, m1: 6 },
    { name: "3차 영유아 건강검진", rule: "생후 9~12개월", m0: 9, m1: 12 },
    { name: "4차 영유아 건강검진", rule: "생후 18~24개월", m0: 18, m1: 24 },
    { name: "5차 영유아 건강검진", rule: "생후 30~36개월", m0: 30, m1: 36 },
    { name: "6차 영유아 건강검진", rule: "생후 42~48개월", m0: 42, m1: 48 },
    { name: "7차 영유아 건강검진", rule: "생후 54~60개월", m0: 54, m1: 60 },
    { name: "8차 영유아 건강검진", rule: "생후 66~71개월", m0: 66, m1: 71 }
  ];
  var KC_ORAL = [
    { name: "구강검진 1차", rule: "생후 18~29개월", m0: 18, m1: 29 },
    { name: "구강검진 2차", rule: "생후 30~41개월", m0: 30, m1: 41 },
    { name: "구강검진 3차", rule: "생후 42~53개월", m0: 42, m1: 53 },
    { name: "구강검진 4차", rule: "생후 54~65개월", m0: 54, m1: 65 }
  ];
  var KC_VACCINES = [
    { name: "BCG(결핵) 피내용", rule: "출생 후 4주 이내", d0: 0, d1: 27 },
    { name: "B형간염 1차", rule: "출생 직후", m0: 0, m1: 0 },
    { name: "B형간염 2차", rule: "생후 1개월", m0: 1, m1: 1 },
    { name: "B형간염 3차", rule: "생후 6개월", m0: 6, m1: 6 },
    { name: "DTaP 1차", rule: "생후 2개월", m0: 2, m1: 2 },
    { name: "DTaP 2차", rule: "생후 4개월", m0: 4, m1: 4 },
    { name: "DTaP 3차", rule: "생후 6개월(6~18개월 가능)", m0: 6, m1: 6 },
    { name: "DTaP 4차", rule: "생후 15~18개월", m0: 15, m1: 18 },
    { name: "DTaP 5차", rule: "4~6세", m0: 48, m1: 83 },
    { name: "IPV(폴리오) 1차", rule: "생후 2개월", m0: 2, m1: 2 },
    { name: "IPV(폴리오) 2차", rule: "생후 4개월", m0: 4, m1: 4 },
    { name: "IPV(폴리오) 3차", rule: "생후 6~18개월", m0: 6, m1: 18 },
    { name: "IPV(폴리오) 4차", rule: "4~6세", m0: 48, m1: 83 },
    { name: "Hib 1차", rule: "생후 2개월", m0: 2, m1: 2 },
    { name: "Hib 2차", rule: "생후 4개월", m0: 4, m1: 4 },
    { name: "Hib 3차", rule: "생후 6개월", m0: 6, m1: 6 },
    { name: "Hib 4차", rule: "생후 12~15개월", m0: 12, m1: 15 },
    { name: "PCV(폐렴구균) 1차", rule: "생후 2개월", m0: 2, m1: 2 },
    { name: "PCV(폐렴구균) 2차", rule: "생후 4개월", m0: 4, m1: 4 },
    { name: "PCV(폐렴구균) 3차", rule: "생후 6개월", m0: 6, m1: 6 },
    { name: "PCV(폐렴구균) 4차", rule: "생후 12~15개월", m0: 12, m1: 15 },
    { name: "로타바이러스 1차", rule: "생후 2개월(14주 6일 이내)", m0: 2, m1: 2 },
    { name: "로타바이러스 2차", rule: "생후 4개월(RV1 완료)", m0: 4, m1: 4 },
    { name: "로타바이러스 3차", rule: "생후 6개월(RV5)", m0: 6, m1: 6 },
    { name: "MMR 1차", rule: "생후 12~15개월", m0: 12, m1: 15 },
    { name: "MMR 2차", rule: "4~6세", m0: 48, m1: 83 },
    { name: "수두 1차", rule: "생후 12~15개월", m0: 12, m1: 15 },
    { name: "A형간염 1차", rule: "생후 12~23개월", m0: 12, m1: 23 },
    { name: "A형간염 2차", rule: "1차 후 6~12개월(24~35개월)", m0: 18, m1: 35 },
    { name: "일본뇌염(불활성화) 1차", rule: "생후 12~23개월", m0: 12, m1: 23 },
    { name: "일본뇌염(불활성화) 2차", rule: "1차 후 1개월(12~23개월)", m0: 13, m1: 23 },
    { name: "일본뇌염(불활성화) 3차", rule: "생후 24~35개월", m0: 24, m1: 35 },
    { name: "일본뇌염(불활성화) 4차", rule: "6세", m0: 72, m1: 83 },
    { name: "일본뇌염(불활성화) 5차", rule: "12세", m0: 144, m1: 155 },
    { name: "Tdap", rule: "11~12세", m0: 132, m1: 155 },
    { name: "HPV", rule: "12~17세 여성 · 12세 남성(2014년생)", m0: 144, m1: 215 },
    { name: "인플루엔자", rule: "생후 6개월~14세 매년 (2026~2027절기)", fixed: true }
  ];

  function kcAddDays(d, n) { return new Date(d.getTime() + n * 86400000); }
  function kcYmd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function kcWin(birth, item) {
    if (item.fixed) {
      var by = birth.getFullYear(), bm = birth.getMonth() + 1, bd = birth.getDate();
      var okFixed = (by > 2012 || (by === 2012 && bm >= 1 && bd >= 1)) && (by < 2026 || (by === 2026 && (bm < 8 || (bm === 8 && bd <= 31))));
      if (!okFixed) return null;
      return { s: new Date(2026, 8, 21), e: new Date(2027, 3, 30) };
    }
    if (item.d0 !== undefined) return { s: kcAddDays(birth, item.d0), e: kcAddDays(birth, item.d1) };
    return { s: addMonths(birth, item.m0), e: kcAddDays(addMonths(birth, item.m1 + 1), -1) };
  }
  function kcStatus(w, today) {
    if (!w) return { label: "대상 아님" };
    var dEnd = dayDiff(today, w.e);
    if (dEnd < 0) return { label: "지남" };
    var dStart = dayDiff(today, w.s);
    if (dStart <= 0) return { label: "진행 중 · D-" + dEnd };
    return { label: "예정 · D-" + dStart };
  }

  function calcKidsCheckup(f, r) {
    var birth = D(val(f, "birth"));
    if (!birth) return showError(r, "아이 생년월일을 입력해 주세요.");
    if (birth > KC_TODAY) return showError(r, "생년월일이 오늘(2026-12-21)보다 뒤입니다. 생년월일을 확인해 주세요.");
    if (birth.getFullYear() < 2008) return showError(r, "영유아·초등 검진은 2008년 이후 출생아부터 확인할 수 있습니다.");
    ok(r);
    var today = KC_TODAY;
    var totalMonths = (today.getFullYear() - birth.getFullYear()) * 12 + (today.getMonth() - birth.getMonth()) - (today.getDate() < birth.getDate() ? 1 : 0);
    var ageTxt = "만 " + Math.floor(totalMonths / 12) + "세 " + (totalMonths % 12) + "개월 (생후 " + totalMonths + "개월)";

    /* 검진 목록 */
    var cRows = [], oralRows = [];
    var passed = 0, ongoing = [], upcoming = [];
    KC_CHECKUPS.forEach(function (item) { item.w = kcWin(birth, item); item.st = kcStatus(item.w, today); cRows.push(item);
      if (item.st.label === "지남") passed++; else if (item.st.label.indexOf("진행 중") === 0) ongoing.push(item); else upcoming.push(item); });
    KC_ORAL.forEach(function (item) { item.w = kcWin(birth, item); item.st = kcStatus(item.w, today); oralRows.push(item); });

    var ongoingCheckup = ongoing.length ? ongoing[0] : null;
    var nextCheckup = upcoming.length ? upcoming[0] : null;
    var ongoingOral = null, nextOral = null;
    oralRows.forEach(function (item) {
      if (!ongoingOral && item.st.label.indexOf("진행 중") === 0) ongoingOral = item;
      if (!nextOral && item.st.label.indexOf("예정") === 0) nextOral = item;
    });

    var total, unit;
    if (ongoingCheckup) {
      total = "D-" + dayDiff(today, ongoingCheckup.w.e);
      unit = ongoingCheckup.name.replace(" 영유아 건강검진", " 검진") + " 마감까지";
    } else if (nextCheckup) {
      total = "D-" + dayDiff(today, nextCheckup.w.s);
      unit = nextCheckup.name.replace(" 영유아 건강검진", " 검진") + " 시작까지";
    } else {
      total = "검진 종료";
      unit = "영유아 8회 완료";
    }

    var currentTxt, nextTxt, sub;
    if (ongoingCheckup) {
      currentTxt = ongoingCheckup.name + " (" + kcYmd(ongoingCheckup.w.s) + " ~ " + kcYmd(ongoingCheckup.w.e) + " · 마감까지 " + dayDiff(today, ongoingCheckup.w.e) + "일)";
      sub = "지금 받을 검진: " + ongoingCheckup.name + " (" + kcYmd(ongoingCheckup.w.s) + " ~ " + kcYmd(ongoingCheckup.w.e) + ")";
    } else if (nextCheckup) {
      currentTxt = "지금 진행 중인 영유아 검진 없음";
      sub = "다음 검진: " + nextCheckup.name + " (" + kcYmd(nextCheckup.w.s) + " 시작)";
    } else {
      currentTxt = "영유아 검진 8회 종료";
      sub = "영유아 검진 8회가 모두 끝났습니다. 초등 학생건강검진을 확인하세요.";
    }
    if (ongoingOral) sub += " · 구강검진 " + ongoingOral.name.replace("구강검진 ", "") + " 진행 중(" + kcYmd(ongoingOral.w.e) + "까지)";
    nextTxt = nextCheckup ? nextCheckup.name + " (" + kcYmd(nextCheckup.w.s) + " 시작 · D-" + dayDiff(today, nextCheckup.w.s) + ")" : "다음 영유아 검진 없음 (8회 종료)";
    var oralTxt;
    if (ongoingOral) oralTxt = ongoingOral.name + " 진행 중 (" + kcYmd(ongoingOral.w.s) + " ~ " + kcYmd(ongoingOral.w.e) + " · D-" + dayDiff(today, ongoingOral.w.e) + ")";
    else if (nextOral) oralTxt = nextOral.name + " 예정 (" + kcYmd(nextOral.w.s) + " 시작 · D-" + dayDiff(today, nextOral.w.s) + ")";
    else oralTxt = "구강검진 4회 종료";
    var progress = passed + "회 지남" + (ongoing.length ? " · " + ongoing[0].name.replace(" 영유아 건강검진", " 검진") + " 진행 중" : "") + " · " + upcoming.length + "회 예정";

    var enterYear = birth.getFullYear() + 7;
    var schoolTxt = enterYear + "년 3월 (초1)";
    var g1 = enterYear + "년 (초1 일반검진 + 구강검진)";
    var g4 = (enterYear + 3) + "년 (초4 일반검진 + 구강검진)";
    var elemOral = "매 학년도 초1~6학년 (일반검진은 초1·4학년)";

    /* 예방접종 */
    var vRows = [], nextStart = null, nextNames = [], missed = 0;
    KC_VACCINES.forEach(function (item) {
      var w = kcWin(birth, item);
      var st = kcStatus(w, today);
      vRows.push({ item: item, w: w, st: st });
      if (st.label === "지남") missed++;
      if (w && dayDiff(today, w.s) > 0) {
        if (!nextStart || w.s < nextStart) { nextStart = w.s; nextNames = [item.name]; }
        else if (w.s.getTime() === nextStart.getTime()) nextNames.push(item.name);
      }
    });
    var nextVaccineTxt = nextStart ? nextNames.join(" · ") + " — " + kcYmd(nextStart) + " 시작 (D-" + dayDiff(today, nextStart) + ")" : "예정된 예방접종 없음";
    var missedTxt = missed + "개 항목 (예방접종도우미 기록 확인)";

    var tbl = '<table><thead><tr><th>구분</th><th>기간</th><th>날짜</th><th>상태</th></tr></thead><tbody>';
    cRows.concat(oralRows).forEach(function (item) {
      var hl = item.st.label.indexOf("진행 중") === 0 ? ' style="background:rgba(255,255,255,.07)"' : "";
      tbl += "<tr" + hl + "><td>" + item.name + "</td><td>" + item.rule + "</td><td>" + kcYmd(item.w.s) + " ~ " + kcYmd(item.w.e) + "</td><td>" + item.st.label + "</td></tr>";
    });
    tbl += '</tbody></table><table><thead><tr><th>예방접종</th><th>표준 시기</th><th>날짜</th><th>상태</th></tr></thead><tbody>';
    vRows.forEach(function (v) {
      var hl = v.st.label.indexOf("진행 중") === 0 ? ' style="background:rgba(255,255,255,.07)"' : "";
      tbl += "<tr" + hl + "><td>" + v.item.name + "</td><td>" + v.item.rule + "</td><td>" + (v.w ? kcYmd(v.w.s) + " ~ " + kcYmd(v.w.e) : "—") + "</td><td>" + v.st.label + "</td></tr>";
    });
    tbl += "</tbody></table>";

    var note = kcYmd(birth) + "생 기준으로 2026년 12월 21일 현재 받을 수 있는 영유아 건강검진 1~8차와 구강검진 1~4차, 국가예방접종 표준 일정을 날짜로 바꾼 것입니다. ";
    note += "검진 기간은 「건강검진 실시기준」(보건복지부고시 제2026-6호) 별표 3에 따라 'M개월이 되는 날부터 M개월이 끝나는 날((M+1)개월이 되는 날의 전날)'까지로 계산했고, 1차는 태어난 날을 1일째로 세어 14~35일째까지입니다. ";
    note += "달 끝 생일·윤년 등 일부 경우 공단 조회와 하루 차이가 날 수 있으니 예약 전에 국민건강보험공단(1577-1000) 영유아 검진일자 조회를 따르세요. ";
    note += "초등 입학은 출생연도 + 7년 3월 기준이고, 학생건강검진은 일반검진 초1·4학년, 구강검진 초등 전 학년이 대상입니다(2027.3.1부터 공단 위탁 전국 시행). ";
    note += "예방접종은 질병관리청 고시 제2026-8호 표준접종시기 기준이며, 접종 시기가 지연되면 횟수·간격이 달라질 수 있어 예진의사와 상담해야 합니다. HPV는 12~17세 여성과 12세 남성(2014년생, 2026년 기준)이 무료이고, 인플루엔자는 2026~2027절기 생후 6개월~14세(2012.1.1~2026.8.31 출생)가 2026.9.21~2027.4.30 무료 접종 대상입니다.";

    paint(r, {
      total: total,
      unit: unit,
      sub: sub,
      age: kcYmd(birth) + " · " + ageTxt,
      current: currentTxt,
      next: nextTxt,
      oral: oralTxt,
      progress: progress,
      school: schoolTxt,
      g1: g1,
      g4: g4,
      elementaryOral: elemOral,
      nextVaccine: nextVaccineTxt,
      missedVaccine: missedTxt,
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 77. 주택 임대소득세 (2026년 귀속) ---------------- */
  function calcRentalIncomeTax(f, r) {
    var house = val(f, "houseType") || "2";
    var rent = Math.max(0, num(f, "rent"));
    var deposit = Math.max(0, num(f, "deposit"));
    var registered = val(f, "registered") === "yes";
    var other = Math.max(0, num(f, "other"));
    if (rent <= 0) return showError(r, "연간 월세 수입을 입력해 주세요.");
    ok(r);

    var taxable = true, imputed = 0, reason = "";
    if (house === "1") {
      taxable = false;
      reason = "1주택(기준시가 12억원 이하)은 주택임대소득이 비과세입니다.";
    } else if (house === "1high") {
      reason = "기준시가 12억원 초과 1주택은 월세 전액이 과세되고 보증금 간주임대료는 비과세입니다.";
    } else if (house === "2") {
      reason = "2주택은 월세 전액이 과세되고 보증금 간주임대료는 비과세입니다.";
    } else if (house === "2high") {
      if (deposit > 1200000000) {
        imputed = Math.floor((deposit - 300000000) * 0.6 * 0.031 / 10) * 10;
        reason = "고가 2주택(기준시가 12억원 초과 2채)에 보증금 합계가 12억원을 넘어 간주임대료가 과세됩니다.";
      } else {
        reason = "고가 2주택이어도 보증금 합계가 12억원 이하면 간주임대료는 비과세입니다.";
      }
    } else {
      if (deposit > 300000000) {
        imputed = Math.floor((deposit - 300000000) * 0.6 * 0.031 / 10) * 10;
        reason = "3주택 이상은 보증금 합계 3억원 초과분에 간주임대료가 붙습니다.";
      } else {
        reason = "3주택 이상이어도 보증금 합계가 3억원 이하면 간주임대료는 0원입니다.";
      }
    }

    var deadline = "2027년 5월 31일 (종합소득 확정신고)";
    if (!taxable) {
      paint(r, {
        total: "0",
        sub: reason,
        taxable: "비과세 (0원)",
        gross: "0원",
        imputed: "—",
        expense: "—",
        deduction: "—",
        sepBase: "—",
        sepTax: "—",
        sepTotal: "—",
        comBase: "—",
        comTotal: "—",
        winner: "해당 없음",
        saving: "—",
        deadline: deadline,
        table: { html: "<p class=\"source\">1주택(기준시가 12억원 이하)의 월세·보증금은 비과세라 세액이 없습니다. 기준시가 12억원을 넘거나 주택 수가 늘면 다시 계산하세요.</p>" },
        note: reason + " 기준시가 12억원 초과 여부는 과세기간 종료일(또는 양도일) 현재 기준이고, 주택 수는 본인과 배우자 보유 주택을 합산합니다."
      });
      return;
    }

    var gross = rent + imputed;
    var expenseRate = registered ? 0.6 : 0.5;
    var expense = Math.floor(gross * expenseRate);
    var deduction = other <= 20000000 ? (registered ? 4000000 : 2000000) : 0;
    var sepBase = Math.max(0, gross - expense - deduction);
    var sepEligible = gross <= 20000000;
    var sepTax = sepEligible ? floor10(sepBase * 0.14) : 0;
    var sepLocal = sepEligible ? floor10(sepTax * 0.1) : 0;
    var sepTotal = sepTax + sepLocal;

    var rentalIncome = Math.max(0, gross - expense);
    var compIncome = other + rentalIncome;
    var compBase = Math.max(0, compIncome - 1500000);
    var b = IT_BRACKETS[0];
    for (var i = 0; i < IT_BRACKETS.length; i++) {
      if (compBase <= IT_BRACKETS[i].up) { b = IT_BRACKETS[i]; break; }
      b = IT_BRACKETS[i];
    }
    var compTaxRaw = compBase > 0 ? Math.max(0, floor10(compBase * b.rate - b.cut)) : 0;
    var compCredit = Math.min(70000, compTaxRaw);
    var compTax = Math.max(0, compTaxRaw - compCredit);
    var compLocal = floor10(compTax * 0.1);
    var comTotal = compTax + compLocal;

    var winner, total, saving, winnerShort;
    if (sepEligible) {
      if (sepTotal <= comTotal) {
        winner = "분리과세 (14%)"; winnerShort = "분리과세"; total = sepTotal; saving = comTotal - sepTotal;
      } else {
        winner = "종합과세 (6~45%)"; winnerShort = "종합과세"; total = comTotal; saving = sepTotal - comTotal;
      }
    } else {
      winner = "종합과세 의무 (총수입 2,000만원 초과)"; winnerShort = "종합과세"; total = comTotal; saving = 0;
    }

    var table = '<table><thead><tr><th>구분</th><th>분리과세</th><th>종합과세</th></tr></thead><tbody>';
    table += '<tr><td>총수입금액</td><td>' + won(gross) + '</td><td>' + won(gross) + '</td></tr>';
    table += '<tr><td>필요경비 (' + (registered ? "등록 60%" : "미등록 50%") + ')</td><td>' + won(expense) + '</td><td>' + won(expense) + '</td></tr>';
    table += '<tr><td>기본공제</td><td>' + (deduction ? won(deduction) : "없음") + '</td><td>본인 150만원 + 표준세액공제 7만원</td></tr>';
    table += '<tr><td>과세표준</td><td>' + won(sepBase) + '</td><td>' + won(compBase) + '</td></tr>';
    table += '<tr><td>세율</td><td>14% 단일세율</td><td>' + (compBase > 0 ? pct1(b.rate * 100) + " (누진공제 " + won(b.cut) + ")" : "0%") + '</td></tr>';
    table += '<tr><td>소득세</td><td>' + (sepEligible ? won(sepTax) : "선택 불가") + '</td><td>' + won(compTax) + '</td></tr>';
    table += '<tr><td>지방소득세 10%</td><td>' + (sepEligible ? won(sepLocal) : "—") + '</td><td>' + won(compLocal) + '</td></tr>';
    table += '<tr><td><strong>합계</strong></td><td><strong>' + (sepEligible ? won(sepTotal) : "—") + '</strong></td><td><strong>' + won(comTotal) + '</strong></td></tr>';
    table += '</tbody></table>';

    var note = "총수입금액은 월세 " + won(rent) + (imputed > 0 ? " + 간주임대료 " + won(imputed) : "") + " = " + won(gross) + "입니다. ";
    note += (registered ? "등록임대주택으로 필요경비 60%·추가공제 400만원을 적용했습니다. " : "미등록으로 필요경비 50%·추가공제 200만원을 적용했습니다. ");
    if (other > 20000000) note += "다른 종합소득금액이 2,000만원을 넘어 분리과세 추가공제는 받지 못했습니다. ";
    if (!sepEligible) note += "총수입금액이 2,000만원을 넘어 분리과세를 선택할 수 없고 종합과세만 가능합니다. ";
    else note += "총수입금액이 2,000만원 이하라 " + winnerShort + "가 " + won(saving) + " 더 유리합니다. ";
    note += "종합과세 비교는 주택임대 필요경비를 분리과세와 같은 비율로 보고 본인 기본공제 150만원·표준세액공제 7만원만 반영한 추정치입니다. 실제로는 장부·추계 경비율, 다른 소득공제·세액공제에 따라 달라지므로 2027년 5월 신고 전에 세무서나 세무사에게 확인하세요.";
    if (house === "2high" && deposit > 1200000000) note += " 고가 2주택 간주임대료는 2026년 귀속부터 과세되어 2027년 5월 신고에 반영됩니다.";

    paint(r, {
      total: fmt(total),
      sub: "유리한 방식: " + winner + (saving > 0 ? " · " + won(saving) + " 절세" : "") + " · 분리과세 " + (sepEligible ? won(sepTotal) : "선택 불가") + " vs 종합과세 " + won(comTotal),
      taxable: "과세 대상 — " + reason,
      gross: won(gross) + " (월세 " + won(rent) + (imputed > 0 ? " + 간주임대료 " + won(imputed) : "") + ")",
      imputed: imputed > 0 ? won(imputed) + " ((보증금 − 3억원) × 60% × 3.1%)" : "0원 (비과세 또는 보증금 기준 이하)",
      expense: won(expense) + " (" + (registered ? "60%" : "50%") + ")",
      deduction: deduction > 0 ? won(deduction) + (registered ? " (등록 400만원)" : " (200만원)") : "0원 (다른 종합소득 2,000만원 초과)",
      sepBase: sepEligible ? won(sepBase) : "— (총수입 2,000만원 초과)",
      sepTax: sepEligible ? won(sepTax) : "—",
      sepTotal: sepEligible ? won(sepTotal) : "—",
      comBase: won(compBase) + " (다른 소득 " + won(other) + " + 임대소득 " + won(rentalIncome) + " − 기본공제 150만원)",
      comTotal: won(comTotal) + " (소득세 " + won(compTax) + " + 지방세 " + won(compLocal) + ")",
      winner: winner,
      saving: saving > 0 ? won(saving) : "—",
      deadline: deadline,
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 78. 주택 재산세 (2026) ---------------- */
  function calcPropertyTax(f, r) {
    var price = Math.max(0, num(f, "price"));
    if (price <= 0) return showError(r, "공시가격을 입력해 주세요.");
    var one = val(f, "one") === "one";
    var urbanArea = val(f, "urban") === "yes";
    var prev = Math.max(0, num(f, "prev"));
    ok(r);

    var ratio, ratioText;
    if (one) {
      if (price <= 300000000) { ratio = 0.43; ratioText = "43% (1세대 1주택 · 공시 3억원 이하)"; }
      else if (price <= 600000000) { ratio = 0.44; ratioText = "44% (1세대 1주택 · 공시 3억 초과~6억 이하)"; }
      else { ratio = 0.45; ratioText = "45% (1세대 1주택 · 공시 6억원 초과)"; }
    } else { ratio = 0.60; ratioText = "60% (일반 주택 · 다주택·법인)"; }

    var base = Math.floor(price * ratio);
    var capValue = 0, capApplied = false;
    if (prev > 0) {
      capValue = Math.floor(prev * ratio + base * 0.05);
      if (base > capValue) { base = capValue; capApplied = true; }
    }

    var special = one && price <= 900000000;
    var brackets = special
      ? [[60000000, 0.0005, 0], [150000000, 0.001, 30000], [300000000, 0.002, 180000], [Infinity, 0.0035, 630000]]
      : [[60000000, 0.001, 0], [150000000, 0.0015, 30000], [300000000, 0.0025, 180000], [Infinity, 0.004, 630000]];
    var bb = brackets[3], bi = 3;
    for (var i = 0; i < brackets.length; i++) {
      if (base <= brackets[i][0]) { bb = brackets[i]; bi = i; break; }
    }
    var taxRaw = Math.max(0, base * bb[1] - bb[2]);
    var main = floor10(taxRaw);
    var urban = urbanArea ? floor10(base * 0.0014) : 0;
    var edu = floor10(main * 0.2);
    var totalYear = main + urban + edu;
    var lump = (main + urban) <= 100000;
    var july, sep;
    if (lump) { july = totalYear; sep = 0; }
    else { july = floor10(main / 2) + floor10(urban / 2) + floor10(edu / 2); sep = totalYear - july; }

    var rateNames = special
      ? ["0.05% (6,000만원 이하)", "0.1% 구간 − 3만원", "0.2% 구간 − 12만원", "0.35% 구간 − 42만원"]
      : ["0.1% (6,000만원 이하)", "0.15% 구간 − 3만원", "0.25% 구간 − 18만원", "0.4% 구간 − 63만원"];

    var table = '<table><thead><tr><th>구분</th><th>금액 · 내용</th></tr></thead><tbody>';
    table += '<tr><td>공시가격</td><td>' + won(price) + '</td></tr>';
    table += '<tr><td>공정시장가액비율</td><td>' + ratioText + '</td></tr>';
    table += '<tr><td>과세표준</td><td>' + won(base) + (capApplied ? ' (과세표준상한 적용)' : '') + '</td></tr>';
    table += '<tr><td>적용 세율</td><td>' + rateNames[bi] + '</td></tr>';
    table += '<tr><td>재산세 본세</td><td>' + won(main) + '</td></tr>';
    table += '<tr><td>도시지역분 0.14%</td><td>' + (urbanArea ? won(urban) : '0원 (도시지역분 대상 아님)') + '</td></tr>';
    table += '<tr><td>지방교육세 20%</td><td>' + won(edu) + '</td></tr>';
    table += '<tr><td><strong>연간 합계</strong></td><td><strong>' + won(totalYear) + '</strong></td></tr>';
    table += '<tr><td>7월 / 9월 납부</td><td>' + (lump ? won(july) + ' (7월 일시납)' : won(july) + ' / ' + won(sep)) + '</td></tr>';
    table += '</tbody></table>';

    var note = "공시가격 " + won(price) + " × " + Math.round(ratio * 100) + "% = 과세표준 " + won(base) + "원에 " + rateNames[bi] + "를 적용해 재산세 본세가 " + won(main) + "입니다. ";
    note += (urbanArea ? "도시지역분 " + won(urban) + "(과세표준 × 0.14%), " : "") + "지방교육세 " + won(edu) + "(본세의 20%)를 더하면 연 " + won(totalYear) + "입니다. ";
    if (lump) note += "본세와 도시지역분의 합이 10만원 이하라 7월에 한 번에 고지됩니다. ";
    else note += "주택분은 7월과 9월에 1/2씩 나눠 냅니다(7월 " + won(july) + ", 9월 " + won(sep) + "). ";
    if (special) note += "1세대 1주택 특례세율(공시 9억원 이하)은 2026년 12월 28일까지 성립한 납세의무, 즉 2026년분까지 적용되고 연장 입법이 없으면 2027년분부터 표준세율로 돌아갑니다. ";
    else if (one) note += "공시가격 9억원을 넘는 1주택은 세율 특례(0.05%p 인하)는 받지 못하지만 공정시장가액비율 45%는 적용됩니다. ";
    if (capApplied) note += "전년도 공시가격 기준 과세표준상한(" + won(capValue) + ")을 적용해 과세표준을 낮췄습니다. ";
    note += "지자체 조례 가감·감면, 2024년 전부터 과세된 주택의 세부담상한 경과조치(105·110·130%), 지분 소유는 반영하지 않았으니 실제 세액은 위택스·고지서로 확인하세요.";

    paint(r, {
      total: fmt(totalYear),
      sub: "본세 " + manwon(main) + " + 도시지역분 " + manwon(urban) + " + 지방교육세 " + manwon(edu) + " · " + (lump ? "7월 일시납" : "7월 " + won(july) + " / 9월 " + won(sep)),
      base: won(base),
      ratio: ratioText,
      rate: rateNames[bi],
      main: won(main),
      urban: urbanArea ? won(urban) : "0원 (대상 아님)",
      edu: won(edu),
      totalYear: won(totalYear),
      july: lump ? won(july) + " (일시납)" : won(july),
      sep: lump ? "없음 (7월 일시납)" : won(sep),
      special: special ? "적용 (1세대 1주택 · 공시 9억원 이하 특례세율)" : (one ? "비율 특례만 적용 (공시 9억원 초과 · 표준세율)" : "해당 없음 (일반 세율 60%)"),
      cap: prev > 0 ? (capApplied ? "적용 (과세표준 " + won(capValue) + "으로 제한)" : "해당 없음") : "미입력 (적용 안 함)",
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 79. 기초연금 (2026) ---------------- */
  function bpNpAmount(np, aIn) {
    var B = 349700, HALF = 174850, T150 = 524550, T200 = 699400, T250 = 874250;
    if (np <= T150) return B;
    var a = aIn > 0 ? aIn : np * 0.6;
    var s5 = Math.min(B, Math.max(0, B - (2 / 3) * a) + HALF);
    if (np <= T200) {
      var floorRule = Math.max(0, Math.min(B, T250 - np));
      return Math.min(B, Math.max(s5, floorRule));
    }
    return s5;
  }

  function calcBasicPension(f, r) {
    var household = val(f, "household") || "single";
    showWhen(f, [household]);
    var region = val(f, "region") || "city";
    var work = Math.max(0, num(f, "work"));
    var earners = household === "single" ? 1 : Math.max(1, Math.round(num(f, "earners")) || 1);
    var npSelf = Math.max(0, num(f, "npSelf"));
    var npSpouse = household === "single" ? 0 : Math.max(0, num(f, "npSpouse"));
    var aSelf = Math.max(0, num(f, "aSelf"));
    var other = Math.max(0, num(f, "other"));
    var general = Math.max(0, num(f, "general"));
    var finance = Math.max(0, num(f, "finance"));
    var debt = Math.max(0, num(f, "debt"));
    var luxury = Math.max(0, num(f, "luxury"));
    ok(r);

    var basicAsset = region === "metro" ? 135000000 : region === "rural" ? 72500000 : 85000000;
    var regionName = region === "metro" ? "대도시" : region === "rural" ? "농어촌" : "중소도시";
    var workDed = 1160000 * earners;
    var workEval = 0.7 * Math.max(0, work - workDed);
    var npTotal = npSelf + npSpouse;
    var otherEval = other + npTotal;
    var incomeEval = workEval + otherEval;
    var genNet = Math.max(0, general - basicAsset);
    var finNet = Math.max(0, finance - 20000000);
    var net = Math.max(0, genNet + finNet - debt);
    var assetEval = net * 0.04 / 12 + luxury;
    var recognized = incomeEval + assetEval;
    var threshold = household === "single" ? 2470000 : 3952000;
    var eligible = recognized <= threshold + 0.5;

    var baseSelf = bpNpAmount(npSelf, aSelf);
    var baseSpouse = household === "couple2" ? bpNpAmount(npSpouse, 0) : 0;
    var rawTotal = household === "couple2" ? (baseSelf + baseSpouse) * 0.8 : baseSelf;
    var coupleCut = household === "couple2" ? (baseSelf + baseSpouse) * 0.2 : 0;
    var monthly = rawTotal, cliffCut = 0;
    if (eligible) {
      if (household === "couple2") {
        if (rawTotal + recognized > threshold) {
          var capC = Math.max(69940, threshold - recognized);
          monthly = Math.min(rawTotal, capC);
        }
      } else {
        if (rawTotal + recognized > threshold) {
          var capS = Math.max(34970, threshold - recognized);
          monthly = Math.min(rawTotal, capS);
        }
      }
      cliffCut = Math.max(0, rawTotal - monthly);
    } else {
      monthly = 0;
      cliffCut = 0;
    }
    monthly = Math.max(0, Math.floor(monthly / 10) * 10);
    var yearly = monthly * 12;

    var hhName = household === "single" ? "단독가구" : household === "couple1" ? "부부가구 · 1명만 수급" : "부부가구 · 둘 다 수급";
    var aAssumption;
    if (npSelf <= 0 && npSpouse <= 0) aAssumption = "국민연금 수령액 없음";
    else if (aSelf > 0) aAssumption = "본인 A급여 입력값 적용" + (household === "couple2" && npSpouse > 0 ? " · 배우자는 국민연금의 60%로 추정" : "");
    else aAssumption = "국민연금 월액의 60%로 추정 (A급여 미입력)";

    var table = '<table><thead><tr><th>구분</th><th>계산</th><th>금액</th></tr></thead><tbody>';
    table += '<tr><td>근로소득 평가</td><td>0.7 × (' + won(work) + ' − ' + won(workDed) + ')</td><td>' + won(workEval) + '</td></tr>';
    table += '<tr><td>기타소득 · 국민연금</td><td>기타 ' + won(other) + ' + 국민연금 ' + won(npTotal) + '</td><td>' + won(otherEval) + '</td></tr>';
    table += '<tr><td>일반재산 환산</td><td>(' + won(general) + ' − 기본재산 ' + won(basicAsset) + ') × 4% ÷ 12</td><td>' + won(genNet * 0.04 / 12) + '</td></tr>';
    table += '<tr><td>금융재산 환산</td><td>(' + won(finance) + ' − 2,000만원) × 4% ÷ 12</td><td>' + won(finNet * 0.04 / 12) + '</td></tr>';
    table += '<tr><td>부채 차감</td><td>' + won(debt) + '</td><td>−' + won(Math.min(debt, genNet + finNet) * 0.04 / 12) + '</td></tr>';
    if (luxury > 0) table += '<tr><td>고급자동차·회원권</td><td>가액 전액 월 환산</td><td>' + won(luxury) + '</td></tr>';
    table += '<tr><td><strong>소득인정액</strong></td><td>소득평가액 + 재산 환산액</td><td><strong>' + won(recognized) + '</strong></td></tr>';
    table += '<tr><td>선정기준액</td><td>' + hhName + '</td><td>' + won(threshold) + '</td></tr>';
    table += '<tr><td>국민연금 연계 후 기준액</td><td>본인 ' + won(baseSelf) + (household === "couple2" ? ' + 배우자 ' + won(baseSpouse) : '') + '</td><td>' + won(baseSelf + baseSpouse) + '</td></tr>';
    if (household === "couple2") table += '<tr><td>부부감액 20%</td><td>각각 20% 감액</td><td>−' + won(coupleCut) + '</td></tr>';
    table += '<tr><td>소득역전방지 감액</td><td>' + (eligible ? (cliffCut > 0 ? '선정기준액 초과분 감액' : '해당 없음') : '수급 불가') + '</td><td>−' + won(cliffCut) + '</td></tr>';
    table += '<tr><td><strong>월 예상 수령액</strong></td><td>' + (eligible ? '매월 25일 지급' : '소득인정액 초과') + '</td><td><strong>' + won(monthly) + '</strong></td></tr>';
    table += '</tbody></table>';

    var note;
    if (!eligible) {
      note = "소득인정액 " + won(recognized) + "이 " + hhName + " 선정기준액 " + won(threshold) + "을 " + won(recognized - threshold) + " 초과해 2026년 기초연금 수급 대상이 아닙니다. ";
    } else {
      note = "소득인정액은 월 소득평가액 " + won(incomeEval) + " + 재산의 월 소득환산액 " + won(assetEval) + " = " + won(recognized) + "으로 선정기준액 " + won(threshold) + " 이하입니다. ";
      note += "국민연금 연계를 반영한 기준액은 " + won(baseSelf + baseSpouse) + (household === "couple2" ? "(부부감액 20% −" + won(coupleCut) + ")" : "") + "이고, 소득역전방지 감액 " + won(cliffCut) + "을 빼면 월 " + won(monthly) + "입니다. ";
    }
    if (npSelf > 524550 || npSpouse > 524550) note += "국민연금 급여액이 기준연금액의 150%(524,550원)를 넘어 연계감액을 적용했습니다. A급여액을 모르면 국민연금 월액의 60%로 추정했으므로 실제 금액과 다를 수 있습니다. ";
    note += "무료임차소득(1촌 직계비속 소유 6억원 이상 주택), 이자소득 월 4만원·보상금 월 43만원 제외, 직역연금 수급권자 제외는 반영하지 않았습니다. 확정 금액은 국민연금공단(1355)과 주민센터에서 확인하세요.";

    var subTxt;
    if (!eligible) subTxt = "수급 대상 아님 · 소득인정액 " + won(recognized) + " > 선정기준액 " + won(threshold);
    else if (household === "couple2") subTxt = "부부 합산 월 " + won(monthly) + " (1인 약 " + won(monthly / 2) + ") · 소득인정액 " + won(recognized) + " ≤ " + won(threshold);
    else subTxt = "월 " + won(monthly) + " · 소득인정액 " + won(recognized) + " ≤ 선정기준액 " + won(threshold);

    paint(r, {
      total: fmt(monthly),
      sub: subTxt,
      eligible: eligible ? "수급 가능 (소득인정액 ≤ 선정기준액)" : "수급 불가 (소득인정액 " + won(recognized - threshold) + " 초과)",
      household: hhName + " · " + regionName + " (기본재산 " + won(basicAsset) + ")",
      incomeEval: won(incomeEval) + " (근로 " + won(workEval) + " + 기타·국민연금 " + won(otherEval) + ")",
      assetEval: won(assetEval) + " ((일반 " + won(genNet) + " + 금융 " + won(finNet) + " − 부채 " + won(debt) + ") × 4% ÷ 12" + (luxury > 0 ? " + 고급차·회원권 " + won(luxury) : "") + ")",
      recognized: won(recognized),
      threshold: won(threshold),
      basePension: won(baseSelf + baseSpouse) + (household === "couple2" ? " (본인 " + won(baseSelf) + " + 배우자 " + won(baseSpouse) + ")" : ""),
      coupleCut: household === "couple2" ? "−" + won(coupleCut) + " (각 20%)" : "—",
      cliffCut: cliffCut > 0 ? "−" + won(cliffCut) : "0원",
      monthly: won(monthly) + (household === "couple2" ? " (부부 합산)" : ""),
      yearly: won(yearly),
      assumption: aAssumption,
      table: { html: table },
      note: note
    });
  }

  /* ---------------- 80. 소상공인·청년 정책자금 한도·이자 (2026 4분기) ---------------- */
  var PF_PROGRAMS = {
    general: { name: "일반경영안정자금", limit: 70000000, add: 0.6, years: 5, grace: 2, channel: "대리대출", desc: "업력 무관 소상공인 · 연 7,000만원" },
    youth: { name: "청년고용연계자금", limit: 70000000, add: 0.0, years: 5, grace: 2, channel: "대리대출", desc: "청년 대표(만 39세 이하·업력 3년 미만) 또는 청년 고용 소상공인 · 7,000만원" },
    emergency: { name: "긴급경영안정자금 · 일시적 경영애로", limit: 70000000, add: 0.0, years: 5, grace: 2, channel: "대리대출(일부 직접)", desc: "매출 15% 이상 감소 등 · 7,000만원" },
    disaster: { name: "긴급경영안정자금 · 재해", limit: 100000000, fixed: true, fixedRate: 2.0, years: 5, grace: 2, channel: "대리대출", desc: "재해확인증 발급 소상공인 · 1억원 · 고정 2.0%" },
    weakcredit: { name: "신용취약소상공인자금", limit: 30000000, add: 1.6, years: 5, grace: 2, channel: "직접대출", desc: "NCB 839점 이하 · 신용관리교육 이수 · 3,000만원" },
    refinance: { name: "대환대출", limit: 50000000, fixed: true, fixedRate: 4.5, years: 10, grace: 2, channel: "대리대출", desc: "NCB 919점 이하 · 7% 이상 고금리 대출 전환 · 5,000만원", refi: true },
    restart1: { name: "재도전특별자금 · 일반형", limit: 70000000, add: 1.6, years: 5, grace: 2, channel: "직접대출", desc: "재창업 초기단계 소상공인 · 7,000만원" },
    restart2: { name: "재도전특별자금 · 희망형", limit: 100000000, add: 0.6, years: 5, grace: 2, channel: "직접대출", desc: "재창업 준비·채무조정 등 · 1억원" },
    restart3: { name: "재도전특별자금 · 도약형", limit: 200000000, add: 0.4, years: 5, grace: 2, channel: "직접대출", desc: "성장 가능성 있는 재창업 소상공인 · 2억원" },
    disabled: { name: "장애인기업지원자금", limit: 100000000, fixed: true, fixedRate: 2.0, years: 7, grace: 2, channel: "대리대출", desc: "장애인기업 · 1억원 · 고정 2.0% · 7년(거치 2년)" },
    sox: { name: "소공인특화자금 (운전)", limit: 100000000, add: 0.6, years: 5, grace: 2, channel: "대리대출", desc: "제조업 소공인 · 운전 1억원(시설 5억원 별도)" },
    innov1: { name: "혁신성장촉진자금 · 혁신형 (운전)", limit: 200000000, add: 0.4, years: 5, grace: 2, channel: "직접대출", desc: "수출·매출 신장·스마트공장 등 · 운전 2억원" },
    innov2: { name: "혁신성장촉진자금 · 일반형 (운전)", limit: 100000000, add: 0.4, years: 5, grace: 2, channel: "직접대출", desc: "스마트기술·백년가게·신사업창업사관학교 수료 등 · 운전 1억원" },
    growth1: { name: "상생성장지원자금 · 일반형", limit: 70000000, add: 0.4, years: 5, grace: 2, channel: "직접대출", desc: "TOPS 1단계 선정 소상공인 · 운전 7,000만원" },
    growth2: { name: "상생성장지원자금 · 성장형 (운전)", limit: 100000000, add: 0.4, years: 5, grace: 2, channel: "직접대출", desc: "TOPS 2단계·상생협약 플랫폼 입점 · 운전 1억원" },
    growth3: { name: "상생성장지원자금 · 도약형 (운전)", limit: 200000000, add: 0.4, years: 5, grace: 2, channel: "직접대출", desc: "Post-TOPS 선정 · 운전 2억원" },
    matching: { name: "민간투자연계형 매칭융자", limit: 500000000, add: 0.4, years: 8, grace: 3, channel: "직접대출", desc: "민간투자금의 5배와 5억원 중 낮은 금액 · 8년(거치 3년)" },
    kstartup: { name: "중진공 청년전용창업자금", limit: 100000000, fixed: true, fixedRate: 2.5, years: 6, grace: 3, channel: "직접대출 (중진공)", desc: "만 39세 이하·업력 3년 미만 중소기업·예비창업자 · 2.5% 고정 · 운전 6년(거치 3년)", noPref: true },
    kbase: { name: "중진공 창업기반지원자금 (운전)", limit: 500000000, baseRate: 3.42, add: -0.3, years: 5, grace: 2, channel: "직접대출 (중진공)", desc: "업력 7년 미만 · 운전 5억원 · 기준금리 − 0.3%p", noPref: true }
  };

  function calcPolicyFund(f, r) {
    var fundKey = val(f, "fund") || "general";
    showWhen(f, [fundKey]);
    var p = PF_PROGRAMS[fundKey] || PF_PROGRAMS.general;
    var amount = Math.max(0, num(f, "amount"));
    if (amount <= 0) return showError(r, "대출 희망액을 입력해 주세요.");
    ok(r);

    var limit = p.limit;
    if (fundKey === "kstartup" && val(f, "kType") === "mfg") limit = 200000000;
    var approved = Math.min(amount, limit);
    var grace = p.grace;
    if (fundKey === "refinance" && val(f, "refiType") === "nogr") grace = 0;
    var years = p.years;
    var totalMonths = years * 12;
    var graceMonths = grace * 12;
    var repayMonths = totalMonths - graceMonths;

    var baseRate = p.baseRate || 4.12;
    var rate, rateDetail, pref = 0, prefParts = [], prefMsg = "";
    if (p.fixed) {
      rate = p.fixedRate;
      rateDetail = "고정금리 " + rate.toFixed(2) + "% (우대금리 적용 제외)";
    } else if (p.noPref) {
      rate = baseRate + p.add;
      rateDetail = "기준금리 " + baseRate.toFixed(2) + "% " + (p.add < 0 ? "− " : "+ ") + Math.abs(p.add).toFixed(2) + "%p = " + rate.toFixed(2) + "% (우대금리 적용 제외)";
    } else {
      var isDirect = p.channel.indexOf("직접대출") === 0;
      if (isDirect && checked(f, "prefSincere")) { pref += 0.3; prefParts.push("성실상환 0.3%p"); }
      if (checked(f, "prefRegion")) { pref += 0.2; prefParts.push("비수도권 0.2%p"); }
      if (checked(f, "prefConsult")) { pref += 0.1; prefParts.push("정책우대 0.1%p"); }
      if (checked(f, "prefWomen")) { pref += 0.1; prefParts.push("정책배려 0.1%p"); }
      if (checked(f, "prefSocial")) { pref += 0.1; prefParts.push("사회안전망 0.1%p"); }
      if (pref > 0.8) pref = 0.8;
      rate = Math.max(0, baseRate + p.add - pref);
      rateDetail = "기준금리 " + baseRate.toFixed(2) + "% + 가산 " + p.add.toFixed(2) + "%p" + (pref > 0 ? " − 우대 " + pref.toFixed(2) + "%p" : "") + " = " + rate.toFixed(2) + "%";
      if (!isDirect && checked(f, "prefSincere")) prefMsg = " 성실상환 우대는 소진공 직접대출에만 적용되어 반영하지 않았습니다.";
    }
    if (p.fixed && (checked(f, "prefSincere") || checked(f, "prefRegion") || checked(f, "prefConsult") || checked(f, "prefWomen") || checked(f, "prefSocial"))) {
      prefMsg = " 고정금리 자금이라 우대금리는 적용되지 않았습니다.";
    }

    var mr = rate / 100 / 12;
    var graceMonthly = approved * mr;
    var monthly = repayMonths > 0 ? cfPmt(approved, rate, repayMonths) : 0;
    var graceInterest = graceMonthly * graceMonths;
    var interestTotal = graceInterest + (repayMonths > 0 ? monthly * repayMonths - approved : 0);
    var totalPay = approved + interestTotal;

    var tbl = '<table><thead><tr><th>기간</th><th>납입액</th><th>이자</th><th>남은 원금</th></tr></thead><tbody>';
    var bal = approved;
    var yCount = Math.ceil(totalMonths / 12);
    for (var y = 0; y < yCount; y++) {
      var paySum = 0, intSum = 0;
      var mStart = y * 12 + 1, mEnd = Math.min(totalMonths, (y + 1) * 12);
      for (var m = mStart; m <= mEnd; m++) {
        var ipay, iint;
        if (m <= graceMonths) {
          ipay = graceMonthly; iint = graceMonthly;
        } else {
          iint = bal * mr;
          ipay = monthly;
          var prin = ipay - iint;
          if (m === totalMonths) { ipay = bal + iint; prin = bal; }
          bal = Math.max(0, bal - prin);
        }
        paySum += ipay; intSum += iint;
      }
      var allGrace = mEnd <= graceMonths;
      var partGrace = mStart <= graceMonths && mEnd > graceMonths;
      tbl += '<tr><td>' + (y + 1) + '년차' + (allGrace ? ' (거치)' : partGrace ? ' (거치·상환)' : '') + '</td><td>' + won(paySum) + '</td><td>' + won(intSum) + '</td><td>' + won(bal) + '</td></tr>';
    }
    tbl += '</tbody></table>';

    var note = p.name + " — " + p.desc + ". ";
    note += "2026년 4분기 기준금리 " + baseRate.toFixed(2) + "%에 " + (p.fixed ? "고정금리 " + rate.toFixed(2) + "%" : "금리 " + rate.toFixed(2) + "%를 적용했습니다. ");
    if (prefParts.length) note += "우대금리: " + prefParts.join(" · ") + ". ";
    if (prefMsg) note += prefMsg;
    note += "신청액 " + won(amount) + (approved < amount ? " 중 한도 " + won(limit) + "까지만 반영" : " 전액 반영") + " — " + (graceMonths > 0 ? grace + "년 거치 동안 월 " + won(graceMonthly) + "씩 이자만 내고, " : "") + (repayMonths > 0 ? (repayMonths / 12) + "년간 월 " + won(monthly) + " 원리금균등 분할" : "만기 일시상환") + "으로 계산했습니다. ";
    note += "총 이자 " + won(interestTotal) + ", 총 상환액 " + won(totalPay) + "입니다. 실제 상환방식(청년고용연계자금은 거치 후 70% 분할·30% 만기일시 등), 심사 결과, 분기별 기준금리 변동에 따라 달라질 수 있으니 신청 전에 최신 공고를 확인하세요.";

    var limitTxt = won(limit) + (fundKey === "kstartup" ? (limit === 200000000 ? " (제조업·중점지원분야)" : " (일반)") : "");
    var overall = (fundKey === "kstartup" || fundKey === "kbase") ? "중진공 정책자금 한도 별도 (공고 확인)" : "운전자금 5억원 · 시설자금 포함 10억원 (소진공 대출잔액 합산, 긴급경영안정 별도)";

    paint(r, {
      total: fmt(Math.round(interestTotal)),
      sub: "적용금리 연 " + rate.toFixed(2) + "% · " + years + "년" + (grace > 0 ? "(" + grace + "년 거치)" : "") + " · 승인 " + manwon(approved) + (approved < amount ? " (한도 적용)" : "") + " · 월 " + won(monthly),
      fund: p.name + " — " + p.desc,
      channel: p.channel,
      limit: limitTxt + (amount > limit ? " — 신청액 한도 초과" : ""),
      principal: won(approved) + (approved < amount ? " (신청 " + won(amount) + ")" : ""),
      rate: "연 " + rate.toFixed(2) + "%" + (p.fixed ? " (고정)" : " (변동)"),
      rateDetail: rateDetail,
      term: years + "년 (" + totalMonths + "개월)" + (grace > 0 ? " · 거치 " + grace + "년 후 " + (repayMonths / 12) + "년 상환" : " · 거치 없음"),
      graceInterest: graceMonths > 0 ? won(graceMonthly) + " × " + graceMonths + "개월 = " + won(graceInterest) : "— (거치 없음)",
      monthly: repayMonths > 0 ? won(monthly) + " × " + repayMonths + "개월" : "—",
      totalPay: won(totalPay),
      interestTotal: won(interestTotal),
      overall: overall,
      table: { html: tbl },
      note: note
    });
  }

  /* ---------------- 81. 학자금대출 상환 (취업 후 상환 ICL · 일반 상환) ---------------- */
  function earnedIncomeDeduction(gross) {
    if (gross <= 5000000) return gross * 0.7;
    if (gross <= 15000000) return 3500000 + (gross - 5000000) * 0.4;
    if (gross <= 45000000) return 7500000 + (gross - 15000000) * 0.15;
    if (gross <= 100000000) return 12000000 + (gross - 45000000) * 0.05;
    return Math.min(20000000, 14750000 + (gross - 100000000) * 0.02);
  }

  function calcStudentLoan(f, r) {
    var loanType = val(f, "loanType") || "icl";
    showWhen(f, [loanType]);
    showWhen(r, [loanType]);
    var balance = Math.max(0, num(f, "balance"));
    if (balance <= 0) return showError(r, "대출 잔액을 입력해 주세요.");
    ok(r);
    var RATE = 0.017;
    var yearInterest = Math.round(balance * RATE);

    if (loanType === "icl") {
      var degree = val(f, "degree") || "undergrad";
      var incomeType = val(f, "incomeType") || "wage";
      var income = Math.max(0, num(f, "income"));
      var voluntary = Math.max(0, num(f, "voluntary"));
      var deduction = incomeType === "wage" ? earnedIncomeDeduction(income) : 0;
      var incomeAmt = Math.max(0, Math.round(income - deduction));
      var THRESH = 20560000;
      var MIN_PAY = 360000;
      var rate = degree === "grad" ? 0.25 : 0.20;
      var excess = incomeAmt - THRESH;
      if (incomeType === "wage" && income <= 30370000) excess = 0;
      if (excess < 0) excess = 0;
      var rawPay = Math.round(excess * rate);
      var afterVol = Math.max(0, rawPay - voluntary);
      var minApplied = false;
      var payable = afterVol;
      if (excess > 0 && payable < MIN_PAY) { payable = MIN_PAY; minApplied = true; }
      var monthly = Math.round(payable / 12);

      var sub = excess <= 0
        ? "상환 유예 — 소득금액 " + won(incomeAmt) + " ≤ 상환기준소득 " + won(THRESH)
        : "월 약 " + won(monthly) + " · " + (degree === "grad" ? "대학원 25%" : "학부 20%") + (minApplied ? " · 최소부담 " + won(MIN_PAY) + " 적용" : "");
      var note = "취업 후 상환 의무상환액 = (연간 소득금액 " + won(incomeAmt) + " − 상환기준소득 " + won(THRESH) + ") × " + Math.round(rate * 100) + "% = " + won(rawPay) + "에서 자발적 상환액 " + won(voluntary) + "을 뺀 금액입니다. ";
      if (excess <= 0) note += "소득금액이 2026년 귀속 상환기준소득(총급여 3,037만원·소득금액 2,056만원) 이하라 의무상환이 유예됩니다. ";
      if (excess > 0 && minApplied) note += "계산액이 최소부담 의무상환액(연 " + won(MIN_PAY) + "·월 3만원)보다 작아 최소부담을 적용했습니다. ";
      note += "2026년에 번 소득의 의무상환액은 2027년에 국세청이 고지·원천공제합니다. 잔액 연 이자는 " + won(yearInterest) + "(잔액 × 1.70%)이며 이자 면제·퇴직소득·상속·증여는 반영하지 않았습니다.";

      paint(r, {
        headLabel: "연 의무상환액",
        total: fmt(payable),
        sub: sub,
        incomeAmount: incomeType === "wage"
          ? won(incomeAmt) + " (총급여 " + won(income) + " − 근로소득공제 " + won(Math.round(deduction)) + ")"
          : won(incomeAmt) + " (소득금액 직접 입력)",
        threshold: won(THRESH) + " (2026년 귀속 · 총급여 " + won(30370000) + ")",
        excess: won(excess),
        rate: Math.round(rate * 100) + "% (" + (degree === "grad" ? "전문기술석사·석사·박사" : "전문학사·학사") + ")",
        rawPay: won(rawPay) + " (초과 소득 " + won(excess) + " × " + Math.round(rate * 100) + "%)",
        minRule: minApplied ? "적용 — 연 " + won(MIN_PAY) + " (월 3만원)" : (excess <= 0 ? "해당 없음 (상환 유예)" : "해당 없음 (계산액이 최소부담 이상)"),
        voluntary: won(voluntary),
        monthly: won(monthly),
        balance: won(balance),
        yearInterest: won(yearInterest) + " (잔액 × 1.70%)",
        note: note
      });
      return;
    }

    var graceY = Math.max(0, Math.round(num(f, "grace")));
    var repayY = Math.max(1, Math.round(num(f, "repay")));
    var method = val(f, "method") || "equal";
    var months = repayY * 12;
    var rm = RATE / 12;
    var graceMonthly = Math.round(balance * rm);
    var graceTotal = graceMonthly * graceY * 12;
    var firstPay, lastPay, repayInterest;
    if (method === "equal") {
      var pow = Math.pow(1 + rm, months);
      var pay = balance * rm * pow / (pow - 1);
      firstPay = Math.round(pay);
      lastPay = firstPay;
      repayInterest = Math.round(pay * months - balance);
    } else {
      var prin = balance / months;
      firstPay = Math.round(prin + balance * rm);
      lastPay = Math.round(prin + prin * rm);
      repayInterest = Math.round(balance * rm * (months + 1) / 2);
    }
    var interestTotal = graceTotal + repayInterest;
    var totalPay = Math.round(balance + interestTotal);
    var gNote = "일반 상환은 2026학년도 2학기 고정금리 연 1.70%를 월 이자율(1.70% ÷ 12)로 환산해 계산했습니다. ";
    gNote += graceY > 0 ? "거치 " + graceY + "년 동안은 잔액 " + won(balance) + "에 대한 월 이자 " + won(graceMonthly) + "만 내고(합계 " + won(graceTotal) + "), " : "거치기간 없이 ";
    gNote += "이후 " + repayY + "년(" + months + "개월) " + (method === "equal" ? "원리금균등" : "원금균등") + "으로 갚는 것으로 계산했습니다. 상환 이자 " + won(repayInterest) + ", 총 이자 " + won(interestTotal) + ", 총 상환액 " + won(totalPay) + "입니다. 중도상환수수료는 없습니다.";

    paint(r, {
      headLabel: "월 상환금 (거치 후)",
      total: fmt(firstPay),
      sub: (method === "equal" ? "원리금균등 " : "원금균등 첫 달 ") + won(firstPay) + (method === "principal" ? " · 마지막 달 " + won(lastPay) : "") + " · 총 이자 " + won(interestTotal),
      rateG: "연 1.70% 고정 (2026학년도 2학기)",
      grace: graceY + "년 (" + (graceY * 12) + "개월)" + (graceY > 0 ? " · 월 이자 " + won(graceMonthly) : " · 없음"),
      repay: repayY + "년 (" + months + "개월)",
      method: method === "equal" ? "원리금균등분할상환" : "원금균등분할상환",
      graceInterest: graceY > 0 ? won(graceMonthly) + " × " + (graceY * 12) + "개월 = " + won(graceTotal) : "0원 (거치 없음)",
      firstPay: won(firstPay) + (method === "principal" ? " → 마지막 달 " + won(lastPay) : " (매달 같음)"),
      interestTotal: won(interestTotal) + " (거치 " + won(graceTotal) + " + 상환 " + won(repayInterest) + ")",
      totalPay: won(totalPay),
      balance: won(balance),
      yearInterest: won(yearInterest) + " (잔액 × 1.70%)",
      note: gNote
    });
  }

  /* ---------------- 82. 해고예고수당 (근로기준법 제26조) ---------------- */
  function calcDismissalNoticePay(f, r) {
    var pay = Math.max(0, num(f, "monthlyPay"));
    var months = Math.max(0, num(f, "months"));
    var caseType = val(f, "caseType") || "none";
    if (pay <= 0) return showError(r, "월 통상임금을 입력해 주세요.");
    ok(r);
    var hourly = pay / 209;
    var daily = hourly * 8;
    var thirty = Math.round(daily * 30);
    var eligible = months >= 3;
    var caseLabel = caseType === "noticed" ? "30일 이상 전 서면 예고" : caseType === "quit" ? "권고사직·합의퇴직·자발적 퇴사" : "예고 없이 즉시 해고";
    var payable = eligible && caseType === "none";
    var total = payable ? thirty : 0;
    var sub, note;
    if (!eligible) {
      sub = "계속 근로 3개월 미만 — 해고예고 적용 예외";
      note = "계속 근로한 기간이 3개월 미만이면 근로기준법 제26조 해고예고 규정이 적용되지 않아 해고예고수당이 없습니다. 2019년 개정으로 수습 근로자도 3개월 이상이면 적용됩니다.";
    } else if (caseType === "noticed") {
      sub = "30일 이상 전에 예고 — 수당 없음";
      note = "30일 이상 전에 해고사유와 해고시기를 서면으로 예고하면 해고예고수당 지급 의무가 없습니다(제27조). 예고기간이 30일에 못 미치면 부족한 기간만큼 통상임금에 상당하는 금액을 지급해야 합니다.";
    } else if (caseType === "quit") {
      sub = "권고사직·합의퇴직 — 해고가 아니어서 지급 대상 아님";
      note = "회사가 사직을 권하고 근로자가 동의해 사직서를 제출하면 합의퇴직이라 해고예고 의무가 없습니다. 다만 회사가 계속 근무를 희망했는지, 사직서 제출을 강요했는지 등 사실관계에 따라 해고로 볼 수 있습니다.";
    } else {
      sub = "1일 " + won(Math.round(daily)) + " × 30일 = 30일분 통상임금";
      note = "월 통상임금 " + won(pay) + " ÷ 209시간 = 시급 " + won(Math.round(hourly)) + " → 1일(8시간) " + won(Math.round(daily)) + " → 30일분 " + won(thirty) + "입니다. 상시 5인 미만 사업장에도 적용되고, 통상임금은 기본급과 매월 정기·일률적으로 지급하기로 정한 수당을 더한 금액입니다(식대·교통비 같은 복리후생비, 연장·야간·휴일수당 제외).";
    }
    paint(r, {
      total: fmt(total),
      sub: sub,
      monthlyPay: won(pay),
      hourly: won(Math.round(hourly)) + " (월 ÷ 209시간)",
      daily: won(Math.round(daily)) + " (시급 × 8시간)",
      thirty: won(thirty) + " (1일 × 30일)",
      months: fmt(months) + "개월",
      eligible: eligible ? "적용 (3개월 이상)" : "미적용 (3개월 미만)",
      caseType: caseLabel,
      payable: payable ? "있음 — 30일분 이상 통상임금" : "없음",
      note: note
    });
  }

  /* ---------------- 83. 출산전후휴가 급여 (2026 상한 220만원) ---------------- */
  function calcMaternityLeavePay(f, r) {
    var pay = Math.max(0, num(f, "monthlyPay"));
    var leaveType = val(f, "leaveType") || "single";
    var size = val(f, "companySize") || "small";
    var year = val(f, "year") || "y2026";
    if (pay <= 0) return showError(r, "월 통상임금을 입력해 주세요.");
    ok(r);
    var DAYS = { single: 90, premature: 100, twins: 120 };
    var PAID = { single: 60, premature: 60, twins: 75 };
    var NAME = { single: "단태아", premature: "미숙아", twins: "다태아" };
    var CAP = { y2026: 2200000, y2027: 2250000 };
    var CAP_TOTAL = { y2026: { single: 6600000, premature: 7333330, twins: 8800000 }, y2027: { single: 6750000, premature: 7500000, twins: 9000000 } };
    var FLOOR = { y2026: 2156880, y2027: 2236300 };
    var days = DAYS[leaveType], paidDays = PAID[leaveType];
    var monthlyCap = CAP[year];
    var daily = pay / 30;
    var dailyCap = monthlyCap / 30;
    var isSmall = size === "small";
    var giDays = isSmall ? days : (days - paidDays);
    var giPay;
    if (daily >= dailyCap) giPay = floor10(monthlyCap * giDays / 30);
    else giPay = Math.round(daily * giDays);
    var employerPay = Math.round(isSmall ? Math.max(0, daily - dailyCap) * paidDays : daily * paidDays);
    var total = giPay + employerPay;
    var fullPay = Math.round(daily * days);
    var loss = fullPay - total;
    var sub = "고용보험 " + won(giPay) + " + 회사 " + won(employerPay) + (loss > 0 ? " · 상한으로 " + won(loss) + " 감액" : " · 상한 적용 없음");
    var note = "고용보험 급여 = min(1일 통상임금 " + won(Math.round(daily)) + ", 1일 상한 " + won(Math.floor(dailyCap)) + ") × 고용보험 지급 " + giDays + "일 = " + won(giPay) + "입니다. ";
    note += isSmall ? "우선지원대상기업은 휴가 전부를 고용보험에서 지급하고, 최초 " + paidDays + "일의 통상임금 차액 " + won(employerPay) + "을 회사가 냅니다. " : "대규모기업은 최초 " + paidDays + "일 통상임금 " + won(employerPay) + "을 회사가 지급하고, 남은 " + giDays + "일을 고용보험이 지급합니다. ";
    note += "통상임금 전액 기준 " + won(fullPay) + " 중 상한 때문에 받지 못하는 금액은 " + won(loss) + "입니다. 통상임금이 시간급 최저임금보다 낮으면 하한이 적용되므로 고용센터에서 확인하세요.";
    if (year === "y2027") note += " 2027년 상한(30일 225만원)은 고용노동부 공고 제2026-614호(2026.12.18) 행정예고 금액으로 확정 고시 전입니다. 2027년 6월부터 근로·자녀장려금 수급 가구의 무급기간은 상한 없이 통상임금 100%를 지원할 예정입니다.";

    paint(r, {
      badge: year === "y2026" ? "2026년 확정" : "2027년 행정예고(확정 전)",
      total: fmt(total),
      sub: sub,
      monthlyPay: won(pay),
      daily: won(Math.round(daily)) + " (월 ÷ 30일)",
      days: NAME[leaveType] + " " + days + "일",
      paidDays: "최초 " + paidDays + "일 (사업주 유급)",
      monthlyCap: won(monthlyCap) + " (30일 기준)",
      periodCap: won(CAP_TOTAL[year][leaveType]) + " (" + days + "일 기준)",
      giDays: giDays + "일 (" + (isSmall ? "우선지원대상기업 — 휴가 전부" : "대규모기업 — 유급기간 이후") + ")",
      giPay: won(giPay),
      employerPay: won(employerPay) + (isSmall ? " (최초 " + paidDays + "일 통상임금 차액)" : " (최초 " + paidDays + "일 통상임금 100%)"),
      loss: loss > 0 ? won(loss) + " (무급기간 상한 초과분)" : "0원 (상한 내)",
      floor: won(FLOOR[year]) + " (월 최저임금 · 이보다 낮으면 하한 적용 확인)",
      note: note
    });
  }

  /* ---------------- 84. 전월세 갱신 5% 상한 (계약갱신청구권) ---------------- */
  function calcRentRenewalCap(f, r) {
    var deposit = Math.max(0, num(f, "deposit"));
    var rent = Math.max(0, num(f, "rent"));
    var newDeposit = Math.max(0, num(f, "newDeposit"));
    var newRent = Math.max(0, num(f, "newRent"));
    if (deposit <= 0 && rent <= 0) return showError(r, "현재 보증금이나 월세를 입력해 주세요.");
    ok(r);
    var CONV = 0.0525;
    var depMax = Math.round(deposit * 1.05);
    var rentMax = Math.round(rent * 1.05);
    var converted = deposit + rent * 12 / CONV;
    var combinedLimit = converted * 1.05;
    var maxDepositIfRentFixed = combinedLimit - rent * 12 / CONV;
    var maxRentIfDepositFixed = (combinedLimit - deposit) * CONV / 12;
    var verdictParts = [];
    if (newDeposit > depMax) verdictParts.push("보증금 " + won(newDeposit - depMax) + " 초과");
    if (newRent > rentMax) verdictParts.push("월세 " + won(newRent - rentMax) + " 초과");
    var verdict = verdictParts.length ? "한도 초과 — " + verdictParts.join(" · ") : "한도 내";
    var note = "법 제7조 제2항은 '약정한 차임이나 보증금의 20분의 1(5%)'을 증액 상한으로 정해 조문상 항목별로 읽힙니다. 보증금과 월세를 전세환산가로 합쳐 5%를 보는 계산은 많이 쓰이지만 법령·정부 해설집에 근거가 없고 유권해석·판결도 확인되지 않아 참고값으로만 보여 드립니다. ";
    note += "증액은 합의여야 하고, 한도 안이어도 임대인이 일방적으로 정할 수 없습니다. 지자체 조례가 상한을 5%보다 낮게 정했는지 확인하고, 한도를 넘겨 낸 금액은 반환을 청구할 수 있습니다(제10조의2). 갱신청구권은 1회에 한하며 갱신 기간은 2년입니다.";

    paint(r, {
      total: fmt(rentMax),
      sub: "보증금 최대 " + won(depMax) + " · 월세 최대 " + won(rentMax) + " · " + (verdictParts.length ? "제시안 한도 초과" : "제시안 한도 내"),
      deposit: won(deposit),
      depMax: won(depMax) + " (+" + won(depMax - deposit) + ")",
      rent: won(rent),
      rentMax: won(rentMax) + " (+" + won(rentMax - rent) + ")",
      newDeposit: won(newDeposit) + (newDeposit > depMax ? " — 한도 초과 (+" + won(newDeposit - depMax) + ")" : " — 한도 내"),
      newRent: won(newRent) + (newRent > rentMax ? " — 한도 초과 (+" + won(newRent - rentMax) + ")" : " — 한도 내"),
      verdict: verdict,
      combined: "환산보증금 " + won(Math.round(converted)) + " × 1.05 = " + won(Math.round(combinedLimit)) + " → 월세 동결 시 보증금 " + won(Math.round(maxDepositIfRentFixed)) + " / 보증금 동결 시 월세 " + won(Math.round(maxRentIfDepositFixed)),
      conv: "연 5.25% (한국은행 기준금리 3.25% + 2%p · 2026.11.26 기준)",
      term: "2년 · 갱신청구권은 1회 한도",
      limit: "증액 후 1년 이내 재증액 청구 불가 (제7조 제1항)",
      note: note
    });
  }

  var CALCS = {
    severance: calcSeverance,
    unemployment: calcUnemployment,
    parental: calcParental,
    annual: calcAnnual,
    halfday: calcHalfday,
    market: calcMarket,
    delivery: calcDelivery,
    vat: calcVat,
    simplevat: calcSimpleVat,
    withholding: calcWithholding,
    salary: calcSalary,
    weeklyholiday: calcWeeklyHoliday,
    loan: calcLoan,
    deposit: calcDeposit,
    renttax: calcRentTax,
    insuredep: calcInsureDep,
    insurance4: calcInsurance4,
    cardtax: calcCardTax,
    irptax: calcIrpTax,
    hometown: calcHometown,
    medicaltax: calcMedicalTax,
    "car-acqtax": calcCarAcqTax,
    cartax: calcCarTax,
    "jeonse-rent": calcJeonseRent,
    brokerage: calcBrokerage,
    "house-acqtax": calcHouseAcqTax,
    gifttax: calcGiftTax,
    "housing-point": calcHousingPoint,
    "national-pension": calcNationalPension,
    "capital-gain": calcCapitalGain,
    overtime: calcOvertime,
    "reverse-salary": calcReverseSalary,
    "dividend-tax": calcDividendTax,
    dsr: calcDsr,
    "inheritance-tax": calcInheritanceTax,
    "nhis-local": calcNhisLocal,
    "employer-cost": calcEmployerCost,
    "prepay-fee": calcPrepayFee,
    bogeumjari: calcBogeumjari,
    "family-leave": calcFamilyLeave,
    "pension-payout": calcPensionPayout,
    eitc: calcEitc,
    "income-tax": calcIncomeTax,
    "annual-leave-pay": calcAnnualLeavePay,
    "youth-savings": calcYouthSavings,
    "car-tax-annual": calcCarTaxAnnual,
    "mortgage-compare": calcMortgageCompare,
    "childcare-cost": calcChildcareCost,
    "parttime-pay": calcParttimePay,
    "electricity-bill": calcElectricityBill,
    "freelancer-tax": calcFreelancerTax,
    "car-finance": calcCarFinance,
    isa: calcIsa,
    "gas-bill": calcGasBill,
    "water-bill": calcWaterBill,
    "child-allowance": calcChildAllowance,
    "moving-cost": calcMovingCost,
    "yearend-tax": calcYearendTax,
    "credit-score-loan": calcCreditScoreLoan,
    "housing-subscription-fee": calcHousingSubscriptionFee,
    "child-support-guide": calcChildSupportGuide,
    "ev-vs-gas": calcEvVsGas,
    "savings-windmill": calcWindmill,
    "emergency-fund": calcEmergencyFund,
    "pension-db-dc": calcPensionDbDc,
    "silson-medical": calcSilsonMedical,
    "newborn-loan": calcNewbornLoan,
    "health-checkup": calcHealthCheckup,
    "salary-vs-33": calcSalaryVs33,
    "severance-tax": calcSeveranceTax,
    "edu-tax-credit": calcEduTaxCredit,
    "stock-fee-tax": calcStockFeeTax,
    "car-maintenance-cost": calcCarMaintenanceCost,
    "jeonse-guarantee": calcJeonseGuarantee,
    "multi-child-benefit": calcMultiChildBenefit,
    "self-employed-insurance": calcSelfEmployedInsurance,
    "kids-checkup": calcKidsCheckup,
    "rental-income-tax": calcRentalIncomeTax,
    "property-tax": calcPropertyTax,
    "basic-pension": calcBasicPension,
    "policy-fund-calc": calcPolicyFund,
    "student-loan": calcStudentLoan,
    "dismissal-notice-pay": calcDismissalNoticePay,
    "maternity-leave-pay": calcMaternityLeavePay,
    "rent-renewal-cap": calcRentRenewalCap
  };

  function bind() {
    $$("form[data-calc]").forEach(function (form) {
      var key = form.getAttribute("data-calc");
      var fn = CALCS[key];
      if (!fn) return;
      var result = document.querySelector('[data-result-for="' + key + '"]');
      var run = function () { try { fn(form, result); } catch (e) { /* 입력 중 일시적 오류는 무시 */ } };
      form.addEventListener("input", run);
      form.addEventListener("change", run);
      form.addEventListener("submit", function (e) { e.preventDefault(); run(); });
      run();
    });

    /* 계산기 초기화 버튼 */
    $$("[data-reset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var form = btn.closest("form");
        if (!form) return;
        form.reset();
        form.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });

    /* 휴게시간 요청 멘트 복사 */
    $$("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = document.getElementById(btn.getAttribute("data-copy"));
        if (!target) return;
        var text = target.value || target.textContent;
        var done = function () {
          var old = btn.textContent;
          btn.textContent = "복사되었습니다";
          btn.classList.add("is-copied");
          setTimeout(function () { btn.textContent = old; btn.classList.remove("is-copied"); }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(target, done); });
        } else {
          fallbackCopy(target, done);
        }
      });
    });

    function fallbackCopy(el, done) {
      try {
        el.removeAttribute("readonly");
        el.select();
        document.execCommand("copy");
        el.setAttribute("readonly", "readonly");
        done();
      } catch (e) { /* 복사 실패 시 선택 상태 유지 */ }
    }

    /* 숫자 입력은 포커스를 벗어날 때 천 단위 쉼표로 정리 */
    $$('input[inputmode="numeric"]').forEach(function (inp) {
      inp.addEventListener("blur", function () {
        var raw = inp.value.replace(/,/g, "").trim();
        if (raw && /^\d+$/.test(raw)) inp.value = Number(raw).toLocaleString("ko-KR");
      });
      inp.addEventListener("focus", function () {
        inp.value = inp.value.replace(/,/g, "");
      });
    });

    /* 값 빠른 선택 (배달앱 수수료 프리셋 등) */
    $$("[data-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var form = btn.closest("form");
        var name = btn.getAttribute("data-target");
        if (!form || !form.elements[name]) return;
        form.elements[name].value = btn.getAttribute("data-value");
        form.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });

    /* 모바일 메뉴 */
    var toggle = $("[data-nav-toggle]");
    if (toggle) {
      toggle.addEventListener("click", function () {
        var open = document.body.classList.toggle("nav-open");
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    /* 홈 탭 + 계산기 검색 */
    var tabs = $$("[data-tab]");
    if (tabs.length) {
      var calcSection = $("#calculators");
      var searchInput = $("#calc-search-input");
      var searchPanel = $("#calc-search-panel");
      var searchGrid = $("#calc-search-grid");
      var searchEmpty = $("#calc-search-empty");
      var searchEmptyText = $("#calc-search-empty-text");
      var searchStatus = $("#calc-search-status");
      var searchClear = $("[data-search-clear]");
      var searchReset = $("[data-search-reset]");
      var searchChips = $$("[data-search-chip]");
      var CAT_LABEL = { worker: "직장인·육아", seller: "사장님·N잡러", life: "생활·금융" };
      var CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

      function escapeHtml(s) {
        return String(s).replace(/[&<>"']/g, function (ch) {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
        });
      }
      /* 띄어쓰기·문장부호를 무시한 비교용 문자열 */
      function normSearch(s) {
        return String(s || "").toLowerCase().replace(/[\s\u00a0·.\-_,()\/\[\]{}"'“”‘’~!?%]+/g, "");
      }
      function choseong(s) {
        var t = normSearch(s), out = "";
        for (var i = 0; i < t.length; i++) {
          var code = t.charCodeAt(i);
          if (code >= 0xac00 && code <= 0xd7a3) out += CHO.charAt(Math.floor((code - 0xac00) / 588));
          else out += t.charAt(i);
        }
        return out;
      }
      function isChoseong(q) { return /^[ㄱ-ㅎ]+$/.test(q); }

      var cardData = $$("[data-panel] .card", calcSection).map(function (node, i) {
        var h3 = node.querySelector("h3");
        var title = h3 ? h3.textContent : "";
        return {
          node: node,
          order: i,
          cat: node.getAttribute("data-cat") || "",
          titleNorm: normSearch(title),
          hay: normSearch(node.getAttribute("data-search") || title),
          cho: choseong(title)
        };
      });
      var totalCards = cardData.length;
      var activeTab = "worker";
      var searchScope = null;
      var searching = false;

      function matchScore(card, raw, q) {
        if (isChoseong(q)) {
          var ci = card.cho.indexOf(q);
          return ci === -1 ? 0 : 95 - Math.min(ci, 30);
        }
        var ti = card.titleNorm.indexOf(q);
        if (ti !== -1) return 120 - Math.min(ti, 40);
        var hi = card.hay.indexOf(q);
        if (hi !== -1) return 70 - Math.min(hi, 30);
        var tokens = raw.split(/\s+/).map(normSearch).filter(Boolean);
        if (tokens.length > 1) {
          var all = true, bonus = 0;
          tokens.forEach(function (tk) {
            var a = card.titleNorm.indexOf(tk);
            if (a !== -1) bonus += 12 - Math.min(a, 10);
            else if (card.hay.indexOf(tk) === -1) all = false;
          });
          if (all) return 40 + bonus;
        }
        return 0;
      }

      function syncTabs() {
        tabs.forEach(function (t) {
          var name = t.getAttribute("data-tab");
          var on = searching ? searchScope === name : activeTab === name;
          t.classList.toggle("is-active", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
        });
        $$("[data-panel]", calcSection).forEach(function (p) {
          p.classList.toggle("is-active", !searching && p.getAttribute("data-panel") === activeTab);
        });
      }

      function setStatus(count, raw) {
        if (!searchStatus) return;
        if (!raw) { searchStatus.textContent = "전체 " + totalCards + "개 계산기"; return; }
        var scope = searchScope && CAT_LABEL[searchScope] ? " · " + CAT_LABEL[searchScope] : "";
        if (count === 0) searchStatus.textContent = "‘" + raw + "’ 검색 결과 0개" + scope;
        else searchStatus.innerHTML = "‘" + escapeHtml(raw) + "’ 검색 결과 <strong>" + count + "개</strong>" + scope;
      }

      function renderSearch(raw) {
        var q = normSearch(raw);
        if (!q) { endSearch(); return; }
        searching = true;
        calcSection.classList.add("is-searching");
        searchPanel.hidden = false;
        var matches = [];
        cardData.forEach(function (card) {
          if (searchScope && card.cat !== searchScope) return;
          var sc = matchScore(card, raw, q);
          if (sc > 0) matches.push({ card: card, score: sc, order: card.order });
        });
        matches.sort(function (a, b) { return b.score - a.score || a.order - b.order; });
        var frag = document.createDocumentFragment();
        matches.forEach(function (m) {
          var clone = m.card.node.cloneNode(true);
          clone.removeAttribute("data-search");
          frag.appendChild(clone);
        });
        searchGrid.innerHTML = "";
        searchGrid.appendChild(frag);
        if (matches.length) {
          searchGrid.hidden = false;
          searchEmpty.hidden = true;
        } else {
          searchGrid.hidden = true;
          searchEmpty.hidden = false;
          if (searchEmptyText) {
            var scopeMsg = searchScope && CAT_LABEL[searchScope]
              ? "‘" + CAT_LABEL[searchScope] + "’ 분류에서 찾지 못했어요. 같은 탭을 다시 누르거나 검색 초기화로 전체 84개에서 찾아보세요."
              : "‘<b>" + escapeHtml(raw.trim()) + "</b>’에 맞는 계산기를 찾지 못했어요. 다른 키워드나 초성(예: ㅌㅈ)으로도 찾아보세요.";
            searchEmptyText.innerHTML = scopeMsg;
          }
        }
        var trimmed = raw.trim();
        searchChips.forEach(function (ch) {
          ch.classList.toggle("is-active", ch.getAttribute("data-search-chip") === trimmed);
        });
        if (searchClear) searchClear.hidden = !searchInput.value.length;
        syncTabs();
        setStatus(matches.length, trimmed);
      }

      function endSearch() {
        searching = false;
        searchScope = null;
        calcSection.classList.remove("is-searching");
        searchPanel.hidden = true;
        searchGrid.innerHTML = "";
        searchGrid.hidden = false;
        searchEmpty.hidden = true;
        if (searchClear) searchClear.hidden = true;
        searchChips.forEach(function (ch) { ch.classList.remove("is-active"); });
        syncTabs();
        setStatus(totalCards, "");
      }

      function resetSearch(focus) {
        if (searchInput) searchInput.value = "";
        endSearch();
        if (focus && searchInput) searchInput.focus();
      }

      if (searchInput) {
        searchInput.addEventListener("input", function () {
          searchScope = null; /* 입력하면 언제나 전체 72종에서 찾음 */
          renderSearch(searchInput.value);
        });
        searchInput.addEventListener("keydown", function (e) {
          if (e.key === "Escape" && searchInput.value) {
            e.preventDefault();
            resetSearch(true);
          }
        });
      }
      if (searchClear) searchClear.addEventListener("click", function () { resetSearch(true); });
      if (searchReset) searchReset.addEventListener("click", function () { resetSearch(true); });
      searchChips.forEach(function (ch) {
        ch.addEventListener("click", function () {
          if (!searchInput) return;
          var kw = ch.getAttribute("data-search-chip") || "";
          searchInput.value = kw;
          searchScope = null;
          renderSearch(kw);
        });
      });

      tabs.forEach(function (t) {
        t.addEventListener("click", function () {
          var name = t.getAttribute("data-tab");
          if (searchInput && normSearch(searchInput.value)) {
            /* 검색 중에는 탭을 눌러 그 분류로 좁히고, 한 번 더 누르면 전체로 */
            searchScope = searchScope === name ? null : name;
            renderSearch(searchInput.value);
            return;
          }
          activeTab = name;
          searching = false;
          searchScope = null;
          syncTabs();
          if (history.replaceState) history.replaceState(null, "", "#" + name);
        });
      });

      var hash = location.hash.replace("#", "");
      activeTab = (hash === "seller" || hash === "life") ? hash : "worker";
      syncTabs();
      setStatus(totalCards, "");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
