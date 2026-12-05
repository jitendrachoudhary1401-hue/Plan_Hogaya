import React from 'react';
import { HeroSearchSection } from '@/components/landing/HeroSearchSection';
import { ConnectedJourneyPreview } from '@/components/landing/ConnectedJourneyPreview';
import { RecoveryDemoSection } from '@/components/landing/RecoveryDemoSection';
import { EcosystemSections } from '@/components/landing/EcosystemSections';

export default function HomePage() {
  return (
    <div>
      <HeroSearchSection />
      <ConnectedJourneyPreview />
      <RecoveryDemoSection />
      <EcosystemSections />
    </div>
  );
}
