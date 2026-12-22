// 문의를 화면 이동 없이 보낸다. 실패하면 쓴 내용이 그대로 남는다.
(function () {
  var form = document.getElementById('form'), say = document.getElementById('say'), done = document.getElementById('done');
  if (!form || !window.fetch || !window.AbortController) return;
  var button = form.querySelector('button'), label = button.textContent, busy = false;

  // 같은 문의를 다시 눌러도 메일이 두 통 가지 않게 하는 표. 내용을 고치면 새로 만든다.
  function newToken() {
    var bytes = crypto.getRandomValues(new Uint8Array(16));
    form.elements.token.value = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  newToken();
  form.addEventListener('input', function () { if (!busy) newToken(); });

  function fail(message) {
    say.textContent = message + ' 쓰신 내용은 그대로 있습니다.';
    say.hidden = false;
    say.scrollIntoView({ block: 'nearest' });
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (busy) return;
    var body = new FormData(form), stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 80000);
    busy = true; button.disabled = true; button.textContent = '보내는 중입니다'; say.hidden = true;
    form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = true; });
    fetch(form.getAttribute('action'), { method: 'POST', body: body, headers: { Accept: 'application/json' }, signal: stop.signal })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data.ok !== true || !data.number) { fail(data.message || '보내지 못했습니다.'); return; }
        document.getElementById('number').textContent = data.number;
        form.reset(); newToken(); form.hidden = true; done.hidden = false; done.focus();
      })
      .catch(function () { fail('접수됐는지 확인하지 못했습니다. 다시 보내기를 눌러주세요. 이미 접수됐다면 두 번 가지 않습니다.'); })
      .finally(function () {
        clearTimeout(timer); busy = false; button.disabled = false; button.textContent = say.hidden ? label : '다시 보내기';
        form.querySelectorAll('input,textarea,select').forEach(function (el) { el.disabled = false; });
      });
  });
  document.getElementById('again').addEventListener('click', function () { done.hidden = true; form.hidden = false; form.elements.name.focus(); });
})();

// 꾸러미 담기. 채소, 식구 수, 곡식, 보내는 날을 고르면 3D 상자에 담기고 주문 양식에 적힌다. 3D가 없어도 쓸 수 있다.
(function () {
  var ROOM = [6, 9], DAYS = ['화요일', '금요일'];   // 꾸러미마다 담는 가짓수. 바꾸면 src/scene.src.js 의 상자 칸도 고친다.
  var root = document.documentElement, $ = function (id) { return document.getElementById(id); };
  var message = document.querySelector('[name=message]'), scene = null, four = 0, day = 0, grain = [false, false], picks = [1, 7, 8, 2, 5, 3], filled = '';

  function item(n) { return document.querySelector('[data-photo="' + n + '"]'); }
  function open(n) { return item(n) && !item(n).classList.contains('out'); }
  function name(n) { return item(n) ? item(n).querySelector('h3').textContent : ''; }
  function won(box) { var t = box ? box.querySelector('.p').textContent : ''; return /^[\d,]+원$/.test(t) ? Number(t.replace(/[,원]/g, '')) : null; }
  function pack(i) { return document.querySelectorAll('#packs li')[i]; }
  function press(box, test) { box.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(test(Number(b.dataset.n)))); }); }
  function draw() {
    var prices = [won(pack(four))].concat([11, 12].filter(function (n, i) { return grain[i]; }).map(function (n) { return won(item(n)); }));
    press($('vegs'), function (n) { return picks.indexOf(n) >= 0; }); press($('four'), function (n) { return n === four; }); press($('grain'), function (n) { return grain[n]; }); press($('day'), function (n) { return n === day; });
    $('count').textContent = picks.length + ' / ' + ROOM[four];
    $('tip').textContent = picks.length < ROOM[four] ? '빈자리는 그날 좋은 채소로 채웁니다' : '다른 채소를 누르면 먼저 고른 것과 바뀝니다';
    $('sum').textContent = prices.indexOf(null) >= 0 ? '전화로 안내' : prices.reduce(function (a, b) { return a + b; }, 0).toLocaleString('ko-KR') + '원';
    if (scene) scene.set(picks.map(function (n) { return n - 1; }), four === 1, grain, day);
  }
  function button(box, n, text, pick, img) { var b = document.createElement('button'), i; b.type = 'button'; b.dataset.n = n; if (img) { i = document.createElement('img'); i.src = img; i.alt = ''; i.width = i.height = 160; b.appendChild(i); } b.appendChild(document.createElement('span')).textContent = text; b.addEventListener('click', function () { pick(n); draw(); }); box.appendChild(b); return b; }
  // 목록이 바뀐 뒤에도 부른다. 품절된 것은 고를 수 없다.
  window.refreshTable = function () {
    $('vegs').textContent = $('grain').textContent = '';
    for (var n = 1; n <= 10; n++) if (item(n)) button($('vegs'), n, name(n), function (k) { var at = picks.indexOf(k); if (at >= 0) picks.splice(at, 1); else { if (picks.length >= ROOM[four]) picks.shift(); picks.push(k); } }, 'pick-' + n + '.jpg').disabled = !open(n);
    [0, 1].forEach(function (i) { if (!item(11 + i)) { grain[i] = false; return; } if (!open(11 + i)) grain[i] = false; button($('grain'), i, name(11 + i), function () { grain[i] = !grain[i]; }).disabled = !open(11 + i); });
    picks = picks.filter(open); draw();
  };
  ['한 식구', '네 식구'].forEach(function (t, i) { button($('four'), i, t, function () { four = i; picks = picks.slice(0, ROOM[i]); }); });
  DAYS.forEach(function (t, i) { button($('day'), i, t, function () { day = i; }); });
  $('book').addEventListener('click', function () {
    var more = [0, 1].filter(function (i) { return grain[i]; }).map(function (i) { return name(11 + i); }).join(', ');
    var text = '꾸러미: ' + pack(four).querySelector('h3').textContent + '\n채소: ' + (picks.map(name).join(', ') || '알아서 담아 주세요') + (picks.length && picks.length < ROOM[four] ? ', 나머지는 알아서' : '') + '\n곡식: ' + (more || '없음') + '\n보내는 날: ' + DAYS[day] + '\n받는 주소: ';
    if (!message.value || message.value === filled) { message.value = filled = text; message.dispatchEvent(new Event('input', { bubbles: true })); }
    $('kind').value = '꾸러미 주문'; $('ask').scrollIntoView();
  });
  // 미리 채운 글에 받는 주소를 적지 않으면 보내지 않는다.
  function check() { message.setCustomValidity(/받는 주소:\s*$/.test(message.value) ? '받는 주소를 적어 주세요.' : ''); }
  message.addEventListener('input', check); message.form.addEventListener('reset', function () { setTimeout(check); });
  function flat() { scene = null; root.classList.remove('d3'); }
  $('pick').hidden = false; window.refreshTable();
  if (!root.classList.contains('d3')) return;
  var narrow = matchMedia('(max-width:1240px)');
  function load() {
    var names = []; for (var n = 1; n <= 10; n++) names.push(name(n));
    var font = document.fonts ? Promise.race([document.fonts.load('700 40px "Dongle"', '들녘상회햅쌀통밀화금' + names.join('')).catch(function () {}), new Promise(function (r) { setTimeout(r, 2500); })]) : null;
    Promise.all([import('./scene.js'), font]).then(function (all) { return all[0].start($('cv'), { still: matchMedia('(prefers-reduced-motion: reduce)').matches, onLost: flat, shop: '들녘상회', names: names, low: function () { return narrow.matches; } }); }).then(function (s) { scene = s; draw(); $('cv').classList.add('on'); }).catch(flat);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);
})();

// 엑셀 파일이나 구글 시트에 적은 채소와 소식을 보여준다. 읽지 못하면 index.html 에 적힌 내용이 그대로 남는다.
(function () {
  if (!window.fetch) return;
  var last = '';
  // 시트에 적힌 글은 태그로 해석하지 않고 글자로만 넣는다.
  function add(parent, tag, text, name) {
    var el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    parent.appendChild(el);
    return el;
  }
  function drawMenu(items) {
    var box = { '꾸러미': document.getElementById('packs'), '곡식': document.getElementById('grains') }, veg = document.getElementById('veg');
    box['꾸러미'].textContent = box['곡식'].textContent = veg.textContent = '';
    items.forEach(function (item) {
      var price = item.soldout ? '이번 주 없음' : /^[\d,]+$/.test(item.price) ? Number(item.price.replace(/,/g, '')).toLocaleString('ko-KR') + '원' : item.price;
      var one = add(box[item.group] || veg, 'li'), img; if (item.soldout) one.className = 'out';
      if (item.photo) { one.dataset.photo = item.photo; img = add(one, 'img'); img.alt = ''; img.width = 900; img.height = 675; img.loading = 'lazy'; img.onerror = function () { img.remove(); }; img.src = 'menu-' + item.photo + '.jpg'; }
      var text = add(one, 'div'); add(text, 'h3', item.name); if (!box[item.group] && item.group) add(text, 'em', item.group); add(text, 'p', item.text); if (price) add(text, 'b', price, 'p');
    });
    window.refreshTable();
  }
  function drawNews(items) {
    var section = document.getElementById('news'), box = section.querySelector('.two > div'), notice = document.getElementById('notice'), top = null;
    box.textContent = ''; section.hidden = !items.length;
    document.querySelector('header nav a[href="#news"]').hidden = !items.length;
    items.forEach(function (item) {
      var one = add(box, 'details'), head = add(one, 'summary', item.title);
      if (item.date) add(head, 'span', item.date);
      if (item.text) add(one, 'p', item.text);
      if (item.top && !top) top = { title: item.title, one: one };
    });
    notice.hidden = !top;
    if (top) { notice.textContent = top.title; notice.onclick = function () { top.one.open = true; }; }
  }
  function draw(data) {
    var now = JSON.stringify([data.menu, data.news]);
    if (now !== last) { last = now; if (data.menu) drawMenu(data.menu); if (data.news) drawNews(data.news); }
    return data;
  }
  function read(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(draw); }
  // 읽어 둔 내용을 먼저 보여준다. 구글 시트를 쓰고 1분이 지난 것이면 시트를 다시 읽는다.
  read('content.php').then(function (data) { if (data.more) return read('content.php?refresh=1'); }).catch(function () {});
})();
