import { PageHeader } from "@lootlog/ui/components/page-header";
import { createFileRoute } from "@tanstack/react-router";
import { ToggleRight } from "lucide-react";
import { PlatformFeatureSwitch } from "@/components/platform-feature-switch";
import { Section } from "@/components/section";
import { featureText, text } from "@/lib/messages";
import { listPlatformFeatures } from "@/server/platform-features";

export const Route = createFileRoute("/features")({
  loader: () => listPlatformFeatures(),
  component: FeaturesPage,
});

function FeaturesPage() {
  const features = Route.useLoaderData();

  return (
    <>
      <PageHeader
        icon={ToggleRight}
        title={text.featuresHeading}
        description={text.featuresDescription}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {features.map((state) => (
          <Section
            key={state.feature}
            id={`feature-${state.feature}`}
            title={featureText[state.feature].name}
            description={featureText[state.feature].description}
          >
            <PlatformFeatureSwitch state={state} />
          </Section>
        ))}
      </div>
    </>
  );
}
