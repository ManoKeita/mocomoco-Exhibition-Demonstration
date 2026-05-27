import { AppProvider } from "@/state/AppContext";
import { Header } from "@/components/Header";
import { RecordBar } from "@/components/RecordBar";
import { ServiceColumn } from "@/components/ServiceColumn";
import { SERVICE_ORDER } from "@/lib/labels";

export default function Page() {
  return (
    <AppProvider>
      <div className="flex min-h-screen flex-col">
        <Header />
        <RecordBar />

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-6 pb-6 pt-3">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {SERVICE_ORDER.map((id) => (
              <ServiceColumn key={id} serviceId={id} />
            ))}
          </div>
        </main>
      </div>
    </AppProvider>
  );
}
