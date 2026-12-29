import "./setup-dom";

const rejectUnmockedRequest: typeof fetch = (input) =>
  Promise.reject(
    new TypeError(
      `Unmocked request in a test: ${input instanceof Request ? input.url : String(input)}`,
    ),
  );

globalThis.fetch = rejectUnmockedRequest;
