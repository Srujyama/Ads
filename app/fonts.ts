import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";

export const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--f-display" });
export const text = Geist({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--f-text" });
export const mono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-mono" });
