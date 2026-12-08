import { ConfigService } from "@nestjs/config";
import { databaseOptions } from "./database-options.js";

describe("databaseOptions", () => {
  describe("engine selection", () => {
    test("should use PostgreSQL when DB_TYPE is not set", () => {
      const options = databaseOptions(
        new ConfigService({
          DB_HOST: "localhost",
          DB_PORT: "5432",
          DB_USER: "cauce",
          DB_PASSWORD: "cauce",
          DB_NAME: "cauce",
        }),
      );

      expect(options.type).toBe("postgres");
      expect(options.synchronize).toBe(false);
    });
  });
});
