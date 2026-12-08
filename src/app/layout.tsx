import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ReduxProviders from "./providers";

export const metadata: Metadata = {
  title: "Mobile Gear",
  description: "E-commerce platform for mobile accessories.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ReduxProviders>
          <div
            data-test="app-container"
            className="min-h-screen bg-[#09090F] overflow-x-clip"
            suppressHydrationWarning
          >
            <Navbar />
            {children}
            <Footer />
          </div>
        </ReduxProviders>
      </body>
    </html>
  );
}
