/*
  워크라인 → 쿠폰관리 가져오기 북마클릿 (소스)
  - workline.kr 고객관리 목록 화면에 보이는 표를 읽어서 쿠폰 등록관리 페이지로 보냅니다.
  - __KT_COUPON_APP_URL__ 은 bookmarklet.html 이 설치 시점에 실제 주소로 바꿔 넣습니다.
  - 주의: 한 줄 주석(//) 쓰지 말 것.
*/
(function () {
  var APP_URL = '__KT_COUPON_APP_URL__';
  var APP_ORIGIN = new URL(APP_URL).origin;
  var RENAME = { '가입번호': '가입.번호' };

  function toast(html, color, keep) {
    var old = document.getElementById('__kt_coupon_toast__'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = '__kt_coupon_toast__';
    d.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;max-width:420px;background:#fff;color:#1f2430;border:2px solid ' + (color || '#2f6fed') + ';border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.3);padding:14px 16px;font:13px/1.6 "Malgun Gothic",sans-serif;';
    d.innerHTML = html + '<div style="text-align:right;margin-top:6px"><button style="background:#fff;border:1px solid #ccc;border-radius:5px;padding:3px 10px;cursor:pointer">닫기</button></div>';
    d.querySelector('button').onclick = function () { d.remove(); };
    document.body.appendChild(d);
    if (!keep) setTimeout(function () { d.remove(); }, 8000);
    return d;
  }
  function txt(c) { return String(c.innerText != null ? c.innerText : c.textContent).replace(/\u00a0/g, ' ').trim(); }

  function findTable(doc) {
    var best = null;
    Array.prototype.forEach.call(doc.querySelectorAll('table'), function (t) {
      if (!t.rows || t.rows.length < 2) return;
      for (var i = 0; i < Math.min(t.rows.length, 5); i++) {
        var h = Array.prototype.map.call(t.rows[i].cells, txt);
        if (h.indexOf('고객명') >= 0 && h.indexOf('상품명') >= 0) {
          if (!best || t.rows.length > best.table.rows.length) best = { table: t, headerIndex: i, header: h };
          return;
        }
      }
    });
    return best;
  }

  var found = findTable(document);
  if (!found) {
    toast('<b>목록 표를 찾지 못했어요.</b><br>워크라인 <b>고객관리 목록 화면</b>에서 조회까지 한 뒤 다시 눌러주세요.', '#c0392b', true);
    return;
  }
  var header = found.header.map(function (h) { return RENAME[h] || h; });
  var rows = [];
  var trs = Array.prototype.slice.call(found.table.rows, found.headerIndex + 1);
  trs.forEach(function (tr) {
    if (tr.cells.length < Math.min(10, header.length)) return;
    var o = {};
    header.forEach(function (h, i) { if (h && tr.cells[i]) o[h] = txt(tr.cells[i]); });
    if (!o['고객명'] && !o['상품명']) return;
    rows.push(o);
  });
  if (!rows.length) { toast('<b>표에 데이터가 없어요.</b> 조회 후 다시 눌러주세요.', '#c0392b', true); return; }

  var payload = {
    type: 'workline-rows', id: Date.now() + '-' + Math.random().toString(36).slice(2),
    source: location.href, at: new Date().toISOString(), header: header, rows: rows
  };

  var win = window.open(APP_URL + '#from-workline', 'kt_coupon_app');
  if (!win) {
    toast('<b>팝업이 차단됐어요.</b><br>주소창 오른쪽의 팝업 차단 아이콘에서 <b>workline.kr 팝업 허용</b> 후 다시 눌러주세요.', '#c0392b', true);
    return;
  }
  var info = toast('<b>' + rows.length + '행</b>을 쿠폰관리로 보내는 중…', '#2f6fed', true);
  var tries = 0, acked = false;
  function onMsg(e) {
    if (e.origin !== APP_ORIGIN || !e.data || e.data.type !== 'kt-coupon-ack' || e.data.id !== payload.id) return;
    acked = true; window.removeEventListener('message', onMsg);
    info.remove();
    var more = rows.length >= 50 ? '<br><span style="color:#8a5b00">목록이 여러 페이지라면, <b>다음 페이지로 넘긴 뒤 다시 누르면</b> 이어서 추가돼요.</span>' : '';
    toast('<b style="color:#177a3a">✓ ' + rows.length + '행 보냄</b> (쿠폰관리 누적 ' + e.data.total + '행)' + more, '#177a3a', !!more);
  }
  window.addEventListener('message', onMsg);
  (function send() {
    if (acked) return;
    if (tries++ > 120) {
      window.removeEventListener('message', onMsg);
      info.remove();
      toast('<b>쿠폰관리 페이지가 응답하지 않아요.</b><br>쿠폰관리 창을 새로고침(Ctrl+Shift+R)한 뒤 다시 눌러주세요.', '#c0392b', true);
      return;
    }
    try { win.postMessage(payload, APP_ORIGIN); } catch (e) { }
    setTimeout(send, 500);
  })();
})();
