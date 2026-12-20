// Runs once when the Next.js server boots. The Node-only scheduler lives in a
// separate module so it is never bundled for the edge runtime.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./scheduler");
  }
}
