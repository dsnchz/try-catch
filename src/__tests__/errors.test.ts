import { describe, expect, test } from "bun:test";

import { tryCatch } from "../index";

const throwing = (value: unknown) => () => {
  throw value;
};

describe("wrapping non-Error throws", () => {
  test("uses a plain object's own message and keeps the object as the cause", () => {
    const thrown = { message: "Not found", status: 404 };
    const [err] = tryCatch(throwing(thrown));
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).toBe("Not found");
    expect(err?.cause).toBe(thrown);
  });

  test("ignores a message that is not a string", () => {
    const [err] = tryCatch(throwing({ message: 42, toString: () => "custom text" }));
    expect(err?.message).toBe("custom text");
  });

  test.each([
    ["sync oops", "sync oops"],
    [null, "null"],
    [undefined, "undefined"],
    [Symbol("tag"), "Symbol(tag)"],
  ])("wraps a thrown %p", (thrown, message) => {
    const [err, data] = tryCatch(throwing(thrown));
    expect(err?.message).toBe(message);
    expect(err?.cause).toBe(thrown);
    expect(data).toBeNull();
  });

  test("wraps a non-Error rejection", async () => {
    const [err, data] = await tryCatch(Promise.reject("async oops"));
    expect(err).toBeInstanceOf(Error);
    expect(err?.message).toBe("async oops");
    expect(err?.cause).toBe("async oops");
    expect(data).toBeNull();
  });

  test("never throws itself, even when the value cannot be converted to a string", async () => {
    const thrown = Object.create(null);

    const [syncErr] = tryCatch(throwing(thrown));
    expect(syncErr?.message).toBe("Unknown error");
    expect(syncErr?.cause).toBe(thrown);

    const [asyncErr] = await tryCatch(Promise.reject(thrown));
    expect(asyncErr?.cause).toBe(thrown);
  });

  test("never throws itself, even when the value rejects every operation", async () => {
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();

    const [syncErr, syncData] = tryCatch(throwing(proxy));
    expect(syncErr?.message).toBe("Unknown error");
    expect(syncData).toBeNull();

    const [asyncErr, asyncData] = await tryCatch(async () => throwing(proxy)());
    expect(asyncErr?.message).toBe("Unknown error");
    expect(asyncData).toBeNull();
  });
});
