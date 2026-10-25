import { CANONICALIZATION_PROFILE, FINGERPRINT_ALGORITHM, type FingerprintVerifier, type ReportSnapshot } from "../contracts";
import { canonicalize } from "./canonical";

const contentOf = (snapshot: ReportSnapshot): Omit<ReportSnapshot, "fingerprint"> => {
  const copy = { ...snapshot } as Record<string, unknown>;
  delete copy.fingerprint;
  return copy as Omit<ReportSnapshot, "fingerprint">;
};

const sha256 = async (text: string): Promise<string> => {
  const digest = await crypto.subtle.digest(FINGERPRINT_ALGORITHM, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const fingerprintContent = async (snapshot: Omit<ReportSnapshot, "fingerprint">): Promise<string> =>
  sha256(canonicalize(snapshot));

export const fingerprintVerifier: FingerprintVerifier = Object.freeze({
  algorithm: FINGERPRINT_ALGORITHM,
  profile: CANONICALIZATION_PROFILE,
  recompute: fingerprintContent,
  async assertMatches(snapshot: ReportSnapshot) {
    if ((await fingerprintContent(contentOf(snapshot))) !== snapshot.fingerprint)
      throw new Error("REPORT_FINGERPRINT_MISMATCH");
  },
});

export const attachFingerprint = async (
  content: Omit<ReportSnapshot, "fingerprint">,
): Promise<ReportSnapshot> => Object.freeze({ ...content, fingerprint: await fingerprintContent(content) });
