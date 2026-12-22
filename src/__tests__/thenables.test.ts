import { runInNewContext } from "node:vm";

import { describe, expect, test } from "bun:test";

import { type Result, tryCatch } from "../index";

/**
 * A lazy query in the style of ORM query builders: it is awaitable, but is not an
 * instance of `Promise`, and only runs once something calls `then`.
 */
class LazyQuery<T> implements PromiseLike<T> {
  executions = 0;

  constructor(private readonly run: () => Promise<T>) {}

  then<A = T, B = never>(
    onFulfilled?: ((value: T) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    this.executions++;
    return this.run().then(onFulfilled, onRejected);
  }
}

describe("tryCatch with promise-like objects", () => {
  test("awaits one passed directly", async () => {
    expect(await tryCatch(new LazyQuery(async () => 42))).toEqual([null, 42]);
  });

  test("executes one returned from a function, exactly once", async () => {
    const query = new LazyQuery(async () => 42);
    expect(await tryCatch(() => query)).toEqual([null, 42]);
    expect(query.executions).toBe(1);
  });

  test("reports the rejection of one returned from a function", async () => {
    const query = new LazyQuery<number>(async () => {
      throw new Error("db down");
    });
    const [err, data] = await tryCatch(() => query);
    expect(err?.message).toBe("db down");
    expect(data).toBeNull();
  });

  test("awaits promises created in another realm", async () => {
    const foreign: Promise<number> = runInNewContext("Promise.resolve(42)");
    expect(foreign instanceof Promise).toBe(false);
    expect(await tryCatch(foreign)).toEqual([null, 42]);
    expect(await tryCatch(() => foreign)).toEqual([null, 42]);
  });

  test("awaits a promise-like that is itself callable instead of calling it", async () => {
    let calls = 0;
    const callable = Object.assign(
      () => {
        calls++;
        return "called";
      },
      { then: (resolve: (value: string) => void) => resolve("awaited") },
    );
    const result: unknown = await tryCatch(callable as unknown as PromiseLike<string>);
    expect(result).toEqual([null, "awaited"]);
    expect(calls).toBe(0);
  });

  test("leaves a promise nested inside an object un-awaited", () => {
    const promise = Promise.resolve(1);
    const [err, box] = tryCatch(() => ({ promise }));
    expect(err).toBeNull();
    expect(box?.promise).toBe(promise);
  });

  test("leaves data with a non-function `then` property alone", () => {
    const step = { if: "ready", then: "deploy" };
    expect(tryCatch(() => step)).toEqual([null, { if: "ready", then: "deploy" }]);
  });
});

describe("tryCatch with functions that may be sync or async", () => {
  // The annotations are part of the test: `bun run typecheck` fails if the overloads
  // stop accepting `T | Promise<T>` or stop resolving to `T`.
  const lookup = (cached: boolean): number | Promise<number> => (cached ? 1 : Promise.resolve(2));

  test("gives the same awaited shape on both paths", async () => {
    const hit: Result<number> = await tryCatch(() => lookup(true));
    const miss: Result<number> = await tryCatch(() => lookup(false));
    expect(hit).toEqual([null, 1]);
    expect(miss).toEqual([null, 2]);
  });
});
