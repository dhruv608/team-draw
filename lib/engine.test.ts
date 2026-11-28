import { describe, expect, it } from "vitest";
import { makePlan, pickLeaders, replan, type Entry, type Person } from "./engine";

const people = (n: number, girls: number): Person[] =>
  Array.from({ length: n }, (_, i) => ({ id: i + 1, girl: i < girls }));
const spread = (a: number[]) => Math.max(...a) - Math.min(...a);
function counts(plan: Entry[], teams: number, isGirl: (id: number) => boolean) {
  const size = Array(teams).fill(0), girls = Array(teams).fill(0);
  for (const e of plan) { size[e.t]++; if (isGirl(e.s)) girls[e.t]++; }
  return { size, girls };
}

describe("makePlan", () => {
  it("keeps team sizes and girls within 1 of each other (P26: 83 students, 21 girls, 15 teams)", () => {
    const ps = people(83, 21), isGirl = (id: number) => id <= 21;
    for (let k = 0; k < 300; k++) {
      const plan = makePlan(ps, 15);
      expect(plan).toHaveLength(83);
      expect(new Set(plan.map(e => e.s)).size).toBe(83);
      const { size, girls } = counts(plan, 15, isGirl);
      expect(spread(size)).toBeLessThanOrEqual(1);
      expect(spread(girls)).toBeLessThanOrEqual(1);
    }
  });

  it("fills the board evenly: after each pick no team is more than 1 ahead", () => {
    for (let k = 0; k < 100; k++) {
      const shown = Array(6).fill(0);
      for (const e of makePlan(people(31, 8), 6)) { shown[e.t]++; expect(spread(shown)).toBeLessThanOrEqual(1); }
    }
  });

  it("works with no girls at all", () => {
    const { size } = counts(makePlan(people(49, 0), 11), 11, () => false);
    expect(spread(size)).toBeLessThanOrEqual(1);
  });
});

describe("replan", () => {
  it("keeps picks already shown and stays balanced after removing a waiting student", () => {
    const ps = people(31, 8), isGirl = (id: number) => id <= 8;
    for (let k = 0; k < 300; k++) {
      const plan = makePlan(ps, 6), idx = 10;
      const removed = plan[20].s;
      const waiting = plan.slice(idx).map(e => e.s).filter(s => s !== removed).map(id => ({ id, girl: isGirl(id) }));
      const next = replan(plan, idx, waiting, isGirl, 6);
      expect(next.slice(0, idx)).toEqual(plan.slice(0, idx));
      expect(next).toHaveLength(30);
      expect(next.some(e => e.s === removed)).toBe(false);
      expect(spread(counts(next, 6, isGirl).size)).toBeLessThanOrEqual(1);
    }
  });
});

describe("pickLeaders", () => {
  it("gives each team a leader from its own members, with about a fair share of girl leaders", () => {
    const ps = people(83, 21), isGirl = (id: number) => id <= 21;
    for (let k = 0; k < 200; k++) {
      const plan = makePlan(ps, 15), leaders = pickLeaders(plan, isGirl, 15);
      leaders.forEach((id, t) => expect(plan.some(e => e.s === id && e.t === t)).toBe(true));
      expect(leaders.filter(id => id !== null && isGirl(id))).toHaveLength(Math.round(15 * 21 / 83));
    }
  });

  it("has no girl leaders when there are no girls", () => {
    const plan = makePlan(people(20, 0), 4);
    expect(pickLeaders(plan, () => false, 4).every(id => id !== null)).toBe(true);
  });
});
