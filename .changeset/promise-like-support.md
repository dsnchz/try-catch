---
"@dschz/try-catch": minor
---

Support every awaitable and make error wrapping more robust.

**Fixed**

- `tryCatch` now recognizes any promise-like object, not just instances of `Promise`. Lazy
  query builders and promises from another realm used to fail with
  `TypeError: input is not a function` when passed directly. When returned from a function
  they were handed back un-awaited as `[null, query]`, so a failure looked like a success.
- `tryCatch` no longer throws when the thrown value cannot be converted to a string, such as
  `Object.create(null)`, or rejects every operation, such as a revoked proxy.

**Added**

- `tryCatch` accepts functions typed `() => T | Promise<T>`. `await` the result to get the
  same tuple either way.
- `llms.txt`, a guide to every use case for coding agents, ships with the package.

**Changed**

- If a function passed to `tryCatch` returns an object with a `then` method, that object is
  now awaited. To get the object itself, return it inside another object:
  `tryCatch(() => ({ query }))`.
- A thrown non-`Error` object with a string `message` now keeps that message instead of
  becoming `"[object Object]"`. The original value is still available as `error.cause`.
- The package can now be loaded with `require()` on Node versions that support requiring ES
  modules. It is still ESM-only.
- The package is marked as free of side effects, so bundlers can drop it when unused.
