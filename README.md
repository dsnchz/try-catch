# @dschz/try-catch

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![npm](https://img.shields.io/npm/v/@dschz/try-catch?color=blue)](https://www.npmjs.com/package/@dschz/try-catch)
[![Bundle Size](https://img.shields.io/bundlephobia/minzip/@dschz/try-catch)](https://bundlephobia.com/package/@dschz/try-catch)
[![JSR](https://jsr.io/badges/@dschz/try-catch/score)](https://jsr.io/@dschz/try-catch)
[![CI](https://github.com/dsnchz/try-catch/actions/workflows/ci.yaml/badge.svg)](https://github.com/dsnchz/try-catch/actions/workflows/ci.yaml)

> A tiny utility to wrap functions or promises and return a `[error, data]` tuple — no more `try/catch` boilerplate.

## Features

- Supports synchronous functions, async functions, promises, and any other awaitable object
- Returns the appropriate type based on input — no unnecessary `await` for sync functions
- Strongly typed with exported `Result<T, E>`, `Success<T>`, and `Failure<E>` types
- Non-Error throws are automatically wrapped in an `Error` with `cause`
- Zero dependencies

## Installation

```bash
npm install @dschz/try-catch
pnpm add @dschz/try-catch
yarn add @dschz/try-catch
bun add @dschz/try-catch
```

## Usage

### Synchronous functions

Returns `Result<T, E>` directly:

```ts
import { tryCatch } from "@dschz/try-catch";

// Parse JSON
const [err, data] = tryCatch(() => JSON.parse('{"a":1}'));

// Functions that throw
const [err, data] = tryCatch(() => {
  throw new RangeError("Out of bounds");
});

// Non-Error throws are wrapped in Error with cause
const [err, data] = tryCatch(() => {
  throw "string error";
});
// err.message === "string error", err.cause === "string error"

// Thrown objects keep their own message
const [err, data] = tryCatch(() => {
  throw { message: "Not found", status: 404 };
});
// err.message === "Not found", err.cause is the original object
```

### Async functions

Returns `Promise<Result<T, E>>`:

```ts
const [err, data] = await tryCatch(async () => {
  const res = await fetch("/api");
  return res.json();
});
```

### Direct promises

Returns `Promise<Result<T, E>>`:

```ts
const [err, data] = await tryCatch(fetch("/api/data"));
const [err, data] = await tryCatch(Promise.resolve(42));
const [err, data] = await tryCatch(Promise.reject(new Error("fail")));
```

### Promise chains

Returns `Promise<Result<T, E>>`:

```ts
const [err, data] = await tryCatch(() => fetch("/api").then((r) => r.json()));
```

### Promise-like objects

Anything you can `await` works, including objects that aren't real `Promise` instances, such as the lazy query builders found in many ORMs:

```ts
const [err, users] = await tryCatch(db.select().from(usersTable));
```

### Functions that may be sync or async

`await` the result and you get the same tuple either way:

```ts
const [err, user] = await tryCatch(() => cache.get(id) ?? fetchUser(id));
```

### Promises as plain data

`tryCatch` awaits any promise your function returns. When you want the promise itself, return it inside an object:

```ts
const [err, box] = tryCatch(() => ({ pending: requestCache.read(key) }));
// box.pending is the cached promise, not its resolved value
```

### Cleanup

There is no `finally` option because you don't need one. `tryCatch` never throws, so the next line always runs. Put cleanup before any early return:

```ts
const [err, data] = await tryCatch(() => readAll(file));
await file.close();

if (err) return;
```

## Important Notes

Always wrap expressions that might throw in a function. This ensures the error is caught inside the try-catch scope:

```ts
// CORRECT
tryCatch(() => JSON.parse("{ malformed }"));

// INCORRECT — JSON.parse evaluates and throws before tryCatch is even called
tryCatch(JSON.parse("{ malformed }"));
```

Always `await` async work instead of chaining `.then()` on the result. If a non-`async` function throws before it returns its promise, `tryCatch` returns the failure tuple directly, which `await` handles and `.then()` does not:

```ts
// CORRECT, even if buildUrl() throws
const [err, res] = await tryCatch(() => fetch(buildUrl()));

// INCORRECT — there is no promise to chain on if buildUrl() throws
tryCatch(() => fetch(buildUrl())).then(([err, res]) => {});
```

### Framework redirects

Some frameworks implement redirects by throwing, such as `redirect()` in SvelteKit and Next.js. SvelteKit's `error()` works the same way. Inside `tryCatch` they are caught like any other throw, so the redirect never happens. Call them outside:

```ts
const [err, user] = await tryCatch(getUser(id));

if (err) error(500, "Could not load user");
if (!user) redirect(303, "/login");
```

If the code you are wrapping may redirect on its own, rethrow what it threw:

```ts
// SvelteKit: not an Error, so the original is in `cause`
if (err && (isRedirect(err.cause) || isHttpError(err.cause))) throw err.cause;

// Next.js: already an Error, so `err` is the original
if (err) unstable_rethrow(err);
```

## Types

All types are exported for use in your own type definitions:

```ts
import { tryCatch, type Result, type Success, type Failure } from "@dschz/try-catch";
```

They are defined as:

```ts
type Success<T> = [error: null, data: T];
type Failure<E extends Error = Error> = [error: E, data: null];
type Result<T, E extends Error = Error> = Success<T> | Failure<E>;
```

The return value is a tuple where one value will always be `null`:

```ts
const [error, data] = tryCatch(() => someOperation());

if (error) {
  // handle error
  return;
}

// data is available here
```

## Custom Error Types

```ts
class MyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MyError";
  }
}

const [err, data] = await tryCatch<MyType, MyError>(async () => doSomething());
```

The error type is an assertion, not a runtime check: anything else that gets thrown is still typed as `MyError`. Use `instanceof` when you need to be sure.

## License

MIT © [Daniel Sanchez](https://github.com/thedanchez)
