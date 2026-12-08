import Header from "@/components/Header";
import DisplayClient from "./DisplayClient";

export default function DisplayPage() {
  return (
    <main className="flex h-screen flex-col overflow-hidden">
      <Header size="lg" />
      <DisplayClient />
    </main>
  );
}
