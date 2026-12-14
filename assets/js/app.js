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
    medicaltax: calcMedicalTax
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
