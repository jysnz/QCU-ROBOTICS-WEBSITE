import StrategyBoard from "./StrategyBoard";
import "./strategize.css";

export const metadata = {
  title: "Strategize",
  description: "Plan match strategy on the VEX U Override field with draggable robots, match loaders, and live scoring.",
  alternates: { canonical: "/strategize" },
};

export default function StrategizePage() {
  return (
    <main className="strategy-page mx-auto grid w-full max-w-[1440px] px-2 py-2 sm:px-4">
      <StrategyBoard />
    </main>
  );
}
