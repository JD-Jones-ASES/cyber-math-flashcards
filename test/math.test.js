const test = require("node:test");
const assert = require("node:assert/strict");
const math = require("../math.js");

function sequenceRng(values) {
  let i = 0;
  return math.createRng(() => {
    const value = values[i % values.length];
    i += 1;
    return value;
  });
}

test("normalizeConfig fills defaults and drops unknown operations", () => {
  const config = math.normalizeConfig({
    operations: ["addition", "laser"],
    range: "nope",
    mode: "telepathy",
  });
  assert.deepEqual(config, {
    operations: ["addition"],
    range: "1-10",
    mode: "missing-result",
  });
});

test("parseRange reads known presets and falls back safely", () => {
  assert.deepEqual(math.parseRange("1-12"), { min: 1, max: 12 });
  assert.deepEqual(math.parseRange("bad"), { min: 1, max: 10 });
});

test("addition missing-result uses both operands in range", () => {
  const rng = sequenceRng([0, 0, 0.999, 0.999]);
  const question = math.generateQuestion(
    { operations: ["addition"], range: "1-5", mode: "missing-result" },
    rng
  );
  assert.equal(question.operation, "addition");
  assert.equal(question.symbol, "+");
  assert.equal(question.hidden, "result");
  assert.equal(question.a, 1);
  assert.equal(question.b, 5);
  assert.equal(question.a + question.b, question.result);
  assert.equal(question.answer, question.result);
});

test("subtraction never goes negative", () => {
  for (let i = 0; i < 40; i += 1) {
    const question = math.generateQuestion({
      operations: ["subtraction"],
      range: "1-15",
      mode: "missing-result",
    });
    assert.ok(question.result >= 0);
    assert.equal(question.a - question.b, question.result);
    assert.ok(question.b >= 1 && question.b <= question.a);
  }
});

test("division always yields a whole-number quotient", () => {
  for (let i = 0; i < 40; i += 1) {
    const question = math.generateQuestion({
      operations: ["division"],
      range: "1-12",
      mode: "missing-result",
    });
    assert.equal(question.a, question.result * question.b);
    assert.equal(question.a % question.b, 0);
    assert.ok(question.b >= 1 && question.b <= 12);
    assert.ok(question.result >= 1 && question.result <= 12);
  }
});

test("missing operand asks for a or b", () => {
  const seen = new Set();
  for (let i = 0; i < 30; i += 1) {
    const question = math.generateQuestion({
      operations: ["multiplication"],
      range: "1-5",
      mode: "missing-operand",
    });
    seen.add(question.hidden);
    assert.ok(question.hidden === "a" || question.hidden === "b");
    assert.equal(question.answer, question[question.hidden]);
    assert.equal(question.a * question.b, question.result);
  }
  assert.deepEqual([...seen].sort(), ["a", "b"]);
});

test("parseAnswer accepts integers only", () => {
  assert.deepEqual(math.parseAnswer("12"), { ok: true, value: 12 });
  assert.deepEqual(math.parseAnswer("  -3 "), { ok: true, value: -3 });
  assert.equal(math.parseAnswer("").ok, false);
  assert.equal(math.parseAnswer("3.5").ok, false);
  assert.equal(math.parseAnswer("12abc").ok, false);
});

test("checkAnswer scores exact matches", () => {
  const question = { answer: 8 };
  assert.deepEqual(math.checkAnswer(question, "8"), { valid: true, correct: true });
  assert.deepEqual(math.checkAnswer(question, "9"), { valid: true, correct: false });
  assert.deepEqual(math.checkAnswer(question, "nope"), { valid: false, correct: false });
});

test("formatElapsed and accuracyPercent", () => {
  assert.equal(math.formatElapsed(0), "00:00");
  assert.equal(math.formatElapsed(65000), "01:05");
  assert.equal(math.accuracyPercent(0, 0), 100);
  assert.equal(math.accuracyPercent(3, 4), 75);
});
