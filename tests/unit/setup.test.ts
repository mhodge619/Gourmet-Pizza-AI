import { expect, test } from "vitest";
import { z } from "zod";

test("the project runs TypeScript and Zod", () => {
  expect(z.int().safeParse(1.5).success).toBe(false);
});
