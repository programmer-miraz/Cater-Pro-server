// Async controller-ke error-handler middleware-e pathanoar jonno choto wrapper.
export const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
