import { EVENT_TITLE, LOGO_SRC } from "@/lib/config";

type Props = { size?: "sm" | "lg"; right?: React.ReactNode };

// Logo slot: public/logo.svg. Copper rule under the header is a brand accent.
export default function Header({ size = "sm", right }: Props) {
  const lg = size === "lg";
  return (
    <header className={`flex items-center gap-4 border-b-4 border-accent-light bg-surface-raised ${lg ? "px-10 py-3" : "px-4 py-2"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO_SRC} alt="ISNF logo" className={lg ? "h-20 w-auto" : "h-11 w-auto"} />
      <h1 className={`font-bold text-brand ${lg ? "text-5xl" : "text-xl"}`}>{EVENT_TITLE}</h1>
      {right && <div className="ml-auto">{right}</div>}
    </header>
  );
}
