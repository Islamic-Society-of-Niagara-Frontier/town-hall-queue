import { EVENT_TITLE, LOGO_SRC } from "@/lib/config";

type Props = { size?: "sm" | "lg"; right?: React.ReactNode };

export default function Header({ size = "sm", right }: Props) {
  const lg = size === "lg";
  return (
    <header className={`flex items-center gap-4 border-b border-ink/10 bg-surface-raised ${lg ? "px-10 py-5" : "px-4 py-3"}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={LOGO_SRC} alt="Logo" className={lg ? "h-14 w-auto" : "h-8 w-auto"} />
      <h1 className={`font-bold ${lg ? "text-5xl" : "text-xl"}`}>{EVENT_TITLE}</h1>
      {right && <div className="ml-auto">{right}</div>}
    </header>
  );
}
