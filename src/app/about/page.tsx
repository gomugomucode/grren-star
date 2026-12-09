import { Metadata } from "next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import PageHeader from "@/components/PageHeader";
import AboutSection from "@/components/AboutSection";
import BrandsStrip from "@/components/BrandsStrip";
import TrustSection from "@/components/TrustSection";
import { aboutPageContent } from "@/lib/about";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: `About Us | ${siteConfig.name}`,
  description: aboutPageContent.metaDescription,
  alternates: {
    canonical: new URL("/about", siteConfig.siteUrl).toString(),
  },
};

export default function AboutPage() {
  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900 overflow-x-hidden font-sans">
      <Navbar />

      <main className="flex-grow">
        <PageHeader 
          title={aboutPageContent.title}
          subtitle={aboutPageContent.subtitle}
        />

        <AboutSection />
        <BrandsStrip />
        <TrustSection />
      </main>

      <Footer />
    </div>
  );
}
