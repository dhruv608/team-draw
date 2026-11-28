import { describe, expect, it } from "vitest";
import { parseCsv, parseNames } from "./names";

describe("parseNames", () => {
  it("splits on commas and lines, tidies case, numbers repeats", () => {
    expect(parseNames("rishi rathore, Aditya Raj.\nRishi Rathore\n\n")).toEqual(["Rishi Rathore (1)", "Aditya Raj", "Rishi Rathore (2)"]);
  });
});

describe("parseCsv", () => {
  it("reads name and gender columns in any order, with quotes", () => {
    const { students, error } = parseCsv('﻿Gender,Name\nF,"Kavya, Patidar"\nm,arjun\n,Lucky\n');
    expect(error).toBeUndefined();
    expect(students).toEqual([
      { name: "Kavya, Patidar", girl: true }, { name: "Arjun", girl: false }, { name: "Lucky", girl: false },
    ]);
  });
  it("works without a gender column", () => {
    expect(parseCsv("name\nA\nB").students.map(s => s.name)).toEqual(["A", "B"]);
  });
  it("explains a missing header", () => {
    expect(parseCsv("Aarav,M\nDiya,F").error).toMatch(/header/);
  });
});
