/* =========================================================
 * compat.js ― 古いブラウザ（iPad / iPhone の iOS 12 の Safari など）向けの補助
 *  新しいブラウザでは何もしません（それぞれ「対応していないときだけ」動きます）
 *   1. Element.animate（Web Animations）… 最初と最後の状態を CSS の transition でつなぐ簡易版
 *   2. replaceChildren
 *   3. ポインターイベント（pointerdown など）… タッチ操作から作る（スワイプ用）
 *   4. ResizeObserver … 一定間隔で大きさの変化を調べる簡易版
 *   5. aspect-ratio（縦横比）… 横幅から高さを計算して入れる
 *   6. cqw（枠の幅に対する文字の大きさ）… 「New Art / Coming Soon」の文字の大きさ
 *  ※ style.css の各所にある「ios12」と書いた印の付いた指定も同じ目的の代わりの指定です
 * ========================================================= */
(function () {
  var supports = function (p, v) { try { return window.CSS && CSS.supports(p, v); } catch (e) { return false; } };

  /* ---------- 1. Element.animate ---------- */
  if (!Element.prototype.animate) {
    var toCss = function (k) { return k.replace(/[A-Z]/g, function (c) { return "-" + c.toLowerCase(); }); };
    var applyFrame = function (el, f) {
      Object.keys(f).forEach(function (k) { if (k !== "offset" && k !== "easing" && k !== "composite") el.style.setProperty(toCss(k), f[k]); });
    };
    Element.prototype.animate = function (frames, opt) {
      var el = this, o = typeof opt === "number" ? { duration: opt } : (opt || {});
      var list = Array.isArray(frames) ? frames : [frames];
      var first = list[0] || {}, last = list[list.length - 1] || {};
      var dur = o.duration || 0, delay = o.delay || 0, fill = o.fill || "none";
      var done = false, timers = [], prevTransition = el.style.transition;
      var anim = {
        onfinish: null, playState: "running", currentTime: 0,
        finished: null,
        cancel: function () { timers.forEach(clearTimeout); done = true; el.style.transition = prevTransition; },
        finish: function () { if (done) return; timers.forEach(clearTimeout); end(); },
        pause: function () {}, play: function () {},
      };
      var resolveFinished;
      anim.finished = new Promise(function (r) { resolveFinished = r; });
      function end() {
        done = true; anim.playState = "finished";
        el.style.transition = prevTransition;
        if (fill === "forwards" || fill === "both") applyFrame(el, last);
        else Object.keys(last).forEach(function (k) { if (k !== "offset" && k !== "easing") el.style.removeProperty(toCss(k)); });
        if (typeof anim.onfinish === "function") anim.onfinish({ target: anim });
        resolveFinished(anim);
      }
      el.style.transition = "none";
      applyFrame(el, first);
      void el.offsetWidth;   // 最初の状態を確定
      timers.push(setTimeout(function () {
        el.style.transition = "all " + dur + "ms " + (typeof o.easing === "string" && o.easing !== "linear" ? o.easing : "ease");
        applyFrame(el, last);
        timers.push(setTimeout(end, dur + 20));
      }, Math.max(16, delay)));
      return anim;
    };
  }

  /* ---------- 2. replaceChildren ---------- */
  if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function () {
      while (this.firstChild) this.removeChild(this.firstChild);
      for (var i = 0; i < arguments.length; i++) this.append(arguments[i]);
    };
  }

  /* ---------- 3. ポインターイベント（タッチから作る） ---------- */
  if (!window.PointerEvent && "ontouchstart" in window) {
    var make = function (type, t, target) {
      var e = document.createEvent("MouseEvents");
      e.initMouseEvent(type, true, true, window, 0, t.screenX, t.screenY, t.clientX, t.clientY, false, false, false, false, 0, null);
      try { Object.defineProperty(e, "pointerId", { value: t.identifier }); Object.defineProperty(e, "pointerType", { value: "touch" }); } catch (err) {}
      return target.dispatchEvent(e) ? e : e;
    };
    var targets = {};
    document.addEventListener("touchstart", function (ev) {
      Array.prototype.forEach.call(ev.changedTouches, function (t) { targets[t.identifier] = t.target; make("pointerdown", t, t.target); });
    }, { passive: true });
    document.addEventListener("touchmove", function (ev) {
      Array.prototype.forEach.call(ev.changedTouches, function (t) {
        var e = make("pointermove", t, targets[t.identifier] || t.target);
        if (e.defaultPrevented) ev.preventDefault();
      });
    }, { passive: false });
    ["touchend", "touchcancel"].forEach(function (type) {
      document.addEventListener(type, function (ev) {
        Array.prototype.forEach.call(ev.changedTouches, function (t) {
          make(type === "touchend" ? "pointerup" : "pointercancel", t, targets[t.identifier] || t.target);
          delete targets[t.identifier];
        });
      }, { passive: true });
    });
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = function () {};
    Element.prototype.releasePointerCapture = function () {};
  }

  /* ---------- 4. ResizeObserver（簡易版） ---------- */
  if (!window.ResizeObserver) {
    window.ResizeObserver = function (cb) {
      var items = [], self = this;
      var check = function () {
        var changed = [];
        items.forEach(function (it) {
          var w = it.el.offsetWidth, h = it.el.offsetHeight;
          if (w !== it.w || h !== it.h) { it.w = w; it.h = h; changed.push({ target: it.el, contentRect: { width: w, height: h } }); }
        });
        if (changed.length) cb(changed, self);
      };
      var timer = setInterval(check, 300);
      window.addEventListener("resize", check);
      this.observe = function (el) { items.push({ el: el, w: -1, h: -1 }); setTimeout(check, 0); };
      this.unobserve = function (el) { items = items.filter(function (it) { return it.el !== el; }); };
      this.disconnect = function () { items = []; clearInterval(timer); };
    };
  }

  /* ---------- 5・6. aspect-ratio と cqw ---------- */
  var needAR = !supports("aspect-ratio", "1"), needCQ = !supports("width", "1cqw");
  if (!needAR && !needCQ) return;
  // style.css の aspect-ratio を持つ要素（[セレクター, 横÷縦]）。style.css に追加したらここにも追加
  var AR = [
    [".work-cover", 1.7778],
    [".chart-node .node-img", 1.0],
    [".machine-stage", 1.0],
    [".m-ball", 1.0],
    [".m-handle", 1.0],
    [".m-capsule", 1.0],
    [".result-img", 0.75],
    [".detail-img", 0.75],
    [".m-ticket", 1.75],
    [".oshi-cell .node-img", 1.0],
    [".reveal-deck", 0.6742],
    [".reveal-rays", 1.0],
    [".reveal-card .result-img", 0.75]
  ];
  var update = function () {
    if (needAR) {
      AR.forEach(function (a) {
        Array.prototype.forEach.call(document.querySelectorAll(a[0]), function (el) {
          var w = el.offsetWidth; if (w) el.style.height = (w / a[1]) + "px";
        });
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-aspect]"), function (el) {   // 相関図など（JS で縦横比を指定する要素）
        var w = el.offsetWidth, r = parseFloat(el.getAttribute("data-aspect")); if (w && r) el.style.height = (w / r) + "px";
      });
    }
    if (needCQ) {
      Array.prototype.forEach.call(document.querySelectorAll(".char-placeholder.is-coming .ph-text"), function (el) {
        var w = el.parentNode.offsetWidth; if (w) el.style.fontSize = (w * .13) + "px";
      });
    }
  };
  var queued = false;
  var schedule = function () { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; update(); }); };
  document.addEventListener("DOMContentLoaded", function () {
    update();
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    setInterval(update, 500);   // カルーセルの回転などで大きさが変わったとき用
  });
})();
