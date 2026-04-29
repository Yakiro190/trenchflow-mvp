import { Dashboard } from "@/components/dashboard";

export default function AppTerminalPage({ searchParams }: { searchParams?: { address?: string } }) {
  return <Dashboard initialAddressFromQuery={searchParams?.address} />;
}
