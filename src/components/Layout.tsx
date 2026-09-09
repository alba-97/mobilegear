"use client";

import React from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <div className="flex flex-col min-h-screen w-full">
      <Navbar />
      <main className="flex-grow w-full px-4 py-8 bg-[#09090F]">
        {children}
      </main>
      <Footer />
    </div>
  );
};

export default Layout;
