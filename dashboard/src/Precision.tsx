/** How exact a point is, so an estimate is not taken for the place itself. */
import { RiBuilding2Line, RiMapPinUserLine, RiCommunityLine, RiRoadMapLine, RiFocus3Line } from "@remixicon/react";
import { cx } from "@/utils/cx";
import { Hint } from "./marks";

const OF = {
  building: [RiBuilding2Line, "Exact place", "text-accent-500"],
  street: [RiRoadMapLine, "Somewhere on the street", "text-accent-500"],
  area: [RiCommunityLine, "Somewhere in the area", "text-chart-8"],
  district: [RiFocus3Line, "Estimate: the district's centre", "text-chart-8"],
  picked: [RiMapPinUserLine, "Picked on the map", "text-accent-500"],
} as const;

export function Precision({ match }: { match: string }) {
  const found = OF[match.toLowerCase() as keyof typeof OF];
  if (!found) return null;
  const [Icon, label, tone] = found;
  return <Hint label={label}><span className="grid shrink-0 place-items-center"><Icon role="img" aria-label={label} className={cx("size-4.5", tone)} /></span></Hint>;
}
