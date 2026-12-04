import { DeveloperApiSection } from '../components/landing/DeveloperApiSection';
import { FairnessSection } from '../components/landing/FairnessSection';
import { HeroSection } from '../components/landing/HeroSection';
import { ModelPipelineSection } from '../components/landing/ModelPipelineSection';
import { Navbar } from '../components/landing/Navbar';
import { PricingAndFaqSection } from '../components/landing/PricingAndFaqSection';
import { TeamFooter } from '../components/landing/TeamFooter';
import { UseCasesSection } from '../components/landing/UseCasesSection';

export function LandingPage() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main>
        <HeroSection />
        <ModelPipelineSection />
        <UseCasesSection />
        <DeveloperApiSection />
        <FairnessSection />
        <PricingAndFaqSection />
      </main>
      <TeamFooter />
    </div>
  );
}
