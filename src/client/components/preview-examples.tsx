import { Cards } from "@/client/components/examples/pages/cards/cards";

import BarChart from "./examples/pages/cards/charts/chart-bar-mixed";
import LineChart from "./examples/pages/cards/charts/chart-line-multiple";
import DonutChart from "./examples/pages/cards/charts/chart-pie-donut";

export function PreviewExamples() {
  return (
    <div data-theme-demo>
      <Cards />
      <section
        aria-label="Chart samples"
        className="mt-6 grid items-start gap-6 @2xl:grid-cols-2 @5xl:grid-cols-3"
      >
        <BarChart />
        <LineChart />
        <DonutChart />
      </section>
    </div>
  );
}
