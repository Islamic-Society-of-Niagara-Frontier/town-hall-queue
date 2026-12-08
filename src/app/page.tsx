import Header from "@/components/Header";
import DisplayClient from "./DisplayClient";

export default function DisplayPage() {
  // Big screens (lg+): fixed, no scrolling. Small screens: the page scrolls.
  return (
    <main className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden">
      <Header size="lg" />
      <DisplayClient />
    </main>
  );
}
