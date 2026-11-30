import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  ACTIVE_CODES,
  attributes,
  capabilities,
  families,
  getTask,
  REGISTRY,
} from "../src/data/catalogue";

describe("published content integrity", () => {
  it("preserves the exact 24 v1.1 catalogue names and definitions", () => {
    const source = readFileSync(
      new URL("../sources/HLS-v1.1-catalogue.txt", import.meta.url),
      "utf8",
    ).replace(/\s+/g, " ");
    expect(capabilities).toHaveLength(24);
    expect(attributes).toHaveLength(8);
    for (const cap of capabilities) {
      expect(source).toContain(`${cap.code} ${cap.name} — ${cap.definition}`);
      expect(cap.ref).toBe(`${REGISTRY}/${cap.code}`);
    }
    for (const attr of attributes)
      expect(
        capabilities.filter((c) => c.attribute === attr.code),
      ).toHaveLength(3);
    expect(capabilities.filter((c) => c.playable).map((c) => c.code)).toEqual([
      ...ACTIVE_CODES,
    ]);
  });
  it("publishes only sixteen A/B checks, eight practices, and the supplied application routes", () => {
    expect(families).toHaveLength(8);
    for (const family of families) {
      for (const form of ["A", "B"] as const) {
        const task = getTask(family.code, form);
        expect(task.kind).toBe("check");
        expect(task.prompt.length).toBeGreaterThan(100);
        expect(task.answer.length).toBeGreaterThan(100);
        expect(task.criteria.length).toBeGreaterThanOrEqual(4);
        expect(task.taskVersion).toBe("0.1.0");
        expect(task.rubricVersion).toBe("0.1.0");
      }
      expect(getTask(family.code, "P").kind).toBe("practice");
      expect(getTask(family.code, "P").answer.length).toBeGreaterThan(40);
      expect(getTask(family.code, "APP").kind).toBe("application");
      expect(getTask(family.code, "APP").prompt).toBe(
        family.application.prompt,
      );
      expect(getTask(family.code, "APP").extension).toBe("");
    }
    expect(() => getTask("SKL-01", "A")).toThrow();
  });
  it("withholds reference examples and worked extensions from check prompts", () => {
    for (const f of families)
      for (const form of ["A", "B"] as const) {
        const task = getTask(f.code, form);
        expect(task.prompt).not.toMatch(
          /\*\*(Key [AB]|Reference [AB]|Example [AB])/,
        );
      }
    expect(getTask("KNO-01", "A").extension).not.toContain("147");
    expect(getTask("FIN-01", "A").extension).not.toContain(
      "reducing leisure by 30",
    );
    expect(getTask("SKL-02", "A").prompt).toContain(
      "Friday becomes unavailable",
    );
    expect(getTask("SKL-02", "A").prompt).not.toContain(
      "Booking REP-104 was confirmed for Wednesday 10:00–12:00, but nobody",
    );
    expect(getTask("COG-01", "B").prompt).toContain(
      "Post service takes **10 minutes** and must be completed by **09:30**",
    );
  });
});

describe("independently recomputed published arithmetic keys", () => {
  const cost = (
    quantity: number,
    price: number,
    discount: number,
    fee: number,
    budget: number,
  ) => {
    const goods = quantity * price,
      reduction = (goods * discount) / 100;
    return {
      goods,
      reduction,
      total: goods - reduction + fee,
      balance: budget - (goods - reduction + fee),
    };
  };
  it.each([
    ["A", 3, 50, 10, 12, 160, 150, 15, 147, 13],
    ["B", 4, 35, 15, 11, 125, 140, 21, 130, -5],
    ["P", 2, 40, 25, 8, 70, 80, 20, 68, 2],
  ] as const)(
    "checks KNO form %s goods, discount, fee and budget",
    (form, qty, price, pct, fee, budget, goods, reduction, total, balance) => {
      expect(cost(qty, price, pct, fee, budget)).toEqual({
        goods,
        reduction,
        total,
        balance,
      });
      const answer = getTask("KNO-01", form)
        .answer.replaceAll(",", "")
        .replaceAll("*", "");
      expect(answer).toContain(String(total));
      expect(answer).toContain(String(Math.abs(balance)));
    },
  );
  it("checks the optional incorrect fee-discount example", () => {
    expect((150 + 12) * 0.9).toBeCloseTo(145.8);
    expect(147 - 145.8).toBeCloseTo(1.2);
    expect(getTask("KNO-01", "A").answer).toContain("145.80");
  });
  it("checks FIN A, including both valid adjustments", () => {
    const protectedCosts = 420 + 90 + 180 + 80;
    expect(protectedCosts).toBe(770);
    const initial = protectedCosts + 80 + 60;
    expect(initial).toBe(910);
    expect(1000 - initial).toBe(90);
    expect(initial + 120).toBe(1030);
    expect(initial + 120 - 1000).toBe(30);
    expect(initial + 120 - 60).toBe(970);
    expect(protectedCosts + 50 + 60 + 120).toBe(1000);
    const key = getTask("FIN-01", "A").answer.replaceAll(",", "");
    for (const value of ["770", "910", "1030", "970"])
      expect(key).toContain(value);
  });
  it("checks FIN B totals, timing shortfall, and every adjusted running balance", () => {
    const payments = [360, 100, 60, 90, 100, 60, 50];
    expect(payments.reduce((a, b) => a + b, 0)).toBe(820);
    expect(500 + 400 - 820).toBe(80);
    expect(360 + 100 + 60 - 500).toBe(20);
    const cashEvents = [500, -360, -100, -40, 400, -20, -90, -100, -60, -50];
    let balance = 0;
    const balances = cashEvents.map((amount) => (balance += amount));
    expect(balances).toEqual([500, 140, 40, 0, 400, 380, 290, 190, 130, 80]);
    expect(Math.min(...balances)).toBe(0);
    const key = getTask("FIN-01", "B").answer;
    for (const value of [
      "900",
      "820",
      "80",
      "520",
      "20",
      "380",
      "290",
      "190",
      "130",
    ])
      expect(key).toContain(value);
  });
  it("checks FIN practice and COG practice keys", () => {
    expect(410 + 70 + 50).toBe(530);
    expect(410 + 40 + 50).toBe(500);
    expect(getTask("FIN-01", "P").answer).toContain("530");
    expect(20 + 7).toBe(27);
    expect(30 - 27).toBe(3);
    expect(27).toBeGreaterThan(25);
    expect(getTask("COG-01", "P").answer).toContain("20–27");
  });
});

// Exhaustive minute-state search is a content QA check, not an app grader.
function earliestSchedule(postDeadline: number): number | null {
  type State = { t: number; at: number; completed: number };
  const queue: State[] = [{ t: 0, at: 0, completed: 0 }],
    seen = new Set<string>();
  let earliest = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const s = queue[i],
      key = `${s.t}/${s.at}/${s.completed}`;
    if (seen.has(key) || s.t > 90) continue;
    seen.add(key);
    if (s.completed === 15 && s.at === 0) earliest = Math.min(earliest, s.t);
    const add = (dt: number, at: number, bit = 0) => {
      const end = s.t + dt;
      if (
        end > 90 ||
        (!(s.completed & 8) && (s.t > 45 || (s.t < 45 && end > 45)))
      )
        return;
      queue.push({ t: end, at, completed: s.completed | bit });
    };
    if (!(s.completed & 8) && s.t === 45) {
      if (s.at === 0) queue.push({ t: 55, at: 0, completed: s.completed | 8 });
      continue;
    }
    add(1, s.at);
    for (let destination = 0; destination < 4; destination++)
      if (destination !== s.at) add(10, destination);
    if (s.at === 1 && !(s.completed & 1) && s.t + 5 <= 25) add(5, 1, 1);
    if (s.at === 2 && !(s.completed & 2) && s.t + 10 <= postDeadline)
      add(10, 2, 2);
    if (s.at === 3 && !(s.completed & 4) && s.t >= 30 && s.t + 10 <= 80)
      add(10, 3, 4);
  }
  return Number.isFinite(earliest) ? earliest : null;
}
describe("COG itinerary and infeasibility", () => {
  it("finds Form A feasible with five minutes spare", () => {
    expect(earliestSchedule(40)).toBe(85);
    const key = getTask("COG-01", "A").answer;
    for (const time of [
      "09:00–09:10",
      "09:10–09:15",
      "09:15–09:25",
      "09:25–09:35",
      "09:35–09:45",
      "09:45–09:55",
      "09:55–10:05",
      "10:05–10:15",
      "10:15–10:25",
    ])
      expect(key).toContain(time);
  });
  it("exhaustively finds no Form B solution; permitted changed deadline can work", () => {
    expect(earliestSchedule(30)).toBeNull();
    expect(earliestSchedule(35)).toBe(85);
    expect(getTask("COG-01", "B").answer).toContain("No feasible plan");
  });
});
