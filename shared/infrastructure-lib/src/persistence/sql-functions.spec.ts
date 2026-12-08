import { describe, expect, test } from "vitest";
import { unicodeLower } from "./sql-functions.js";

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
});
