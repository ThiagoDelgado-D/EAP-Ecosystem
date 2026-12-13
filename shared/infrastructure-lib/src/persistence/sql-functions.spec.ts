import { describe, expect, test } from "vitest";
import { stripAccents, trigramSimilarity, unicodeLower } from "./sql-functions.js";

describe("SQL functions", () => {
  describe("unicodeLower", () => {
    test.each([
      ["Álgebra Lineal", "álgebra lineal"],
      ["DISEÑO DE APIS", "diseño de apis"],
      ["ÇA VA", "ça va"],
      ["ΣΟΦΙΑ", "σοφια"],
    ])("should lowercase %j like PostgreSQL", (value, lowercased) => {
      expect(unicodeLower(value)).toBe(lowercased);
    });

    test("should keep a SQL NULL as null", () => {
      expect(unicodeLower(null)).toBeNull();
    });
  });

  describe("stripAccents", () => {
    test.each([
      ["Álgebra Lineal", "Algebra Lineal"],
      ["Diseño de APIs", "Diseno de APIs"],
      ["Ça va", "Ca va"],
      ["Über", "Uber"],
      ["Compilers", "Compilers"],
    ])("should strip the accents from %j like PostgreSQL", (value, unaccented) => {
      expect(stripAccents(value)).toBe(unaccented);
    });

    test("should keep a SQL NULL as null", () => {
      expect(stripAccents(null)).toBeNull();
    });
  });

  describe("trigramSimilarity", () => {
    const pgTrgmScores: [string, string, number][] = [
      ["Introduction to SQL", "intro to sql", 0.5714286],
      ["Álgebra lineal", "algebra lineal", 0.6666667],
      ["Álgebra lineal", "álgebra lineal", 1],
      ["Clean Architecture", "Clean Code", 0.26086956],
      ["Node.js design patterns", "node js design patterns", 1],
      ["Kubernetes in Action", "Docker Deep Dive", 0],
      ["C++", "C#", 1],
      ["Learn Go in 2026", "learn go", 0.5294118],
      ["a", "a", 1],
      ["", "", 0],
      ["ab", "abc", 0.4],
      ["Diseño de APIs", "diseno de apis", 0.64705884],
    ];

    test.each(pgTrgmScores)(
      "should score %j against %j as pg_trgm does",
      (left, right, pgTrgmScore) => {
        expect(trigramSimilarity(left, right)).toBeCloseTo(pgTrgmScore, 6);
      },
    );

    test("should return null when either side is a SQL NULL", () => {
      expect(trigramSimilarity(null, "SQL")).toBeNull();
      expect(trigramSimilarity("SQL", null)).toBeNull();
    });
  });
});
