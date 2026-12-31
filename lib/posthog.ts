import posthog from "posthog-js";

export function initPostHog() {
  if (typeof window === "undefined") return;
  if ((posthog as { __loaded?: boolean }).__loaded) return;
  posthog.init("phc_C2hRmq4uMUGzdypt5mNorYnoADgDPzkTooXAqF5M2Fo3", {
    api_host: "https://us.i.posthog.com",
    person_profiles: "identified_only",
    // What the privacy page promises: no cookies, no recordings, no page text (which would include addresses).
    persistence: "memory",
    autocapture: false,
    capture_heatmaps: false,
    disable_session_recording: true,
    respect_dnt: true,
  });
}

export { posthog };
