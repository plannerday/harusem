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
    loan: calcLoan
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

    /* 홈 탭 */
    var tabs = $$("[data-tab]");
    if (tabs.length) {
      var activate = function (name) {
        tabs.forEach(function (t) {
          var on = t.getAttribute("data-tab") === name;
          t.classList.toggle("is-active", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
        });
        $$("[data-panel]").forEach(function (p) {
          p.classList.toggle("is-active", p.getAttribute("data-panel") === name);
        });
      };
      tabs.forEach(function (t) {
        t.addEventListener("click", function () {
          var name = t.getAttribute("data-tab");
          activate(name);
          if (history.replaceState) history.replaceState(null, "", "#" + name);
        });
      });
      var hash = location.hash.replace("#", "");
      activate(hash === "seller" ? "seller" : "worker");
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();
