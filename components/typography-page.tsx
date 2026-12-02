// The Typography page behind the sidebar icon: the editor and the preview on
// one scrolling page. bb renders the title bar (plugin icon + "Typography");
// the component owns the body below it with no host padding.
import type { PluginNavPanelProps } from "@get-bb/plugin-sdk/app";
import { TypographyPreview } from "./typography-preview";
import { TypographySettings } from "./typography-settings";

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function TypographyPage(_props: PluginNavPanelProps) {
  return (
    <div className="h-full min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto box-border w-full max-w-3xl space-y-8 px-4 pb-6 pt-3 md:px-5 md:pt-4">
        <Section title="Fonts and sizes" description="Pick a font for each part of bb. Changes preview in this window until you save them.">
          <TypographySettings />
        </Section>
        <Section title="Preview" description="bb's own renderers, drawn with the values above.">
          <TypographyPreview />
        </Section>
      </div>
    </div>
  );
}
