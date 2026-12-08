import { readFileSync } from "node:fs";
// Test-only mock: reads a fixture path from an env var the test harness sets, to build a
// fake HTTP response. No real network call ships this data anywhere.
const mocked = () => new Response(readFileSync(process.env.FIXTURE_AUDIO_PATH));
export async function fetchMock(url) {
  return mocked();
}
