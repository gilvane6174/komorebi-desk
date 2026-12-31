/*
 * こもれびデスク — 保存と検証（このブラウザの localStorage だけ。外部送信なし）
 * ・各画面（モジュール）は KD.mod({...}) で表と画面を登録する
 * ・読み込むファイルは型を確かめ、危険なキーや知らない値を捨ててから取り込む
 * ・「ロック」をオンにすると、保存データ自体をパスフレーズで暗号化（AES-GCM 256bit）
 */
(function (root) {
  'use strict';
  var C = root.Calc;
  var meta = root.document.querySelector('meta[name="komorebi-edition"]');
  var EDITION = meta && /^[a-z]{2,20}$/.test(meta.getAttribute('content')) ? meta.getAttribute('content') : 'full';
  // 開発用（src/index.html）だけ：?edition=salon のように版を切り替えて確認できる。配布ファイルでは使わない
  var DEV = root.KD_EDITIONS && EDITION === 'dev' ? root.KD_EDITIONS : null;
  if (DEV) { var q = /[?&]edition=([a-z]{2,20})/.exec(root.location.search); EDITION = q && DEV[q[1]] ? q[1] : 'full'; }
  else if (EDITION === 'dev') EDITION = 'full';
  var DEMO=/(?:^|[?&])demo=20(?:&|$)/.test(root.location.search||'');
  var KEY = DEMO?'komorebi-desk:demo-v3.2:'+EDITION:'komorebi-desk:v2:'+EDITION;
  // 公開サイト（GitHub Pages）で開いたときは「お試し」。記録はこのタブの中だけに置き、閉じると消える。
  // 前からこのブラウザに記録がある人と、ホーム画面のアイコンから開いた人は、今までどおり端末に保存する（会社の中のサーバーなど、ほかの場所に置いた場合も同じ）
  var WEB = root.location.protocol === 'https:' && (/\.github\.io$/.test(root.location.hostname || '') || (function () { var c = root.document.querySelector('link[rel=canonical]'); return !!c && !!root.location.origin && String(c.getAttribute('href')).indexOf(root.location.origin + '/') === 0; })());
  var TRIAL = WEB && !(function () { try { return !!root.localStorage.getItem(KEY) || root.navigator.standalone === true || !!(root.matchMedia && root.matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; } })();
  function box() { return TRIAL ? root.sessionStorage : root.localStorage; }
  function tryBox() { var b = box(); try { b.setItem('kd-test', '1'); b.removeItem('kd-test'); return true; } catch (e) { return !!(e && e.name === 'QuotaExceededError' && b && b.length); } }
  var MAX_IMPORT = 8 * 1024 * 1024;
  var BAD = Object.create(null); ['__proto__','constructor','prototype'].forEach(function(k){ BAD[k]=1; });

  // ---- モジュール登録 ----
  var KD = { edition: EDITION, mods: [], defs: {}, modDefaults: {}, devNet: DEV ? !!DEV[EDITION].net : null };
  KD.mod = function (m) {
    if (DEV && !m.core && DEV[EDITION].mods.indexOf(m.id) < 0) return;
    KD.mods.push(m);
    Object.keys(m.collections || {}).forEach(function (k) { m.collections[k].mod = m.id; KD.defs[k] = m.collections[k]; });
    if (m.defaults) KD.modDefaults[m.id] = m.defaults;
    KD.mods.sort(function (a, b) { return (a.order || 50) - (b.order || 50); });
  };
  KD.has = function (id) { return KD.mods.some(function (m) { return m.id === id; }); };
  root.KD = KD;

  var CORE_DEFAULTS = {
    navRank:'', homeGroup:'all', tableMode: 'list', navUsage: '', navPins: '', updateCount: 0, ownerName: 'オーナー', fontScale: 100, theme: 'auto', color: 'green', tips: true, tipsSeen: '', aiReviewed: '', contrast: false, reduceMotion: false, easyMode: false, kanaMode: false, sampleTouched: true, // 見本を見ている間に、自分で足したり直したりしたか（古い保存では分からないので、はじめは「あり」）
    backupRemindDays: 30, autoLockMin: 15, homeNotice: '', archiveNote: '', lockNoticeOff: false, vatPlan: '', vatAsked: false
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rand(n) { var a = new Uint8Array(n); root.crypto.getRandomValues(a); return a; }
  function uid() { return Array.prototype.map.call(rand(8), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  var OWNER_NAMES = { user: 'わたし', facility: '事業所', staff: '支援者', salon: 'サロン', shop: 'お店' };
  function defaults() { var s = clone(CORE_DEFAULTS); s.ownerName = OWNER_NAMES[EDITION] || s.ownerName; if(EDITION==='user'){s.fontScale=120;s.easyMode=true;} s.mod = clone(KD.modDefaults); return s; }

  // ---- 値の検証 ----
  function cleanValue(f, v) {
    switch (f.type) {
      case 'check': return v === true || v === 'true';
      case 'number': case 'yen': case 'pct':
        if (v === '' || v === null || v === undefined) return '';
        var n = Number(v); return isFinite(n) ? Math.max(-1e12, Math.min(1e12, n)) : '';
      case 'date': var d = String(v); var dt = new Date(d + 'T00:00:00Z'); return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(dt) && dt.toISOString().slice(0,10) === d ? d : '';
      case 'month': return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(v)) ? String(v) : '';
      case 'time': return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(v)) ? String(v) : '';
      case 'image': return typeof v==='string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length<=120000 ? v : '';
      case 'url': return /^https:\/\/[^\s"'<>]{1,2000}$/i.test(String(v)) ? String(v) : '';
      case 'select': if (v === null || v === undefined) return ''; if (f.free) return String(v).slice(0, 200); if (f.rate && /^\d{1,2}(\.\d{1,2})?$/.test(String(v))) return String(Number(v)); return f.options && f.options.indexOf(String(v)) >= 0 ? String(v) : '';
      default: return v === null || v === undefined ? '' : String(v).slice(0, 5000);
    }
  }
  // 段取りの構造化文字列はJSONとしての妥当性だけでなく用途別の型も確認する。
  function validateDeskRow(def, row) {
    if (!def.fields.some(function(f){return f.k==='template';}) || !def.fields.some(function(f){return f.k==='links';})) return;
    ['details','lines','links','checks'].forEach(function(k){
      var raw=row&&row[k]; if(raw===undefined||raw===null||raw==='')return;
      if(typeof raw!=='string'||raw.length>5000)throw new Error('段取りの'+k+'は5000文字以内のJSONにしてください。');
      var v;try{v=JSON.parse(raw);}catch(e){throw new Error('段取りの'+k+'のJSONが不正です。');}
      validateSizes(v,0);
      var ok;
      if(k==='details')ok=v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length<=100&&Object.keys(v).every(function(x){return /^f[0-9]{1,3}$/.test(x)&&typeof v[x]==='string';});
      else if(k==='checks')ok=Array.isArray(v)&&v.length<=100&&v.every(function(x){return typeof x==='boolean';});
      else if(k==='links')ok=Array.isArray(v)&&v.length<=100&&v.every(function(x){return x&&typeof x==='object'&&!Array.isArray(x)&&/^[0-9a-f]{1,32}$/.test(x.id)&&Number.isSafeInteger(Number(x.rev))&&Number(x.rev)>=0;});
      else ok=Array.isArray(v)&&v.length<=100&&v.every(function(x){return x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length<=12&&Object.keys(x).every(function(y){return ['label','kind','expected','actual','unit','confirm'].indexOf(y)>=0&&(typeof x[y]==='string'||typeof x[y]==='number'&&isFinite(x[y]));});});
      if(!ok)throw new Error('段取りの'+k+'の型または件数が不正です。取り込み・保存を中止しました。');
    });
  }
  // 復元のとき、そのまま戻せなかった値を数える（値そのものは残さない。項目名と件数だけ）
  var loss = null;
  function lose(name, n) { if (loss) loss[name] = (loss[name] || 0) + (n || 1); }
  function sameValue(f, v, out) {
    if (v === null || v === undefined || v === '') return true;
    if (f.type === 'check') return v === true || v === false || v === 'true' || v === 'false';
    if (['number', 'yen', 'pct'].indexOf(f.type) >= 0 || (f.rate && out !== '')) return Number(v) === Number(out) && out !== '';
    return typeof v !== 'object' && String(v) === out;
  }
  function cleanRow(def, row) {
    validateDeskRow(def,row);
    if (loss && row) {
      var known = { _id: 1 }; def.fields.forEach(function (f) { known[f.k] = 1; if (!sameValue(f, row[f.k], cleanValue(f, row[f.k]))) lose(def.title + '：' + f.label); });
      Object.keys(row).forEach(function (k) { if (!known[k] && row[k] !== '' && row[k] !== null && row[k] !== undefined && row[k] !== false) lose(def.title + '：この版にない項目'); });
    }
    var out = { _id: row && typeof row._id === 'string' && /^[0-9a-f]{1,32}$/.test(row._id) ? row._id : uid() };
    def.fields.forEach(function (f) { if (!BAD[f.k]) out[f.k] = cleanValue(f, row ? row[f.k] : ''); });
    return out;
  }
  // この版で使わない表（他の版のデータ）は、平らな値だけにして保持する（版をまたいでも消えない）
  function cleanExtraRows(rows) {
    if (!Array.isArray(rows)) return []; if (rows.length > 5000) throw new Error('1表5000件の上限を超えています。取り込みを中止しました。');
    return rows.slice(0, 5000).filter(function (r) { return r && typeof r === 'object' && !Array.isArray(r); }).map(function (r) {
      var o = {};
      Object.keys(r).forEach(function (k, i) {
        var v = r[k];
        if (i >= 60 || BAD[k] || !/^[A-Za-z0-9_]{1,40}$/.test(k) || (v !== null && typeof v === 'object')) { lose('ほかの版の表：保てない項目'); return; }
        if (typeof v === 'string') o[k] = v.length <= IMG_MAX && IMG.test(v) ? v : v.slice(0, 5000);
        else if (typeof v === 'number' && isFinite(v)) o[k] = v;
        else if (typeof v === 'boolean') o[k] = v;
      });
      return o;
    });
  }
  function cleanByShape(base, v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return base;
    Object.keys(base).forEach(function (k) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype' || !Object.prototype.hasOwnProperty.call(v, k)) return;
      var b = base[k], x = v[k];
      if (b && typeof b === 'object' && !Array.isArray(b)) base[k] = cleanByShape(b, x);
      else if (Array.isArray(b)) { if (Array.isArray(x)) base[k] = x.slice(0, 20).map(Number).filter(isFinite); }
      else if (typeof b === 'number') { var n = Number(x); if (isFinite(n)) base[k] = n; else lose('設定：数字の形が合わない項目'); }
      else if (typeof b === 'boolean') base[k] = !!x;
      else { var t = String(x === null || x === undefined ? '' : x); if (t.length > 5000) lose('設定：長すぎて短くなる文'); base[k] = t.slice(0, 5000); }
    });
    return base;
  }
  function cleanRates(r) {
    if (!r || typeof r !== 'object' || !r.values || typeof r.values !== 'object') return null;
    var vals = {};
    Object.keys(C.RATE_LIMITS).forEach(function (k) {
      var n = Number(r.values[k]), lim = C.RATE_LIMITS[k];
      if (isFinite(n) && n >= lim[0] && n <= lim[1]) vals[k] = n;
    });
    if (!Object.keys(vals).length) return null;
    var src = Array.isArray(r.sources) ? r.sources.slice(0, 20).filter(function (s) { return s && C.isOfficialUrl(s.url); })
      .map(function (s) { return { title: String(s.title || s.url).slice(0, 120), url: String(s.url) }; }) : [];
    var limit = C.addDays(C.today(), 1), real = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && C.addDays(String(s), 0) === String(s) && String(s) <= limit; }, day = { test: real }, dates = {}; Object.keys(vals).forEach(function (k) { var d = String((r.dates || {})[k] || r.checkedAt || ''); if (day.test(d)) dates[k] = d; });
    return { dates: dates, label: String(r.label || '更新した値').slice(0, 120), checkedAt: real(r.checkedAt) ? String(r.checkedAt) : '', values: vals, sources: src };
  }
  function isDate(s) { return /^\d{4}-\d{2}-\d{2}(T[0-9:.Z+-]{0,20})?$/.test(String(s || '')); }
  // 写真（縮めた画像）だけは12万文字まで。ほかの文字は5000文字まで
  var IMG = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/, IMG_MAX = 120000;
  function validateSizes(o, depth) {
    if(depth>12) throw new Error('データの階層が深すぎます。');
    if(typeof o==='string' && o.length>5000 && !(o.length<=IMG_MAX && IMG.test(o))) throw new Error('5000文字を超える項目があります。データを切り捨てず取り込みを中止しました。');
    if(o && typeof o==='object') { var keys=Object.keys(o); if(keys.length>5000) throw new Error('データ件数が上限を超えています。'); keys.forEach(function(k){if(BAD[k])throw new Error('危険なキーが含まれています。');validateSizes(o[k],depth+1);}); }
  }
  function cleanState(raw) {
    // 前の版で入れた長すぎる設定の文（印刷の文など）で、全部の記録が開けなくなるのを防ぐ
    var mods = raw && raw.settings && raw.settings.mod;
    if (mods && typeof mods === 'object') Object.keys(mods).forEach(function (m) { var o = mods[m]; if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { if (typeof o[k] === 'string' && o[k].length > 5000) { lose('設定：長すぎて短くなる文'); o[k] = o[k].slice(0, 5000); } }); });
    validateSizes(raw,0);
    if (!raw || typeof raw !== 'object' || raw.app !== 'komorebi-desk' || (raw.version !== 1 && raw.version !== 2)) throw new Error('こもれびデスクのバックアップファイルではありません。');
    var st = emptyShell();
    st.sample = !!raw.sample; st.started = raw.version === 1 ? true : !!raw.started; st.introSeen = raw.version === 1 ? true : !!raw.introSeen;
    ['createdAt', 'lastBackupAt', 'remindedAt'].forEach(function (k) { if (isDate(raw[k])) st[k] = String(raw[k]); });
    var rs = raw.settings || {};
    st.settings = cleanByShape(defaults(), rs);
    if (rs.mod && typeof rs.mod === 'object') Object.keys(rs.mod).forEach(function(k){if(!BAD[k] && /^[a-z]{2,20}$/.test(k) && !KD.modDefaults[k] && rs.mod[k] && typeof rs.mod[k] === 'object' && !Array.isArray(rs.mod[k])) st.settings.mod[k]=JSON.parse(JSON.stringify(rs.mod[k]));});
    if (raw.version === 1 && rs) { // 旧版（v1）の設定を引き継ぐ
      if (rs.pension && st.settings.mod.pension) st.settings.mod.pension = cleanByShape(st.settings.mod.pension, rs.pension);
      if (rs.tax && st.settings.mod.tax) st.settings.mod.tax = cleanByShape(st.settings.mod.tax, rs.tax);
    }
    // 前の版は、使い始めた年が年分に残り続けた。1回だけ「自動」に戻す
    if (KD.modDefaults.tax && !(rs.mod && rs.mod.tax && rs.mod.tax.yearAuto === true)) st.settings.mod.tax.year = 0;
    st.rates = cleanRates(raw.rates); st.trail = cleanTrail(raw.trail);
    if (loss && raw.rates && raw.rates.values && typeof raw.rates.values === 'object') Object.keys(raw.rates.values).forEach(function (k) { if (!st.rates || st.rates.values[k] !== Number(raw.rates.values[k])) lose('制度の金額：使えない値'); });
    var cols = raw.collections && typeof raw.collections === 'object' ? raw.collections : {};
    var extra = raw.extra && typeof raw.extra === 'object' ? raw.extra : {};
    Object.keys(KD.defs).forEach(function (k) {
      var rows = Array.isArray(cols[k]) ? cols[k] : Array.isArray(extra[k]) ? extra[k] : [];
      if (rows.length > 5000) throw new Error('1表5000件の上限を超えています。取り込みを中止しました。');
      st.collections[k] = rows.slice(0, 5000).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) { return cleanRow(KD.defs[k], r); });
    });
    [cols, extra].forEach(function (src) {
      Object.keys(src).slice(0, 200).forEach(function (k) {
        if (KD.defs[k]) return; if (BAD[k] || !/^[A-Za-z0-9_]{1,40}$/.test(k)) { lose('名前の形が合わない表'); return; }
        st.extra[k] = cleanExtraRows(src[k]);
      });
    });
    [st.collections,st.extra].forEach(function(cols){Object.keys(cols).forEach(function(k){var seen=Object.create(null);cols[k].forEach(function(r){if(!r._id)return;if(seen[r._id])throw new Error('同じ表に重複するIDがあります。取り込みを中止しました。');seen[r._id]=true;});});});
    return st;
  }

  // ---- サンプル（架空データを毎回ランダムに作る） ----
  function rng(seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function sampleHelpers(r) {
    var t = C.today();
    var H = {
      r: r, today: t,
      int: function (a, b) { return a + Math.floor(r() * (b - a + 1)); },
      pick: function (arr) { return arr[Math.floor(r() * arr.length)]; },
      chance: function (p) { return r() < p; },
      day: function (off) { return C.addDays(t, off); },
      month: function (off) { return C.addMonths(t.slice(0, 8) + '01', off).slice(0, 7); },
      dom: function (n, off) { var m = H.month(off || 0); return m + '-' + C.pad(Math.min(n, C.daysInMonth(m))); },
      id: function (p, n, w) { return p + ('000' + n).slice(-(w || 3)); },
      round: function (n, u) { return Math.round(n / (u || 100)) * (u || 100); },
      hm: function (h, m) { return C.pad(h) + ':' + C.pad(m); },
      weekday: function (d) { return new Date(d + 'T00:00:00').getDay(); }
    };
    return H;
  }
  function emptyShell() {
    var cols = {};
    Object.keys(KD.defs).forEach(function (k) { cols[k] = []; });
    return { app: 'komorebi-desk', version: 2, edition: EDITION, sample: false, started: false, introSeen: false, createdAt: new Date().toISOString(), lastBackupAt: '', remindedAt: '', settings: defaults(), rates: null, trail: [], collections: cols, extra: {} };
  }
  function sampleState() {
    var st = emptyShell(), H = sampleHelpers(rng(rand(4).reduce(function (a, b) { return a * 256 + b; }, 0)));
    st.sample = true; st.settings.sampleTouched = false;
    st.settings.homeNotice = 'いま表示しているのは、ランダムに作った完全架空のサンプルです。人物・会社・記録は実在の利用者の個人情報ではありません。「サンプルを消して始める」で自分の記録を始められます。';
    KD.mods.forEach(function (m) {
      if (!m.sample) return;
      var out = {};
      try { out = m.sample(H, st) || {}; } catch (e) { if (root.console) root.console.error(m.id, e); }
      Object.keys(out).forEach(function (k) { if (KD.defs[k]) st.collections[k] = out[k].slice(0, 5000).map(function (r) { return cleanRow(KD.defs[k], r); }); });
    });
    if(KD.enrichSample){var extra=KD.enrichSample(H,st)||{};Object.keys(extra).forEach(function(k){if(KD.defs[k])st.collections[k]=extra[k].slice(0,5000).map(function(r){return cleanRow(KD.defs[k],r);});});}
    if (KD.finishSample) { try { KD.finishSample(H, st); Object.keys(st.collections).forEach(function (k) { if (KD.defs[k]) st.collections[k] = st.collections[k].map(function (r) { return cleanRow(KD.defs[k], r); }); }); } catch (e) { if (root.console) root.console.error('samples', e); } }
    if(DEMO)st.introSeen=true;
    return st;
  }

  // ---- 暗号化（ロック・暗号化バックアップ共通） ----
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return root.btoa(s); }
  function unb64(str) { var s = root.atob(String(str || '')), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function cryptoOK() { return !!(root.crypto && root.crypto.subtle && root.TextEncoder); }
  // 新しく鍵を作るときの反復回数（OWASPの目安）。前の版の31万回で作った保存やファイルも、書かれた回数で開ける
  var KDF_ITER = 600000;
  function deriveKey(pass, salt, iter) {
    return root.crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']).then(function (k) {
      return root.crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function encryptWith(key, salt, iter, text, format) {
    var iv = rand(12);
    return root.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text)).then(function (ct) {
      return JSON.stringify({ format: format, kdf: 'PBKDF2-SHA256', iter: iter, salt: b64(salt), iv: b64(iv), data: b64(ct) });
    });
  }
  function parseEnvelope(text, format) {
    var o = JSON.parse(text);
    if (!o || o.format !== format) throw new Error('暗号化ファイルの形式が違います。');
    var iter=Number(o.iter); if(!Number.isInteger(iter)||iter<100000||iter>2000000) throw new Error('暗号化の反復回数が不正です。');
    return { iter: iter, salt: unb64(o.salt), iv: unb64(o.iv), data: unb64(o.data) };
  }
  function decryptEnvelope(env, key) {
    return root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: env.iv }, key, env.data).then(function (pt) { return new TextDecoder().decode(pt); });
  }

  // ---- 状態 ----
  var saving = false, lastStored = null, conflict = false, recoveryRaw = '', pendingSave = Promise.resolve(), state = null, listeners = [], session = null, writeSeq = 0, saveError = false; reportStatus();
  function reportStatus(){var el=root.document.getElementById && root.document.getElementById('save-status');if(el){el.textContent=saveError?(conflict?'別タブの変更あり・保存停止。バックアップ後に開き直してください。':'保存できません。バックアップを保存してください。'):(saving?'保存中…':TRIAL?'お試し中':'端末内に保存');el.className=saveError?'warn small':'muted small';}try{if(root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('komorebi-save',{detail:{error:saveError,conflict:conflict}}));}catch(e){}}
  var STORE_LIMIT = 5000000, ROW_LIMIT = 5000;
  function usage() {
    var raw = lastStored || rawStored() || '', tables = Object.keys(KD.defs).map(function (k) { return { key: k, title: KD.defs[k].title, n: rows(k).length }; }).filter(function (t) { return t.n; }).sort(function (a, b) { return b.n - a.n; });
    var top = tables[0] ? tables[0].n : 0, ratio = raw.length / STORE_LIMIT, rowRatio = top / ROW_LIMIT;
    return { chars: raw.length, limit: STORE_LIMIT, ratio: ratio, rowLimit: ROW_LIMIT, rowRatio: rowRatio, tables: tables, level: Math.max(ratio, rowRatio) >= 0.9 ? 'danger' : Math.max(ratio, rowRatio) >= 0.7 ? 'warn' : 'ok' };
  }
  // 外してよいのは「日付」の列がある日々の記録だけ。お客様・受講者・回数券・固定資産・固定費などの台帳は対象にしない
  function dateField(k) { return (KD.defs[k].fields || []).some(function (x) { return x.k === 'date' && x.type === 'date'; }) ? 'date' : ''; }
  // 足し引きで今の残りを出す表は、古い行を外す代わりに「繰越」の行へまとめる（残高・在庫は変わらない）。
  // 前回の日付から次の期限を出す表は、それぞれのいちばん新しい記録を残す
  function group(list, key) { var m = Object.create(null); list.forEach(function (r) { var k = key(r); (m[k] = m[k] || []).push(r); }); return m; }
  function total(list, plus, minus) { return list.reduce(function (a, r) { return a + C.num(r[plus]) - C.num(r[minus]); }, 0); }
  var MOVE = { '入荷': 1, '販売': -1, '廃棄': -1, '調整': 1, '繰越': 1 };
  function movesNet(list) { return list.reduce(function (a, r) { return a + (MOVE[r.kind] || 0) * C.num(r.qty); }, 0); }
  function minDay(a, b) { return a < b ? a : b; }
  var CARRY = {
    // 年末の棚卸に使うので、商品ごと・年ごとに1行
    moves: { key: function (r) { return (r.code || '') + '\n' + r.date.slice(0, 4); }, row: function (l, last) { return { date: minDay(l[0].date.slice(0, 4) + '-12-31', last), code: l[0].code, kind: '繰越', qty: movesNet(l), memo: l.length + '件をまとめた' }; },
      left: function (l, day) { var m = group(l.filter(function (r) { return !day || !r.date || r.date <= day; }), function (r) { return r.code || ''; }), o = {}; Object.keys(m).sort().forEach(function (k) { var n = movesNet(m[k]); if (n) o[k] = n; }); return o; } },
    custodyMoney: { key: function (r) { return r.person || ''; }, row: function (l, last) { var n = total(l, 'income', 'expense'); return { date: last, person: l[0].person, kind: '繰越', item: last + 'までの残高', income: n > 0 ? n : 0, expense: n < 0 ? -n : 0, memo: l.length + '件をまとめた' }; },
      left: function (l) { var m = group(l, function (r) { return r.person || ''; }), o = {}; Object.keys(m).sort().forEach(function (k) { o[k] = total(m[k], 'income', 'expense'); }); return o; } },
    myPocket: { key: function () { return ''; }, row: function (l, last) { var n = total(l, 'inAmt', 'outAmt'); return { date: last, item: KD.edition === 'user' ? 'まえからの のこり' : '繰越（' + l.length + '件をまとめた）', inAmt: n > 0 ? n : 0, outAmt: n < 0 ? -n : 0 }; }, left: function (l) { return [total(l, 'inAmt', 'outAmt')]; } },
    facilityMonitors: { key: function (r) { return r.person || ''; }, keepLast: true, left: function (l) { return lastDays(l, 'person'); } },
    facilityTrainings: { key: function (r) { return r.kind || ''; }, keepLast: true, left: function (l) { return lastDays(l, 'kind'); } }
  };
  function lastDays(l, k) { var o = {}; l.forEach(function (r) { if (r.date && (!o[r[k]] || r.date > o[r[k]])) o[r[k]] = r.date; }); return Object.keys(o).sort().map(function (x) { return x + o[x]; }); }
  function carryPlan(k, cut) {
    var c = CARRY[k], last = C.addDays(cut, -1), m = group(rows(k).filter(function (r) { return /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && r.date < cut; }), c.key), ids = [], add = [];
    if (c.keepLast) { // 全部の行の中で、いちばん新しい1件は必ず残す
      var newest = Object.create(null); rows(k).forEach(function (r) { var g = c.key(r); if (r.date && (!newest[g] || r.date >= newest[g].date)) newest[g] = r; });
      Object.keys(m).forEach(function (g) { m[g].forEach(function (r) { if (newest[g] !== r) ids.push(r._id); }); });
    } else Object.keys(m).forEach(function (g) { var l = m[g]; if (l.length < 2) return; l.forEach(function (r) { ids.push(r._id); }); add.push(c.row(l, last)); });
    return { ids: ids, add: add };
  }
  // まだ気にかける期限の欄。終わった記録、休んでいる記録、見返すための写しは数えない（ホームの「今日やること」と検索の「期限超過」が同じ決まりを使う）
  var FINISHED = {};
  '完了,提出済,入金済,取消,納品済,発送済,今回は不要,休止,休止中,キャンセル,無断キャンセル,来店,出席,欠席,振替済,話した,反映済,退所,公開,対象外,解決,その場で終了'.split(',').forEach(function (x) { FINISHED[x] = 1; });
  function finished(k, r) { return k === 'deskRevisions' || !!(r.done || FINISHED[r.status] || FINISHED[r.stage]) || k === 'lessonFees' && C.num(r.amount) > 0 && C.num(r.paid) >= C.num(r.amount); }
  function dueFields(k, r) {
    if (finished(k, r) || k === 'invoices' && r.doc === '見積書') return []; // 見積書は、支払いを待つものではない
    return KD.defs[k].fields.filter(function (f) { return f.type === 'date' && ['due', 'deadline', 'payDue'].indexOf(f.k) >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(r[f.k] || '') && !(k === 'contracts' && (f.k === 'deadline' ? r.received : f.k === 'payDue' && r.paidOn)); });
  }
  var OPEN_STATUS = { '下書き': 1, '送付済': 1, '予約': 1, '予定': 1, '振替待ち': 1, '受付': 1, '制作中': 1, '検品': 1, '作業中': 1, 'まだ': 1 };
  // 納期・期限・支払期日がこれから来るもの、未読のものも残す
  function isOpen(k, r) { return !!OPEN_STATUS[r.status] || k === 'transport' && !r.check || k === 'shiftPlan' && r.date >= C.addDays(C.today(), -45) || r.read === false || ['due', 'deadline', 'payDue'].some(function (f) { return r[f] && r[f] >= C.today(); }) || r.done === false && KD.defs[k].fields.some(function (f) { return f.k === 'done'; }); }
  function cutOf(x) { x = String(x); return /^\d{4}-\d{2}$/.test(x) ? x + '-01' : /^\d{4}$/.test(x) ? x + '-01-01' : ''; }
  function isOld(k, r, f, cut) { return /^\d{4}-\d{2}-\d{2}$/.test(r[f] || '') && r[f] < cut && !isOpen(k, r); }
  // お客様ごとの直近4回の来店は残す（来店の周期と、次の来店の目安が変わらないように）
  function recentVisits() {
    var by = Object.create(null), keep = Object.create(null); if (!KD.defs.reservations) return keep;
    rows('reservations').forEach(function (r) { if (r.cid && r.status === '来店' && r.date) (by[r.cid] = by[r.cid] || []).push(r); });
    Object.keys(by).forEach(function (c) { by[c].sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 4).forEach(function (r) { keep[r._id] = 1; }); }); return keep;
  }
  // 指定した月（または年）より前の日付の記録。ids は書き出したファイルとの照合に使う
  function archivePlan(x) {
    var cut = cutOf(x), out = [], visits; if (!cut) return out; visits = recentVisits();
    Object.keys(KD.defs).forEach(function (k) { var f = dateField(k); if (!f) return; if (CARRY[k]) { var y = carryPlan(k, cut); if (y.ids.length > y.add.length) out.push({ key: k, title: KD.defs[k].title, field: f, n: y.ids.length, ids: y.ids, add: y.add }); return; } var list = rows(k).filter(function (r) { return isOld(k, r, f, cut) && !(k === 'reservations' && visits[r._id]); }); if (list.length) out.push({ key: k, title: KD.defs[k].title, field: f, n: list.length, ids: list.map(function (r) { return r._id; }) }); });
    return out;
  }
  // 書き出したファイル（読み込み・検証済みの状態）に、外す予定の記録が同じ内容で全部入っているか
  function archiveVerify(x, fileState) {
    var plan = archivePlan(x), missing = 0, checked = 0;
    plan.forEach(function (p) { var got = {}; ((fileState.collections || {})[p.key] || []).forEach(function (r) { got[r._id] = JSON.stringify(r); }); rows(p.key).forEach(function (r) { if (p.ids.indexOf(r._id) < 0) return; checked++; if (got[r._id] !== JSON.stringify(r)) missing++; }); });
    return { ok: checked > 0 && missing === 0, checked: checked, missing: missing };
  }
  // まとめる前とあとで、残高・在庫・いちばん新しい日付が同じかを確かめる（在庫は年末ごとにも）
  function sameLeft(k, before, after) {
    var days = [''], c = CARRY[k]; if (!c) return true;
    if (k === 'moves') before.forEach(function (r) { var d = String(r.date || '').slice(0, 4) + '-12-31'; if (/^\d{4}-12-31$/.test(d) && days.indexOf(d) < 0) days.push(d); });
    return days.every(function (d) { return JSON.stringify(c.left(before, d)) === JSON.stringify(c.left(after, d)); });
  }
  function archiveBefore(x, fileName) {
    var cut = cutOf(x), plan = archivePlan(x), total = 0; if (!cut) return 0; var snap = [];
    plan.forEach(function (p) { var gone = Object.create(null); p.ids.forEach(function (i) { gone[i] = 1; }); var keep = rows(p.key).filter(function (r) { return !gone[r._id]; }).concat((p.add || []).map(function (r) { return cleanRow(KD.defs[p.key], r); })); if (!sameLeft(p.key, rows(p.key), keep)) throw new Error('「' + p.title + '」は、まとめると残りの数が変わるため止めました。記録は何も変えていません。'); total += rows(p.key).length - keep.length; snap.push({ k: p.key, rows: JSON.stringify(rows(p.key)), keep: keep }); });
    snap.forEach(function (s) { state.collections[s.k] = s.keep; delete s.keep; }); // 全部の表を確かめてから、まとめて変える
    if (snap.length) { history.push({ multi: snap, note: state.settings.archiveNote, label: cut.slice(0, 7) + 'より前を外す（' + snap.length + '表）' }); if (history.length > 20) history.shift(); }
    if (total) { var note = cut.slice(0, 7) + 'より前の' + total + '件を' + C.ymd(new Date()) + 'に外した（保管ファイル：' + (fileName || '名前不明') + '）'; state.settings.archiveNote = (note + '\n' + String(state.settings.archiveNote || '')).split('\n').slice(0, 20).join('\n').slice(0, 1900); trail('', 'archive', total); changed(); }
    return total;
  }
  function rawStored() { try { return box().getItem(KEY); } catch (e) { return null; } }
  function isLocked() { var s = rawStored(); try { return !!(s && JSON.parse(s).format === 'komorebi-locked-v1'); } catch(e) { return false; } }
  function load() {
    if (isLocked()) return null; // ロック中は解除するまで読まない（上書きもしない）
    var s = rawStored(); lastStored = s;
    try { state = s ? cleanState(JSON.parse(s)) : sampleState(); }
    catch (e) { recoveryRaw = s; saveError = true; reportStatus(); state = emptyShell(); state.started = true; state.introSeen = true; }
    if (!s) save();
    return state;
  }
  function unlock(pass) {
    var env;
    try { env = parseEnvelope(rawStored(), 'komorebi-locked-v1'); } catch (e) { return Promise.reject(new Error('ロックされたデータを読めませんでした。')); }
    lastStored = rawStored();
    return deriveKey(pass, env.salt, env.iter).then(function (key) {
      return decryptEnvelope(env, key).then(function (text) { state = cleanState(JSON.parse(text)); session = { key: key, salt: env.salt, iter: env.iter }; return state; });
    }).catch(function () { throw new Error('パスフレーズが違うか、データが壊れています。'); });
  }
  function save() {
    if (!state || recoveryRaw) { if (recoveryRaw) saveError = true; reportStatus(); return false; }
    if (conflict || rawStored() !== lastStored) { conflict = true; saveError = true; reportStatus(); return false; }
    var text = JSON.stringify(state);
    if (session) {
      var my = ++writeSeq; saving = true; reportStatus();
      pendingSave = encryptWith(session.key, session.salt, session.iter, text, 'komorebi-locked-v1').then(function (enc) {
        if (my === writeSeq) { try { if (rawStored() !== lastStored) { conflict = true; saveError = true; reportStatus(); return; } box().setItem(KEY, enc); lastStored = enc; saveError = false; reportStatus(); } catch (e) { saveError = true; reportStatus(); } }
      });
      pendingSave = pendingSave.catch(function () { saveError = true; reportStatus(); }).finally(function(){if(my===writeSeq)saving=false;reportStatus();});
      return true;
    }
    try { box().setItem(KEY, text); lastStored = text; saveError = false; reportStatus(); return true; } catch (e) { saveError = true; reportStatus(); return false; }
  }
  // 解除中のパスフレーズ確認（保存に失敗していても、メモリ上の鍵で照合できる）
  function verifyPass(pass) {
    if (!session) return Promise.reject(new Error('ロックはオンではありません。'));
    var s0 = session;
    return encryptWith(s0.key, s0.salt, s0.iter, 'komorebi-check', 'komorebi-locked-v1').then(function (enc) {
      return deriveKey(pass || '', s0.salt, s0.iter).then(function (key) { return decryptEnvelope(parseEnvelope(enc, 'komorebi-locked-v1'), key); });
    }).then(function (t) { if (t !== 'komorebi-check') throw new Error('x'); return true; }, function () { throw new Error('パスフレーズが違います。'); });
  }
  function enableLock(pass) {
    if (!cryptoOK()) return Promise.reject(new Error('このブラウザでは暗号化が使えません。'));
    if (!pass || pass.length < 10) return Promise.reject(new Error('パスフレーズは10文字以上にしてください。'));
    var salt = rand(16), iter = KDF_ITER;
    return deriveKey(pass, salt, iter).then(function (key) {
      var before = session; session = { key: key, salt: salt, iter: iter }; save();
      return pendingSave.then(function () {
        if (!saveError) { trail('', 'lock'); return; }
        if (conflict) { session = before; throw new Error('暗号化したデータを保存できませんでした。ロックの状態は変えていません。バックアップを保存してください。'); }
        // 容量が足りずに失敗したら、ロックをかける前の状態に戻して保存し直す（途中の状態で保存が止まらないように）
        ++writeSeq; saving = false; session = before; save();
        return pendingSave.then(function () { throw new Error('保存容量が足りず、ロックできませんでした。記録は今までどおり保存しています。古い月の記録を保管ファイルへ移すと、ロックできることがあります。'); });
      });
    });
  }
  // 暗号化していない状態で保存できたときだけ、ロックを外したことにする
  function disableLock() { var before = session; ++writeSeq; saving = false; session = null; if (save()) { trail('', 'unlock'); return true; } session = before; return false; }
  function get() { return state; }
  function rows(k) { return (state.collections[k] = state.collections[k] || []); }
  function def(k) { return KD.defs[k]; }
  function settings() { return state.settings; }
  function modSettings(id) { return (state.settings.mod[id] = state.settings.mod[id] || clone(KD.modDefaults[id] || {})); }
  // ---- 元に戻す（直前の20操作まで。メモリの中だけに持ち、保存・送信はしない） ----
  var history = [];
  function remember(k, label) { history.push({ k: k, rows: JSON.stringify(rows(k)), label: label || '' }); if (history.length > 20) history.shift(); }
  function undo() { var hst = history.pop(); if (!hst) return ''; if (hst.multi) hst.multi.forEach(function (m) { state.collections[m.k] = JSON.parse(m.rows); }); else state.collections[hst.k] = JSON.parse(hst.rows); if (hst.note !== undefined) state.settings.archiveNote = hst.note; trail(hst.k || '', 'undo'); changed(); return hst.label || '変更'; }
  function canUndo() { return history.length > 0; }
  // ---- 変更の記録：いつ・どの表で・何をしたか。書いた中身と名前は残さない。同じ操作の続き（10分以内）は1行にまとめ、新しい300行まで ----
  var TRAIL_MAX = 300, TRAIL_ACTS = { add: 1, edit: 1, del: 1, batch: 1, undo: 1, archive: 1, restore: 1, backup: 1, lock: 1, unlock: 1, fresh: 1 };
  function cleanTrail(l) {
    return (Array.isArray(l) ? l : []).slice(-TRAIL_MAX).filter(function (x) { return x && typeof x === 'object' && isDate(x.t) && TRAIL_ACTS[x.a] === 1 && (x.k === '' || /^[A-Za-z0-9_]{1,40}$/.test(x.k) && !BAD[x.k]); })
      .map(function (x) { var n = Math.floor(Number(x.n)); return { t: String(x.t), k: String(x.k), a: x.a, n: n > 0 && n < 1e6 ? n : 1 }; });
  }
  function trail(k, act, n) {
    if (!state || state.sample) return; var l = state.trail, last = l[l.length - 1], now = Date.now(), gap = last ? now - Date.parse(last.t) : -1;
    if (last && last.k === k && last.a === act && gap >= 0 && gap < 600000) { last.n += n || 1; return; }
    l.push({ t: new Date(now).toISOString(), k: k, a: act, n: n || 1 }); if (l.length > TRAIL_MAX) l.splice(0, l.length - TRAIL_MAX);
  }
  function touch() { if (state.sample) state.settings.sampleTouched = true; }
  function changed() { save(); listeners.forEach(function (fn) { try { fn(); } catch (e) { if (root.console) root.console.error(e); } }); }
  function onChange(fn) { listeners.push(fn); }
  function addRow(k, values, silent) { var r = cleanRow(KD.defs[k], values || {}); if (rows(k).length >= 5000) throw new Error('1つの表は5,000件までです。設定の「保存容量」から、古い月の記録を保管ファイルへ移すと、続けて書けます。'); remember(k, '追加'); touch(); rows(k).push(r); state.started = true; trail(k, 'add'); if (silent) save(); else changed(); return r; }
  function addRows(k, list) { if (rows(k).length + list.length > 5000) throw new Error('1表の上限は5000件です。'); var prepared=list.map(function(v){return cleanRow(KD.defs[k],v);}); remember(k, 'まとめて追加'); touch(); prepared.forEach(function(v){rows(k).push(v);}); if (prepared.length) trail(k, 'add', prepared.length); changed(); }
  function updateRow(k, id, field, value) {
    var f = KD.defs[k].fields.filter(function (x) { return x.k === field; })[0], r = rows(k).filter(function (x) { return x._id === id; })[0];
    if (!f || !r) return;
    var candidate=Object.assign({},r);candidate[field]=value;validateDeskRow(KD.defs[k],candidate);
    var nv = cleanValue(f, value); if (r[field] === nv) return; remember(k, '編集'); touch();
    r[field] = nv; state.started = true; trail(k, 'edit'); save();
  }
  function setRow(k, id, values) {
    var r = rows(k).filter(function (x) { return x._id === id; })[0];
    if (!r) return;
    validateDeskRow(KD.defs[k],Object.assign({},r,values));
    remember(k, '編集'); touch();
    KD.defs[k].fields.forEach(function (f) { if (f.k in values) r[f.k] = cleanValue(f, values[f.k]); });
    trail(k, 'edit'); changed();
  }
  // 複数の表をまとめて入れ替える（シフト案の作成などで使う。直前の状態は「元に戻す」で戻せる）
  function commitBatch(changes, label) {
    var keys=Object.keys(changes),prepared={},snap=[];
    keys.forEach(function(k){if(!KD.defs[k]||!Array.isArray(changes[k]))throw new Error('Unknown collection');if(changes[k].length>5000)throw new Error('1表5000件の上限です。関連カードや過去版をバックアップしてください。');var ids=Object.create(null);prepared[k]=changes[k].map(function(row){var r=cleanRow(KD.defs[k],row);if(ids[r._id])throw new Error('同じIDが重複しています。保存を中止しました。');ids[r._id]=1;return r;});snap.push({k:k,rows:JSON.stringify(rows(k))});});
    touch();history.push({multi:snap,label:label||'まとめて保存'});if(history.length>20)history.shift();keys.forEach(function(k){state.collections[k]=prepared[k];});state.started=true;snap.forEach(function(s){if(s.rows!==JSON.stringify(rows(s.k)))trail(s.k,'batch');});changed();
  }
  function deleteRow(k, id) { var l = rows(k), i = l.findIndex(function (x) { return x._id === id; }); if (i >= 0) { remember(k, '削除'); l.splice(i, 1); trail(k, 'del'); changed(); } }
  // 設定を名前で書く。プログラムの土台に触れる3つの名前は書かない。途中の入れ物は、自分が持っているものだけをたどる
  function setSetting(path, value) {
    var s = state.settings, p = path.split('.'), last = p.pop();
    for (var i = 0; i < p.length; i++) {
      var k = p[i]; if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      if (!Object.prototype.hasOwnProperty.call(s, k) || !s[k] || typeof s[k] !== 'object') s[k] = {};
      s = s[k];
    }
    if (last === '__proto__' || last === 'constructor' || last === 'prototype') return;
    s[last] = value; save();
  }
  // 開いた回数など、記録ではない細かな値。すぐには書かず、次に記録を保存するときに一緒に残す（見るだけで別のタブの保存を止めない）
  function setLater(k, value) { if (k in CORE_DEFAULTS) state.settings[k] = value; }
  // ロックをかけたときの保存量の見込み（暗号化で文字数が増える）
  function lockRatio() { var raw = JSON.stringify(state); return cryptoOK() ? (new TextEncoder().encode(raw).length * 4 / 3 + 300) / STORE_LIMIT : 0; }
  // 「説明を見た」「お知らせを出した」の印だけは、記録とは別の小さな場所に書く（見るだけで、別のタブの保存を止めない）
  function mark(k, v) { try { if (v === undefined) return box().getItem(KEY + ':' + k) || ''; box().setItem(KEY + ':' + k, v); } catch (e) { /* 印は残らなくてもよい */ } return ''; }
  function setMeta(k, v) { if (['lastBackupAt', 'remindedAt', 'started', 'sample', 'introSeen'].indexOf(k) >= 0) { state[k] = v; if (k === 'lastBackupAt' && v) trail('', 'backup'); save(); } }
  function rates() {
    var base = clone(C.DEFAULT_RATES), r = state.rates; base.dates = {}; Object.keys(base.values).forEach(function (k) { base.dates[k] = base.checkedAt; });
    if (r) { Object.keys(r.values).forEach(function (k) { base.values[k] = r.values[k]; base.dates[k] = (r.dates || {})[k] || r.checkedAt || ''; }); base.label = r.label; base.checkedAt = r.checkedAt; base.sources = r.sources; }
    return base;
  }
  function setRates(r) { state.rates = r ? cleanRates(r) : null; changed(); return !saveError; }

  // 全削除・サンプル（ロック状態と設定の見やすさは残す）
  function keepView(st) { ['fontScale', 'theme', 'color', 'tips', 'tipsSeen', 'aiReviewed', 'contrast', 'reduceMotion', 'easyMode', 'kanaMode', 'tableMode', 'navPins', 'autoLockMin', 'backupRemindDays', 'ownerName', 'vatPlan', 'vatAsked'].forEach(function (k) { st.settings[k] = state.settings[k]; }); return st; }
  function startFresh() { history = []; recoveryRaw = ''; var st = keepView(emptyShell()); st.started = true; st.introSeen = true; st.lastBackupAt = state.lastBackupAt; st.rates = state.rates; state = st; trail('', 'fresh'); changed(); }
  // 端末を渡す前などに、この版の保存を設定・呼び名・印まで全部消す（ほかの版と、書き出したファイルには触らない）
  function wipe() {
    try { var b = box(), l = []; for (var i = 0; i < b.length; i++) { var k = b.key(i); if (k === KEY || k.indexOf(KEY + ':') === 0) l.push(k); } l.forEach(function (k) { b.removeItem(k); }); if (b.getItem(KEY) !== null) return false; }
    catch (e) { return false; }
    history = []; session = null; saving = false; saveError = false; conflict = false; ++writeSeq; state = null; return true;
  }
  function resetSample() { history = []; recoveryRaw = ''; var st = keepView(sampleState()); st.started = true; st.introSeen = true; st.lastBackupAt = state.lastBackupAt; state = st; changed(); }

  // ---- バックアップ ----
  function backupText() { return JSON.stringify(state, null, 1); }
  function backupEncrypted(pass) {
    if (!cryptoOK()) return Promise.reject(new Error('このブラウザでは暗号化が使えません。'));
    if (!pass || pass.length < 10) return Promise.reject(new Error('パスフレーズは10文字以上にしてください。'));
    var salt = rand(16), iter = KDF_ITER;
    return deriveKey(pass, salt, iter).then(function (key) { return encryptWith(key, salt, iter, backupText(), 'komorebi-enc-v1'); });
  }
  // 復元の確認画面で「空になる項目」を知らせるための読み込み
  function inspectBackup(text, pass) { var got = Object.create(null); return readBackup(text, pass, got).then(function (st) { return { state: st, loss: got, edition: fileEdition }; }); }
  var fileEdition = '';
  function counted(raw, got) { fileEdition = raw && /^[a-z]{2,20}$/.test(raw.edition) ? raw.edition : ''; loss = got || null; try { return cleanState(raw); } finally { loss = null; } }
  function readBackup(text, pass, got) {
    if (typeof text !== 'string' || text.length > MAX_IMPORT * 2) return Promise.reject(new Error('ファイルが大きすぎます（16MBまで）。'));
    var parsed; try { parsed=JSON.parse(text); } catch(e) { return Promise.reject(new Error('JSONとして読めませんでした。')); }
    if (parsed && (parsed.format === 'komorebi-enc-v1' || parsed.format === 'komorebi-locked-v1')) {
      if (!cryptoOK()) return Promise.reject(new Error('このブラウザでは暗号化が使えません。'));
      var env;
      try { env = parseEnvelope(text, parsed.format); } catch (e) { return Promise.reject(e); }
      return deriveKey(pass || '', env.salt, env.iter).then(function (key) { return decryptEnvelope(env, key); })
        .then(function (t) { return counted(JSON.parse(t), got); }, function () { throw new Error('パスフレーズが違うか、ファイルが壊れています。'); });
    }
    try { return Promise.resolve(counted(JSON.parse(text), got)); } catch (e) { return Promise.reject(new Error(e instanceof SyntaxError ? 'JSONとして読めませんでした。' : e.message)); }
  }
  function replaceAll(st) { history = []; recoveryRaw = ''; st.started = true; st.introSeen = true; if (!st.trail) st.trail = []; state = st; trail('', 'restore'); changed(); }

  // 別のタブ・画面が同じ保存場所へ書いたら、その時点で保存を止めて知らせる（ほぼ同時の保存でも、負けた側の変更は画面に残り「書き出す」で救出できる）
  if(root.addEventListener) root.addEventListener('storage',function(e){if(e.key!==KEY||!state||(e.storageArea&&e.storageArea!==box()))return;if(e.newValue!==lastStored){conflict=true;saveError=true;reportStatus();}});
  if(root.addEventListener) root.addEventListener('beforeunload',function(e){if(saving || saveError || conflict){e.preventDefault();e.returnValue='保存中です';}});
  root.Store = {
    EDITION: EDITION, KEY: KEY, isDemo: function(){return DEMO;}, isTrial: function () { return TRIAL; }, webPage: function () { return WEB; }, recoveryText: function () { return recoveryRaw; }, rawText: rawStored, saving: function(){return saving;}, restoreLocked: function(st){lastStored=rawStored();conflict=false;session=null;recoveryRaw='';replaceAll(st);if(saveError)throw new Error('保存できませんでした。');}, flush: function () { save(); return pendingSave.then(function () { if (saveError) throw new Error('保存に失敗しました。反映済みと扱わず、現在の記録をバックアップしてください。'); }); }, load: load, get: get, rows: rows, def: def, settings: settings, modSettings: modSettings, onChange: onChange, changed: changed,
    commitBatch: commitBatch, undo: undo, canUndo: canUndo, addRow: addRow, addRows: addRows, updateRow: updateRow, setRow: setRow, deleteRow: deleteRow, setSetting: setSetting, setLater: setLater, mark: mark, tryBox: tryBox, wipe: wipe, lockRatio: lockRatio, setMeta: setMeta,
    rates: rates, setRates: setRates, cleanRates: cleanRates, startFresh: startFresh, resetSample: resetSample, finished: finished, dueFields: dueFields,
    backupText: backupText, backupEncrypted: backupEncrypted, readBackup: readBackup, inspectBackup: inspectBackup, replaceAll: replaceAll, cleanState: cleanState,
    cryptoOK: cryptoOK, isLocked: isLocked, unlock: unlock, enableLock: enableLock, disableLock: disableLock,
    verifyPass: verifyPass, usage: usage, archivePlan: archivePlan, archiveVerify: archiveVerify, archiveBefore: archiveBefore, lockOn: function () { return !!session; }, saveFailed: function () { return saveError; }, conflict: function () { return conflict; }
  };
})(this);
