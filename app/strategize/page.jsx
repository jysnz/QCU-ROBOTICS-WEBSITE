import StrategyBoard from "./StrategyBoard";
import "./strategize.css";

export const metadata = {
  title: "Strategize",
  description: "Arrange four alliance robots on the VEX Push Back field to plan match strategy.",
  alternates: { canonical: "/strategize" },
};

export default function StrategizePage() {
  return (
    <main className="strategy-page mx-auto grid max-w-[760px] grid-rows-[auto_minmax(0,1fr)] gap-2 px-3 py-3 sm:px-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Strategize</h1>
        <p className="text-sm text-slate-400">VEX Push Back · 12 × 12 ft</p>
      </div>
      <StrategyBoard />
    </main>
  );
}
