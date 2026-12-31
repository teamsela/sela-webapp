import React from "react";

import { ToolTip } from "../Toolbar/ToolbarButton";

/**
 * A hover tooltip for the passage's own buttons (strophe selector, note,
 * collapse, stanza collapse), drawn like the toolbar's. Each button gets its
 * own hover group, so only the hovered one shows its tip.
 */
export const PassageTip = ({ text, wrap, edge, children }: { text: string; wrap?: boolean; edge?: "left" | "right"; children: React.ReactNode }) => (
  <span className="group relative inline-flex">
    {children}
    <ToolTip text={text} wrap={wrap} edge={edge} />
  </span>
);
