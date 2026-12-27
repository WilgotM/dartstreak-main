export const isTV =
  typeof window !== "undefined" &&
  (/\bDartTV\/1\b/i.test(navigator.userAgent) ||
    new URLSearchParams(location.search).get("tv") === "1");
