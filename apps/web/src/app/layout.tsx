import type { Metadata } from "next";
import "./styles.css";
export const metadata: Metadata = { title: { default: "Earnings Proof", template: "%s · Earnings Proof" }, description: "A synthetic-first earnings reconciliation workspace.", robots:{index:true,follow:true} };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){return <html lang="en"><body>{children}</body></html>}
