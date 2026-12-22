export type Success<T> = [error: null, data: T];
export type Failure<E extends Error = Error> = [error: E, data: null];
export type Result<T, E extends Error = Error> = Success<T> | Failure<E>;

/* eslint-disable @typescript-eslint/unified-signatures */
/**
 * Wraps a promise (or any promise-like object) and returns a tuple `[error, data]`.
 *
 * @template T - The resolved type of the promise
 * @template E - The error type, defaults to `Error`
 * @param input - A promise or promise-like object to wrap
 * @returns A promise resolving to `[null, data]` on success or `[error, null]` on failure
 *
 * @example
 * ```ts
 * const [err, data] = await tryCatch(fetch("/api/data"));
 * ```
 */
export function tryCatch<T, E extends Error = Error>(input: PromiseLike<T>): Promise<Result<T, E>>;
/**
 * Wraps a synchronous function and returns a tuple `[error, data]`.
 *
 * @template T - The return type of the function
 * @template E - The error type, defaults to `Error`
 * @param input - A synchronous function that may throw
 * @returns `[null, data]` on success or `[error, null]` on failure
 *
 * @example
 * ```ts
 * const [err, data] = tryCatch(() => JSON.parse('{"a":1}'));
 * ```
 */
export function tryCatch<T, E extends Error = Error>(
  input: () => Exclude<T, PromiseLike<unknown>>,
): Result<T, E>;
/**
 * Wraps an async function and returns a tuple `[error, data]`.
 *
 * Always `await` the result: if a non-`async` function throws before it returns its
 * promise, the failure tuple is returned directly rather than inside a promise.
 *
 * @template T - The resolved type of the returned promise
 * @template E - The error type, defaults to `Error`
 * @param input - An async function or a function returning a promise or promise-like object
 * @returns A promise resolving to `[null, data]` on success or `[error, null]` on failure
 *
 * @example
 * ```ts
 * const [err, data] = await tryCatch(async () => fetchData());
 * ```
 */
export function tryCatch<T, E extends Error = Error>(
  input: () => PromiseLike<T>,
): Promise<Result<T, E>>;
/**
 * Wraps a function that may be synchronous or asynchronous. `await` the result to get
 * the same `[error, data]` tuple either way.
 *
 * @template T - The data type, once resolved
 * @template E - The error type, defaults to `Error`
 * @param input - A function returning either a value or a promise
 * @returns The tuple, or a promise resolving to it, depending on what the function returned
 *
 * @example
 * ```ts
 * const [err, user] = await tryCatch(() => cache.get(id) ?? fetchUser(id));
 * ```
 */
export function tryCatch<T, E extends Error = Error>(
  input: () => T | PromiseLike<T>,
): Result<T, E> | Promise<Result<T, E>>;
/* eslint-enable @typescript-eslint/unified-signatures */
// Implementation
export function tryCatch<T, E extends Error = Error>(
  input: PromiseLike<T> | (() => T | PromiseLike<T>),
): Result<T, E> | Promise<Result<T, E>> {
  try {
    const value = isPromiseLike<T>(input) ? input : input();
    return isPromiseLike<T>(value) ? settle<T, E>(value) : [null, value];
  } catch (thrown) {
    return [toError(thrown) as E, null];
  }
}

const settle = async <T, E extends Error>(promise: PromiseLike<T>): Promise<Result<T, E>> => {
  try {
    return [null, await promise];
  } catch (thrown) {
    return [toError(thrown) as E, null];
  }
};

/**
 * Same test `await` uses. `instanceof Promise` would miss promises from another realm and
 * awaitable objects that don't extend `Promise`, such as ORM query builders.
 */
const isPromiseLike = <T>(value: unknown): value is PromiseLike<T> =>
  value !== null &&
  (typeof value === "object" || typeof value === "function") &&
  typeof (value as { then?: unknown }).then === "function";

/** Must never throw: it is what keeps `tryCatch` itself from throwing. */
const toError = (thrown: unknown): Error => {
  let message = "Unknown error";
  try {
    if (thrown instanceof Error) return thrown;
    const own = (thrown as { message?: unknown } | null | undefined)?.message;
    message = typeof own === "string" ? own : String(thrown);
  } catch {
    // `Object.create(null)` has no string conversion; a revoked proxy rejects every access
  }
  return new Error(message, { cause: thrown });
};
