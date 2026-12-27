"use client";

import { useEffect } from "react";

/** Forwards a sign-in result that landed on the home page to the sign-in page. */
export function AuthReturn() {
  useEffect(() => {
    const { hash } = window.location;
    if (/[#&](access_token|error_description)=/.test(hash)) {
      window.location.replace(`/sign-in${hash}`);
    }
  }, []);
  return null;
}
