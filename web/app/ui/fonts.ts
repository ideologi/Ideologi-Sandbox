import { Anybody, Lusitana, Figtree } from "next/font/google";

export const figtree = Figtree({ subsets: ["latin"] });

export const anybody = Anybody({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-anybody",
});

export const lusitana = Lusitana({
  weight: ["400", "700"],
  subsets: ["latin"],
});
