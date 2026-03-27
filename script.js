(() => {
  const exprEl = document.getElementById("expr");
  const valueEl = document.getElementById("value");
  const padEl = document.querySelector(".pad");

  const MAX_INPUT_LEN = 16;
  const BASE_EXPR_FONT = 32;
  const BASE_VALUE_FONT = 64;
  const MIN_EXPR_FONT = 16;
  const MIN_VALUE_FONT = 22;

  /** @type {"+"|"-"|"*"|"/"|null} */
  let pendingOp = null;
  /** @type {number|null} */
  let acc = null;
  /** @type {string} */
  let input = "0";
  /** @type {boolean} */
  let justEvaluated = false;
  /** @type {boolean} */
  let rightDirty = false;
  /** @type {string} */
  let lastExpr = "";
  /** @type {boolean} */
  let error = false;

  function formatNumber(n) {
    if (!Number.isFinite(n)) return "Error";
    const abs = Math.abs(n);
    if (abs !== 0 && (abs >= 1e16 || abs < 1e-9)) {
      return n.toExponential(9).replace(/(\.0+|0+)e/, "e");
    }
    const s = String(n);
    if (s.length <= 16) return s;
    return n.toPrecision(12).replace(/\.?0+$/, "");
  }

  function inputToNumber() {
    const n = Number(input);
    return Number.isFinite(n) ? n : NaN;
  }

  function setError() {
    error = true;
    pendingOp = null;
    acc = null;
    input = "0";
    justEvaluated = false;
    render("Error");
  }

  function clearAll() {
    pendingOp = null;
    acc = null;
    input = "0";
    justEvaluated = false;
    rightDirty = false;
    lastExpr = "";
    error = false;
    render();
  }

  function render(forcedValue) {
    const expr = buildExprText();
    exprEl.textContent = expr.length ? expr : "\u00A0";
    valueEl.textContent = forcedValue ?? input;
    fitText(exprEl, BASE_EXPR_FONT, MIN_EXPR_FONT);
    fitText(valueEl, BASE_VALUE_FONT, MIN_VALUE_FONT);
  }

  function fitText(el, basePx, minPx) {
    el.style.fontSize = `${basePx}px`;
    if (el.scrollWidth <= el.clientWidth) return;
    let size = basePx;
    while (size > minPx && el.scrollWidth > el.clientWidth) {
      size -= 1;
      el.style.fontSize = `${size}px`;
    }
  }

  function buildExprText() {
    if (error) return "";
    if (lastExpr) return lastExpr;
    const opSymbol = pendingOp ? pendingOp.replace("*", "×").replace("/", "÷") : "";
    const left = acc === null ? "" : formatNumber(acc);
    if (!left) return "";
    if (!opSymbol) return left;
    if (!rightDirty) return `${left} ${opSymbol}`;
    return `${left} ${opSymbol} ${input}`;
  }

  function resetAfterErrorOrEvalIfNeeded() {
    if (error) clearAll();
    if (justEvaluated && pendingOp === null) {
      acc = null;
      pendingOp = null;
      justEvaluated = false;
      rightDirty = false;
      lastExpr = "";
      input = "0";
    }
  }

  function appendDigit(d) {
    resetAfterErrorOrEvalIfNeeded();
    if (pendingOp) rightDirty = true;
    if (input === "0") input = d;
    else if (input === "-0") input = "-" + d;
    else if (input.length < MAX_INPUT_LEN) input += d;
    render();
  }

  function addDot() {
    resetAfterErrorOrEvalIfNeeded();
    if (pendingOp) rightDirty = true;
    if (!input.includes(".")) {
      if (input.length >= MAX_INPUT_LEN) return;
      input += ".";
      render();
    }
  }

  function toggleSign() {
    resetAfterErrorOrEvalIfNeeded();
    if (input === "0") return;
    if (pendingOp) rightDirty = true;
    input = input.startsWith("-") ? input.slice(1) : "-" + input;
    render();
  }

  function backspace() {
    if (error) return clearAll();
    if (justEvaluated) {
      // treat as editing result
      justEvaluated = false;
      lastExpr = "";
    }
    if (pendingOp) rightDirty = true;
    if (input.length <= 1 || (input.length === 2 && input.startsWith("-"))) {
      input = "0";
    } else {
      input = input.slice(0, -1);
      if (input === "-") input = "0";
    }
    render();
  }

  function applyPercent() {
    resetAfterErrorOrEvalIfNeeded();
    const n = inputToNumber();
    if (!Number.isFinite(n)) return setError();
    const v = n / 100;
    input = formatNumber(v);
    if (pendingOp) rightDirty = true;
    render();
  }

  function compute(a, op, b) {
    switch (op) {
      case "+": return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/": return b === 0 ? NaN : a / b;
      default: return NaN;
    }
  }

  function commitPending() {
    const n = inputToNumber();
    if (!Number.isFinite(n)) return setError();
    if (acc === null) {
      acc = n;
      return true;
    }
    if (!pendingOp) {
      acc = n;
      return true;
    }
    const out = compute(acc, pendingOp, n);
    if (!Number.isFinite(out)) return setError();
    acc = out;
    return true;
  }

  function pressOp(op) {
    if (error) clearAll();
    if (justEvaluated) {
      justEvaluated = false;
      lastExpr = "";
    }

    // If user presses operator repeatedly, update operator without recomputing.
    if (pendingOp && !rightDirty) {
      pendingOp = op;
      render();
      return;
    }

    if (!commitPending()) return;
    pendingOp = op;
    input = "0";
    rightDirty = false;
    render();
  }

  function equals() {
    if (error) return clearAll();
    if (!pendingOp) {
      justEvaluated = true;
      render();
      return;
    }
    const n = inputToNumber();
    if (!Number.isFinite(n)) return setError();
    const left = formatNumber(acc ?? 0);
    const right = input;
    const opSymbol = pendingOp.replace("*", "×").replace("/", "÷");
    const out = compute(acc ?? 0, pendingOp, n);
    if (!Number.isFinite(out)) return setError();
    lastExpr = `${left} ${opSymbol} ${right}`;
    input = formatNumber(out);
    acc = null;
    pendingOp = null;
    justEvaluated = true;
    rightDirty = false;
    render();
  }

  function handleButton(btn) {
    const digit = btn.getAttribute("data-digit");
    const op = btn.getAttribute("data-op");
    const action = btn.getAttribute("data-action");

    if (digit) return appendDigit(digit);
    if (op) return pressOp(op);

    switch (action) {
      case "clear": return clearAll();
      case "toggleSign": return toggleSign();
      case "percent": return applyPercent();
      case "dot": return addDot();
      case "backspace": return backspace();
      case "equals": return equals();
      default: return;
    }
  }

  padEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    handleButton(btn);
  });

  const keyToAction = (e) => {
    const k = e.key;
    if (k >= "0" && k <= "9") return { type: "digit", v: k };
    if (k === "." || k === ",") return { type: "action", v: "dot" };
    if (k === "+" || k === "-" || k === "*" || k === "/") return { type: "op", v: k };
    if (k === "Enter" || k === "=") return { type: "action", v: "equals" };
    if (k === "Backspace") return { type: "action", v: "backspace" };
    if (k === "Escape") return { type: "action", v: "clear" };
    if (k === "%") return { type: "action", v: "percent" };
    if (k === "F9") return { type: "action", v: "toggleSign" };
    return null;
  };

  window.addEventListener("keydown", (e) => {
    const a = keyToAction(e);
    if (!a) return;
    e.preventDefault();
    if (a.type === "digit") return appendDigit(a.v);
    if (a.type === "op") return pressOp(a.v);
    if (a.type === "action") {
      switch (a.v) {
        case "dot": return addDot();
        case "equals": return equals();
        case "backspace": return backspace();
        case "clear": return clearAll();
        case "percent": return applyPercent();
        case "toggleSign": return toggleSign();
        default: return;
      }
    }
  });

  window.addEventListener("resize", () => {
    fitText(exprEl, BASE_EXPR_FONT, MIN_EXPR_FONT);
    fitText(valueEl, BASE_VALUE_FONT, MIN_VALUE_FONT);
  });

  render();
})();

