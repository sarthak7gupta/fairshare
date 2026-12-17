import { Karla, Rubik } from "next/font/google";

const marketDayDisplay = Rubik({
  subsets: ["latin"],
  variable: "--font-md-display",
  display: "swap",
});

const marketDayBody = Karla({
  subsets: ["latin"],
  variable: "--font-md-body",
  display: "swap",
});

export { marketDayDisplay, marketDayBody };
export const marketDayFontClassName = `${marketDayDisplay.variable} ${marketDayBody.variable}`;
