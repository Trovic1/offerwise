import { OfferWise } from "@/components/OfferWise";
import { ToastProvider } from "@/components/fx/Toasts";

export default function Home() {
  return (
    <ToastProvider>
      <OfferWise />
    </ToastProvider>
  );
}
