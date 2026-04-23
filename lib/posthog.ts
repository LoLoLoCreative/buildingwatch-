import posthog from "posthog-js";

export function initPostHog() {
  if (typeof window === "undefined") return;
  if ((posthog as { __loaded?: boolean }).__loaded) return;
  posthog.init("phc_C2hRmq4uMUGzdypt5mNorYnoADgDPzkTooXAqF5M2Fo3", {
    api_host: "https://us.i.posthog.com",
    person_profiles: "identified_only",
  });
}

export { posthog };
