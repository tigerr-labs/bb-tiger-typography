// The plugin's settings page (Settings → Installed plugins → Tiger
// Typography): the current values at a glance and a button to the
// Typography page in the sidebar, where the editor lives.
import { useEffect } from "react";
import { useBbNavigate, useRpc } from "@get-bb/plugin-sdk/app";
import { Button } from "@/components/ui/button";
import type { rpcContract } from "../server";
import { setSavedTypography, useTypographySnapshot } from "../store";
import { PANEL_PATH, ROLES, customizedRegions, normalizeTypography } from "../typography";

export function TypographyOverview() {
  const rpc = useRpc<typeof rpcContract>();
  const navigate = useBbNavigate();
  const { saved } = useTypographySnapshot();

  useEffect(() => {
    if (saved !== null) return;
    rpc.call("typography_get").then(
      (value) => setSavedTypography(normalizeTypography(value)),
      () => {
        // The page shows "Loading…" until the overlay or a retry fills it in.
      },
    );
  }, [saved === null, rpc]);

  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {ROLES.map((role) => {
          const font = saved === null ? "Loading…" : saved[role.fontKey] || "Theme default";
          const size = role.sizeKey === null || saved === null ? null : saved[role.sizeKey];
          const areas = role.id === "ui" && saved !== null ? customizedRegions(saved).length : 0;
          return (
            <div key={role.id} className="contents">
              <dt className="text-muted-foreground">{role.title}</dt>
              <dd className="text-foreground">
                <span style={saved?.[role.fontKey] ? { fontFamily: `var(${role.token})` } : undefined}>{font}</span>
                {size !== null ? <span className="text-muted-foreground"> · {size} px</span> : null}
                {areas > 0 ? <span className="text-muted-foreground"> · {areas} {areas === 1 ? "area" : "areas"} with their own font or size</span> : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <Button type="button" size="sm" onClick={() => navigate.toPluginPanel(PANEL_PATH)}>
        Open Typography
      </Button>
      <p className="text-xs text-muted-foreground">
        Typography is also in the sidebar, and on the command line as <code>bb tiger-typography</code>.
      </p>
    </div>
  );
}
