"use client";

import Jazzicon, { jsNumberForAddress } from "react-jazzicon";

export default function Jazz() {
  return <Jazzicon diameter={60} seed={jsNumberForAddress("11111")} />;
}
