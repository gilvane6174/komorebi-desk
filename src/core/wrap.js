/*
 * こもれびデスク — 日本語の折り返し
 * 文を「ことばの切れ目」で分け、その間でだけ折り返せるようにする（どのブラウザでも「リポジ／トリ」のように割れない）。
 * 画面と、紹介ページ・導入ガイドの組み立て（tools/build.cjs）で同じものを使う。文字は足さない（<wbr>だけ）。
 */
(function (root) {
  'use strict';
  var seg = null; try { seg = new Intl.Segmenter('ja', { granularity: 'word' }); } catch (e) { /* 古いブラウザでは、ふつうの折り返しのまま */ }
  var JA = /[\u3040-\u30ff\u3400-\u9fff]/, KATA = /^[\u30a1-\u30fa\u30fc]+$/, HIRA = /^[\u3040-\u309f]+$/, KANJI1 = /^[\u3400-\u9fff]$/, ENDKANJI = /[\u3400-\u9fff]$/, DIGIT = /[0-9０-９.,]$/;
  var CLOSE = /^[、。，．,.・：；:;!?！？）)」』】〉》\]}ー～…％%]/, OPEN = /[（(「『【〈《\[{¥$]$/, TAIL = /^(さい|ます|ませ|まし|です|でし|ない|せん)$/;
  // 1つのかたまりの長さの上限。これより長いときは、ひらがなの前でも切れるようにする
  var LONG = 4, cache = Object.create(null), size = 0;
  // 単語の分かれ目でも、ここで折ると読みにくい所：「お｜店」「3か｜月」「なが｜っている」「置き｜換え」「ダウンロード｜した」
  function stuck(a, b) {
    return /^[っゃゅょぁぃぅぇぉッャュョ々]/.test(b) || (/(^|[^\u3400-\u9fff])[おご]$/.test(a) && /^[\u3400-\u9fff]/.test(b)) || (/[0-9０-９数何]か$/.test(a) && /^[月所国年条]/.test(b)) ||
      (/[\u3400-\u9fff][いきしちみりえけげせてねべめれ]?$/.test(a) && /^[換替始出込直戻返付方落終続][えきけしせちつっまめらりるれわ]?/.test(b) && b.length < 5) || (/[\u3400-\u9fff\u30a1-\u30fc]$/.test(a) && /^(した|する|して|され|せず)/.test(b)) || (/のま$/.test(a) && /^まで/.test(b)) || (/かま$/.test(a) && /^いません/.test(b)) || /再$/.test(a) || (/[ぁ-ん]$/.test(a) && /^(たら|たり|なく|なけ|られ|れば)/.test(b)) || (/[てで]$/.test(a) && /^から/.test(b));
  }
  function split(text) {
    if (!seg || text.length < 6 || !JA.test(text)) return [text];
    if (cache[text]) return cache[text];
    var out = [], cur = '';
    Array.from(seg.segment(text)).forEach(function (x) {
      var w = x.segment, glue = !cur || stuck(cur, w) || CLOSE.test(w) || OPEN.test(cur) || /^\s/.test(w) || (KATA.test(w) && /[\u30a1-\u30fa\u30fc]$/.test(cur)) || (KANJI1.test(w) && ENDKANJI.test(cur) && cur.length < LONG) || (DIGIT.test(cur) && !/[、。]$/.test(cur)) || (HIRA.test(w) && !/[、。]$/.test(cur) && (cur.length < LONG || w.length < 2 || TAIL.test(w))) || (/^[A-Za-z0-9_./@-]+$/.test(w) && /[A-Za-z0-9_./@-]$/.test(cur));
      if (glue) cur += w; else { out.push(cur); cur = w; }
    });
    if (cur) out.push(cur);
    if (size++ > 3000) { cache = Object.create(null); size = 0; }
    return (cache[text] = out);
  }
  // 組み立てたHTMLの文字の部分にだけ <wbr> を入れる（タグ・スタイル・コードの中は触らない）
  function html(s) {
    var skip = 0;
    return s.split(/(<[^>]*>)/).map(function (p) {
      var m = /^<(\/?)(style|script|title|code|pre|svg|head)\b[^>]*?(\/?)>$/i.exec(p); if (m) { if (!m[3]) skip += m[1] ? -1 : 1; return p; }
      if (p[0] === '<' || skip) return p;
      return p.split(/(&[a-z#0-9]+;)/i).map(function (t) { return t[0] === '&' ? t : split(t).map(function (x) { return x.replace(DATE, '<span class="nb">$&</span>'); }).join('<wbr>'); }).join('');
    }).join('');
  }
  // 「2026-11-03」のような日付は、「-」で折れないように1つにまとめて置く
  var DATE = /\d{4}-\d{2}-\d{2}/g;
  function put(f, t, doc) {
    var at = 0; t.replace(DATE, function (d, i) { if (i > at) f.appendChild(doc.createTextNode(t.slice(at, i))); var s = doc.createElement('span'); s.className = 'nb'; s.textContent = d; f.appendChild(s); at = i + d.length; return d; });
    if (at < t.length) f.appendChild(doc.createTextNode(t.slice(at)));
  }
  // 画面の中の文と、表の長い文に当てる。入力欄は触らない
  function apply(box) {
    if (!seg || !box) return;
    Array.prototype.slice.call(box.querySelectorAll('p,li,dd,summary,h2,h3,h4,small,.stat-note,.stat-label,.grid td'), 0, 2000).forEach(function (el) {
      if (el.classList.contains('jp') || el.closest('button,code') || (el.tagName === 'TD' ? el.textContent.length < 12 : el.closest('td'))) return;
      Array.prototype.slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType !== 3) return; var parts = split(n.nodeValue); if (parts.length < 2) return;
        var f = el.ownerDocument.createDocumentFragment(); parts.forEach(function (t, i) { if (i) f.appendChild(el.ownerDocument.createElement('wbr')); put(f, t, el.ownerDocument); }); el.replaceChild(f, n);
      });
      el.classList.add('jp');
    });
  }
  root.JaWrap = { split: split, html: html, apply: apply };
  if (typeof module === 'object' && module.exports) module.exports = root.JaWrap;
})(typeof window === 'object' ? window : globalThis);
