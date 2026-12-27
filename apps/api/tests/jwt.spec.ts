import { describe, expect, it } from "vitest";
import { decodeJwtPayload } from "../src/modules/identity/jwt";

function fakeJwt(payload: object): string {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.${encode({ sig: "x" })}`;
}

describe("decodeJwtPayload", () => {
  it("reads sub and aal from a well-formed token", () => {
    const payload = decodeJwtPayload(
      fakeJwt({ sub: "11111111-1111-1111-1111-111111111111", aal: "aal2" }),
    );
    expect(payload?.sub).toBe("11111111-1111-1111-1111-111111111111");
    expect(payload?.aal).toBe("aal2");
  });

  it("returns null for malformed tokens", () => {
    expect(decodeJwtPayload("not-a-jwt")).toBeNull();
    expect(decodeJwtPayload("a.b")).toBeNull();
    expect(decodeJwtPayload("a..c")).toBeNull();
    expect(decodeJwtPayload("a.!!!.c")).toBeNull();
  });
});
