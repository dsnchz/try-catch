import { describe, expect, test } from "bun:test";

import { tryCatch } from "../index";

describe("tryCatch with sync functions", () => {
  test("returns the data without needing await", () => {
    expect(tryCatch(() => 42)).toEqual([null, 42]);
  });

  test("treats null and undefined as successful results", () => {
    expect(tryCatch(() => null)).toEqual([null, null]);
    expect(tryCatch(() => undefined)).toEqual([null, undefined]);
  });

  test("returns the original error when the function throws", () => {
    const error = new RangeError("Out of bounds");
    const [err, data] = tryCatch(() => {
      throw error;
    });
    expect(err).toBe(error);
    expect(data).toBeNull();
  });
});

describe("tryCatch with promises", () => {
  test("resolves to the data", async () => {
    expect(await tryCatch(Promise.resolve(42))).toEqual([null, 42]);
  });

  test("resolves to the original error on rejection", async () => {
    const error = new Error("rejected");
    const [err, data] = await tryCatch(Promise.reject(error));
    expect(err).toBe(error);
    expect(data).toBeNull();
  });
});

describe("tryCatch with async functions", () => {
  test("resolves to the data", async () => {
    expect(await tryCatch(async () => "done")).toEqual([null, "done"]);
  });

  test("resolves to the original error when the function throws", async () => {
    const error = new TypeError("Bad input");
    const [err, data] = await tryCatch(async () => {
      throw error;
    });
    expect(err).toBe(error);
    expect(data).toBeNull();
  });
});
