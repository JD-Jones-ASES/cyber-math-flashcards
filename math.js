/**
 * Question generation and answer parsing for Cyber Math flashcards.
 * Works in the browser (global CyberMath) and in Node (module.exports).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CyberMath = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const OPERATIONS = {
    addition: { id: "addition", label: "Addition", symbol: "+" },
    subtraction: { id: "subtraction", label: "Subtraction", symbol: "−" },
    multiplication: { id: "multiplication", label: "Multiplication", symbol: "×" },
    division: { id: "division", label: "Division", symbol: "÷" },
  };

  const RANGES = [
    { id: "1-5", label: "1–5", min: 1, max: 5 },
    { id: "1-10", label: "1–10", min: 1, max: 10 },
    { id: "1-12", label: "1–12", min: 1, max: 12 },
    { id: "1-15", label: "1–15", min: 1, max: 15 },
    { id: "1-20", label: "1–20", min: 1, max: 20 },
  ];

  const MODES = [
    {
      id: "missing-result",
      label: "Missing result",
      example: "5 + 3 = ?",
    },
    {
      id: "missing-operand",
      label: "Missing operand",
      example: "? + 3 = 8",
    },
    {
      id: "both",
      label: "Mixed",
      example: "Either type",
    },
  ];

  const DEFAULT_CONFIG = {
    operations: ["addition"],
    range: "1-10",
    mode: "missing-result",
  };

  function createRng(random = Math.random) {
    function unit() {
      const value = random();
      if (value >= 1) {
        return 0.999999999999;
      }
      if (value < 0) {
        return 0;
      }
      return value;
    }

    return {
      int(min, max) {
        if (max < min) {
          const swap = min;
          min = max;
          max = swap;
        }
        return Math.floor(unit() * (max - min + 1)) + min;
      },
      pick(list) {
        return list[Math.floor(unit() * list.length)];
      },
      unit,
    };
  }

  function parseRange(rangeId) {
    const found = RANGES.find((range) => range.id === rangeId);
    if (found) {
      return { min: found.min, max: found.max };
    }
    const match = /^(\d+)-(\d+)$/.exec(String(rangeId || ""));
    if (!match) {
      return { min: 1, max: 10 };
    }
    const min = Number(match[1]);
    const max = Number(match[2]);
    if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min) {
      return { min: 1, max: 10 };
    }
    return { min, max };
  }

  function normalizeConfig(raw) {
    const input = raw && typeof raw === "object" ? raw : {};
    const allowedOps = Object.keys(OPERATIONS);
    const operations = (Array.isArray(input.operations) ? input.operations : [])
      .filter((op) => allowedOps.includes(op));
    const range = RANGES.some((item) => item.id === input.range)
      ? input.range
      : DEFAULT_CONFIG.range;
    const mode = MODES.some((item) => item.id === input.mode)
      ? input.mode
      : DEFAULT_CONFIG.mode;

    return {
      operations: operations.length ? operations : [...DEFAULT_CONFIG.operations],
      range,
      mode,
    };
  }

  function generateOperands(operation, min, max, rng) {
    switch (operation) {
      case "addition": {
        const a = rng.int(min, max);
        const b = rng.int(min, max);
        return { a, b, result: a + b };
      }
      case "subtraction": {
        const a = rng.int(min, max);
        const b = rng.int(min, a);
        return { a, b, result: a - b };
      }
      case "multiplication": {
        const a = rng.int(min, max);
        const b = rng.int(min, max);
        return { a, b, result: a * b };
      }
      case "division": {
        const b = rng.int(min, max);
        const result = rng.int(min, max);
        return { a: result * b, b, result };
      }
      default:
        throw new Error("Unknown operation: " + operation);
    }
  }

  function pickHidden(mode, rng) {
    if (mode === "missing-result") {
      return "result";
    }
    if (mode === "missing-operand") {
      return rng.unit() < 0.5 ? "a" : "b";
    }
    if (rng.unit() < 0.5) {
      return "result";
    }
    return rng.unit() < 0.5 ? "a" : "b";
  }

  function answerFor(hidden, parts) {
    if (hidden === "a") {
      return parts.a;
    }
    if (hidden === "b") {
      return parts.b;
    }
    return parts.result;
  }

  function sameQuestion(left, right) {
    return (
      left &&
      right &&
      left.operation === right.operation &&
      left.a === right.a &&
      left.b === right.b &&
      left.hidden === right.hidden
    );
  }

  function generateQuestion(config, rng = createRng(), previous = null) {
    const normalized = normalizeConfig(config);
    const { min, max } = parseRange(normalized.range);
    let question = null;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const operation = rng.pick(normalized.operations);
      const parts = generateOperands(operation, min, max, rng);
      const hidden = pickHidden(normalized.mode, rng);
      question = {
        operation,
        symbol: OPERATIONS[operation].symbol,
        a: parts.a,
        b: parts.b,
        result: parts.result,
        hidden,
        answer: answerFor(hidden, parts),
      };
      if (!sameQuestion(question, previous)) {
        break;
      }
    }

    return question;
  }

  function parseAnswer(raw) {
    const text = String(raw ?? "").trim();
    if (!/^-?\d+$/.test(text)) {
      return { ok: false };
    }
    const value = Number(text);
    if (!Number.isSafeInteger(value)) {
      return { ok: false };
    }
    return { ok: true, value };
  }

  function checkAnswer(question, raw) {
    const parsed = parseAnswer(raw);
    if (!parsed.ok) {
      return { valid: false, correct: false };
    }
    return { valid: true, correct: parsed.value === question.answer };
  }

  function formatElapsed(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function accuracyPercent(correct, total) {
    if (total <= 0) {
      return 100;
    }
    return Math.round((correct / total) * 100);
  }

  return {
    OPERATIONS,
    RANGES,
    MODES,
    DEFAULT_CONFIG,
    createRng,
    parseRange,
    normalizeConfig,
    generateQuestion,
    parseAnswer,
    checkAnswer,
    formatElapsed,
    accuracyPercent,
  };
});
