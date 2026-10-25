import { CANONICALIZATION_PROFILE, FINGERPRINT_ALGORITHM, type DealState, type FingerprintVerifier, type ReportSnapshot, type RuleSet } from "../contracts";
import { canonicalize } from "./canonical";

const REPORT_DOMAIN = "earnings-proof/report/v1\n";
const RECONCILIATION_DOMAIN = "earnings-proof/reconciliation-input/v1\n";
const FIXTURE_DOMAIN = "earnings-proof/fixture/v1\n";
const rightRotate = (value: number, amount: number): number => (value >>> amount) | (value << (32 - amount));
const constants = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
] as const;

export const sha256Hex = (text: string): string => {
  const bytes = Array.from(new TextEncoder().encode(text));
  const bitLength = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const high = Math.floor(bitLength / 0x100000000);
  const low = bitLength >>> 0;
  for (let shift = 24; shift >= 0; shift -= 8) bytes.push((high >>> shift) & 255);
  for (let shift = 24; shift >= 0; shift -= 8) bytes.push((low >>> shift) & 255);
  const hash = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  for (let offset = 0; offset < bytes.length; offset += 64) {
    const words = new Array<number>(64).fill(0);
    for (let index = 0; index < 16; index++) {
      const at = offset + index * 4;
      words[index] = ((bytes[at] ?? 0) << 24) | ((bytes[at+1] ?? 0) << 16) | ((bytes[at+2] ?? 0) << 8) | (bytes[at+3] ?? 0);
    }
    for (let index = 16; index < 64; index++) {
      const x = words[index-15] ?? 0, y = words[index-2] ?? 0;
      const s0 = rightRotate(x,7) ^ rightRotate(x,18) ^ (x >>> 3);
      const s1 = rightRotate(y,17) ^ rightRotate(y,19) ^ (y >>> 10);
      words[index] = (((words[index-16] ?? 0) + s0 + (words[index-7] ?? 0) + s1) | 0);
    }
    let [a,b,c,d,e,f,g,h] = hash as [number,number,number,number,number,number,number,number];
    for (let index = 0; index < 64; index++) {
      const s1 = rightRotate(e,6)^rightRotate(e,11)^rightRotate(e,25);
      const choice = (e&f)^(~e&g);
      const temp1 = (h+s1+choice+(constants[index] ?? 0)+(words[index] ?? 0))|0;
      const s0 = rightRotate(a,2)^rightRotate(a,13)^rightRotate(a,22);
      const majority = (a&b)^(a&c)^(b&c);
      const temp2 = (s0+majority)|0;
      h=g;g=f;f=e;e=(d+temp1)|0;d=c;c=b;b=a;a=(temp1+temp2)|0;
    }
    hash[0]=((hash[0]??0)+a)|0;hash[1]=((hash[1]??0)+b)|0;hash[2]=((hash[2]??0)+c)|0;hash[3]=((hash[3]??0)+d)|0;
    hash[4]=((hash[4]??0)+e)|0;hash[5]=((hash[5]??0)+f)|0;hash[6]=((hash[6]??0)+g)|0;hash[7]=((hash[7]??0)+h)|0;
  }
  return hash.map((word)=> (word>>>0).toString(16).padStart(8,"0")).join("");
};

export const domainHash = (domain: string, value: unknown): string => sha256Hex(domain + canonicalize(value));
const contentOf = (snapshot: ReportSnapshot): Omit<ReportSnapshot,"fingerprint"> => {
  const copy={...snapshot} as Record<string,unknown>; delete copy.fingerprint;
  return copy as Omit<ReportSnapshot,"fingerprint">;
};
export const fingerprintContentSync = (snapshot: Omit<ReportSnapshot,"fingerprint">): string => domainHash(REPORT_DOMAIN,snapshot);
export const fingerprintContent = async (snapshot: Omit<ReportSnapshot,"fingerprint">): Promise<string> => fingerprintContentSync(snapshot);
export const assertFingerprintSync = (snapshot: ReportSnapshot): void => {
  if (fingerprintContentSync(contentOf(snapshot)) !== snapshot.fingerprint) throw new Error("REPORT_FINGERPRINT_MISMATCH");
};
export const fingerprintVerifier: FingerprintVerifier=Object.freeze({
  algorithm:FINGERPRINT_ALGORITHM,profile:CANONICALIZATION_PROFILE,
  recompute:fingerprintContent,
  async assertMatches(snapshot:ReportSnapshot){assertFingerprintSync(snapshot);},
});
export const attachFingerprint=async(content:Omit<ReportSnapshot,"fingerprint">):Promise<ReportSnapshot> =>
  Object.freeze({...content,fingerprint:fingerprintContentSync(content)});
export const reconciliationInputHash=(state:DealState,ruleSet:RuleSet):string => domainHash(RECONCILIATION_DOMAIN,{
  deal:state.deal,fixtureId:state.fixtureId,fixtureHash:state.fixtureHash,claims:state.claims,documents:state.documents,
  facts:state.facts,ruleSet,
});
export const fixtureContentHash=(value:unknown):string=>domainHash(FIXTURE_DOMAIN,value);
