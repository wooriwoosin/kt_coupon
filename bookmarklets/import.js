/*
  워크라인 → 쿠폰관리 가져오기 북마클릿 (소스)
  - workline.kr 고객관리 목록 화면의 표를 읽어서 쿠폰 등록관리 페이지로 보냅니다.
  - 여러 페이지면 1페이지부터 마지막 페이지까지 자동으로 넘기면서 전부 읽습니다.
  - __KT_COUPON_APP_URL__ 은 bookmarklet.html 이 설치 시점에 실제 주소로 바꿔 넣습니다.
  - 주의: 한 줄 주석(//) 쓰지 말 것.
*/
(function () {
  var APP_URL = '__KT_COUPON_APP_URL__';
  var APP_ORIGIN = new URL(APP_URL).origin;
  var BOX_ID = '__kt_coupon_toast__';

  function toast(html, color, keep) {
    var old = document.getElementById(BOX_ID); if (old) old.remove();
    var d = document.createElement('div');
    d.id = BOX_ID;
    d.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;width:420px;max-width:calc(100vw - 40px);background:#fff;color:#1f2430;border:2px solid ' + (color || '#2f6fed') + ';border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.3);padding:14px 16px;font:13px/1.6 "Malgun Gothic",sans-serif;';
    d.innerHTML = '<div data-a="body">' + html + '</div><div style="text-align:right;margin-top:6px"><button data-a="close" style="background:#fff;border:1px solid #ccc;border-radius:5px;padding:3px 10px;cursor:pointer">닫기</button></div>';
    d.querySelector('[data-a=close]').onclick = function () { d.remove(); };
    document.body.appendChild(d);
    if (!keep) setTimeout(function () { d.remove(); }, 8000);
    return d;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function txt(c) { return String(c.innerText != null ? c.innerText : c.textContent).replace(/[\u00a0\u200b-\u200f\u2060\ufeff]/g, ' ').trim(); }
  function norm(s) { return String(s || '').replace(/[^0-9A-Za-z가-힣.]/g, ''); }
  function cellsOf(tr) { return tr.cells && tr.cells.length ? Array.prototype.slice.call(tr.cells) : Array.prototype.slice.call(tr.querySelectorAll('th,td')); }
  function canon(h) {
    var n = norm(h);
    if (n === '가입번호' || n === '가입.번호') return '가입.번호';
    if (['No', '고객명', '상품명', '협력점', '유치자', '개통일', '개통상태', '사은품', '쿠폰', '옵션', '셋트', '통신사'].indexOf(n) >= 0) return n;
    return h.replace(/\s+/g, ' ');
  }
  function visible(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }

  function allTables() {
    var list = [];
    (function collect(win) {
      var doc; try { doc = win.document; doc.body; } catch (e) { return; }
      Array.prototype.forEach.call(doc.querySelectorAll('table'), function (t) { list.push(t); });
      for (var i = 0; i < win.frames.length; i++) collect(win.frames[i]);
    })(window);
    return list;
  }
  function findTable() {
    var best = null;
    allTables().forEach(function (t) {
      var rows = t.rows && t.rows.length ? Array.prototype.slice.call(t.rows) : Array.prototype.slice.call(t.querySelectorAll('tr'));
      for (var i = 0; i < Math.min(rows.length, 6); i++) {
        var n = cellsOf(rows[i]).map(function (c) { return norm(txt(c)); });
        if (n.some(function (x) { return x.indexOf('고객명') >= 0; }) && n.some(function (x) { return x.indexOf('상품') >= 0; })) {
          if (!best || rows.length > best.rows.length) best = { table: t, rows: rows, headerIndex: i, header: cellsOf(rows[i]).map(txt) };
          return;
        }
      }
    });
    return best;
  }
  function scrape(found) {
    var header = found.header.map(canon), out = [];
    found.rows.slice(found.headerIndex + 1).forEach(function (tr) {
      var cells = cellsOf(tr);
      if (cells.length < Math.min(10, header.length)) return;
      var o = {};
      header.forEach(function (h, i) { if (h && cells[i]) o[h] = txt(cells[i]); });
      if (!o['고객명'] && !o['상품명']) return;
      out.push(o);
    });
    return out;
  }
  function signature(found) {
    if (!found) return '';
    var body = found.rows.slice(found.headerIndex + 1, found.headerIndex + 4).map(txt).join('|');
    return found.rows.length + '#' + body.slice(0, 500);
  }

  function debugInfo(extra) {
    var tables = allTables();
    return JSON.stringify({ url: location.href.replace(/\d{6,}/g, '#'), tables: tables.length, list: tables.slice(0, 6).map(function (t) {
      var rows = t.querySelectorAll('tr');
      return { rows: rows.length, first: rows[0] ? cellsOf(rows[0]).slice(0, 14).map(function (c) { return JSON.stringify(txt(c)).slice(1, -1).replace(/[^\u0020-\u007e가-힣]/g, function (ch) { return '\\u' + ch.charCodeAt(0).toString(16); }); }) : [] };
    }), extra: extra || null });
  }
  function failBox(title, extra) {
    var dbg = debugInfo(extra);
    var d = toast('<b>' + title + '</b><br>계속 안 되면 아래 <b>「정보 복사」</b>를 눌러 Claude에게 붙여넣어 주세요.'
      + '<textarea readonly style="width:100%;height:90px;margin-top:6px;font:11px Consolas,monospace"></textarea>'
      + '<button data-a="cp" style="background:#2f6fed;color:#fff;border:0;border-radius:5px;padding:5px 12px;cursor:pointer;margin-top:4px">정보 복사</button>', '#c0392b', true);
    var ta = d.querySelector('textarea'); ta.value = dbg;
    d.querySelector('[data-a=cp]').onclick = function (e) {
      ta.focus(); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (x) { }
      if (!ok && navigator.clipboard) navigator.clipboard.writeText(dbg);
      e.target.textContent = '복사됨 ✓';
    };
  }

  /* ---------- 페이지 넘김 ---------- */
  function outsideTable(el, found) { return !(found && found.table.contains(el)) && !el.closest('#' + BOX_ID); }
  function isDisabled(el) {
    var cls = typeof el.className === 'string' ? el.className : '';
    return el.disabled || el.getAttribute('aria-disabled') === 'true' || /(^|\s)(disabled|cursor-not-allowed|pointer-events-none)(\s|$)/.test(cls);
  }
  function pagerButtons(found) {
    return Array.prototype.filter.call(document.querySelectorAll('button,a,[role=button]'), function (el) {
      return visible(el) && outsideTable(el, found);
    });
  }
  function findPageButton(found, n) {
    return pagerButtons(found).filter(function (el) { return txt(el) === String(n) && !isDisabled(el); })[0] || null;
  }
  function findNextButton(found, curPage) {
    var btns = pagerButtons(found);
    var num = btns.filter(function (el) { return txt(el) === String(curPage + 1) && !isDisabled(el); })[0];
    if (num) return num;
    return btns.filter(function (el) {
      var t = txt(el), a = (el.getAttribute('aria-label') || el.getAttribute('title') || '').toLowerCase();
      return !isDisabled(el) && (/^(>|›|〉|▶|▸|다음|다음페이지|next)$/i.test(t) || /next|다음/.test(a));
    })[0] || null;
  }
  function findPageSizeSelect(found) {
    return Array.prototype.filter.call(document.querySelectorAll('select'), function (s) {
      if (!visible(s) || !outsideTable(s, found) || s.options.length < 2) return false;
      return Array.prototype.every.call(s.options, function (o) { return /^\d+$/.test(norm(o.value || o.text).replace(/[^0-9]/g, '')) && /\d/.test(o.value || o.text); })
        && Array.prototype.some.call(s.options, function (o) { return /^(10|20|30|50|70|100)\D*$/.test(norm(o.text) || o.value); });
    })[0] || null;
  }
  function readTotal() {
    var t = document.body.innerText || '';
    var m = t.match(/(?:총|전체|검색결과|조회결과|합계)[^\d\n]{0,12}([\d,]+)\s*건/) || t.match(/([\d,]{2,})\s*건/);
    return m ? parseInt(m[1].replace(/,/g, ''), 10) : 0;
  }
  async function waitForChange(oldSig, ms) {
    var end = Date.now() + (ms || 15000);
    while (Date.now() < end) {
      await sleep(150);
      var f = findTable();
      if (f && signature(f) !== oldSig && f.rows.length > f.headerIndex + 1) { await sleep(150); return findTable(); }
    }
    return null;
  }
  function setSelect(sel, value) {
    var setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(sel, value);
    sel.dispatchEvent(new Event('input', { bubbles: true }));
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ---------- 시작 ---------- */
  var found = findTable();
  if (!found) { failBox('목록 표를 찾지 못했어요.<br>고객관리 목록 화면에서 조회까지 한 뒤 다시 눌러주세요.'); return; }

  var total = readTotal();
  var firstRows = scrape(found);
  var hasPager = !!findNextButton(found, 1) || !!findPageButton(found, 2);
  var all = hasPager && total > firstRows.length
    ? confirm('워크라인 조회결과 ' + total.toLocaleString() + '건을 전부 가져올까요?\n\n페이지를 자동으로 넘기면서 읽어요. (진행 중에는 화면을 건드리지 마세요)\n\n[확인] 전체 가져오기\n[취소] 지금 보이는 페이지(' + firstRows.length + '행)만')
    : false;

  (async function () {
    var rows = firstRows, note = '';
    if (all) {
      var cancelled = false;
      var box = toast('<b>전체 가져오는 중…</b><div data-a="p" style="margin:6px 0"></div><button data-a="stop" style="background:#fff;color:#c0392b;border:1px solid #f6c6c2;border-radius:5px;padding:3px 10px;cursor:pointer">중지 (지금까지 것만 보내기)</button>', '#2f6fed', true);
      box.querySelector('[data-a=stop]').onclick = function () { cancelled = true; };
      var prog = box.querySelector('[data-a=p]');
      var show = function (page, n) { prog.innerHTML = page + '페이지 · <b>' + n.toLocaleString() + '</b> / ' + total.toLocaleString() + '행'; };

      var sel = findPageSizeSelect(found);
      if (sel) {
        var max = Array.prototype.reduce.call(sel.options, function (m, o) { var v = parseInt(String(o.value || o.text).replace(/[^0-9]/g, ''), 10); return v > m.v ? { v: v, val: o.value } : m; }, { v: 0, val: null });
        var cur = parseInt(String(sel.value).replace(/[^0-9]/g, ''), 10);
        if (max.val != null && max.v > cur) {
          var s0 = signature(found); setSelect(sel, max.val);
          found = (await waitForChange(s0, 20000)) || findTable();
        }
      }
      var one = findPageButton(found, 1);
      if (one) { var s1 = signature(found); one.click(); found = (await waitForChange(s1, 4000)) || findTable(); }

      var seen = {}, collected = [], page = 1;
      var add = function (list) { list.forEach(function (r) { var k = JSON.stringify(r); if (!seen[k]) { seen[k] = 1; collected.push(r); } }); };
      add(scrape(found)); show(page, collected.length);
      while (!cancelled && page < 2000) {
        if (total && collected.length >= total) break;
        var next = findNextButton(found, page);
        if (!next) break;
        var sig = signature(found);
        next.click();
        var f2 = await waitForChange(sig, 15000);
        if (!f2) { note = (page + 1) + '페이지가 15초 안에 안 떠서 멈췄어요.'; break; }
        found = f2; page++;
        add(scrape(found)); show(page, collected.length);
      }
      if (cancelled) note = '중지 버튼으로 멈췄어요.';
      else if (total && collected.length < total && !note) note = '다음 페이지 버튼을 더 못 찾아서 멈췄어요.';
      rows = collected;
      box.remove();
    }
    if (!rows.length) { failBox('표에 데이터가 없어요.'); return; }

    var payload = {
      type: 'workline-rows', id: Date.now() + '-' + Math.random().toString(36).slice(2),
      mode: all ? 'all' : 'page', total: total, source: location.href, at: new Date().toISOString(), rows: rows
    };
    /* 페이지 넘김은 워크라인 탭이 앞에 있어야 빨라서, 다 모은 뒤에 쿠폰관리 창을 연다 */
    var win = window.open(APP_URL + '#from-workline', 'kt_coupon_app');
    if (!win) {
      var pb = toast('<b>' + rows.length.toLocaleString() + '행 준비 완료!</b><br>팝업이 막혀서 아래 버튼을 눌러주세요.<br><span style="color:#6b7280">(주소창 오른쪽 팝업 아이콘에서 workline.kr <b>항상 허용</b>을 해두면 다음부턴 자동으로 열려요)</span><br>'
        + '<button data-a="open" style="background:#2f6fed;color:#fff;border:0;border-radius:6px;padding:8px 16px;cursor:pointer;margin-top:6px">쿠폰관리로 보내기</button>', '#2f6fed', true);
      await new Promise(function (res) { pb.querySelector('[data-a=open]').onclick = function () { win = window.open(APP_URL + '#from-workline', 'kt_coupon_app'); if (win) { pb.remove(); res(); } }; });
    }
    var info = toast('<b>' + rows.length.toLocaleString() + '행</b>을 쿠폰관리로 보내는 중…', '#2f6fed', true);
    var ready = false, acked = false, tries = 0;
    function onMsg(e) {
      if (e.origin !== APP_ORIGIN || !e.data || e.data.id !== payload.id) return;
      if (e.data.type === 'kt-coupon-pong' && !ready) { ready = true; win.postMessage(payload, APP_ORIGIN); return; }
      if (e.data.type !== 'kt-coupon-ack') return;
      acked = true; window.removeEventListener('message', onMsg);
      info.remove();
      var warn = note ? '<br><span style="color:#c0392b">' + note + ' (' + rows.length.toLocaleString() + ' / ' + total.toLocaleString() + '행)</span>'
        : (!all && total > rows.length ? '<br><span style="color:#8a5b00">지금 페이지만 보냈어요. 전체는 다시 눌러서 [확인]을 고르세요.</span>' : '');
      if (note && total && rows.length < total) {
        failBox('일부만 가져왔어요: ' + rows.length.toLocaleString() + ' / ' + total.toLocaleString() + '행 (쿠폰관리에는 들어갔어요)<br>' + note, { note: note, got: rows.length, total: total });
      } else {
        toast('<b style="color:#177a3a">✓ ' + rows.length.toLocaleString() + '행 보냄</b> (쿠폰관리 누적 ' + e.data.total.toLocaleString() + '행)' + warn, '#177a3a', !!warn);
      }
    }
    window.addEventListener('message', onMsg);
    (function ping() {
      if (ready || acked) return;
      if (tries++ > 120) {
        window.removeEventListener('message', onMsg); info.remove();
        toast('<b>쿠폰관리 페이지가 응답하지 않아요.</b><br>쿠폰관리 창을 새로고침(Ctrl+Shift+R)한 뒤 다시 눌러주세요.', '#c0392b', true);
        return;
      }
      try { win.postMessage({ type: 'workline-ping', id: payload.id }, APP_ORIGIN); } catch (e) { }
      setTimeout(ping, 500);
    })();
  })();
})();
