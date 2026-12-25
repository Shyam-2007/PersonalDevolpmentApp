import { PastCheckInScreen } from "@/features/physique/check-in/screens";

export default async function PastCheckInPage({ params }: { params: Promise<{ id: string }> }) {
  return <PastCheckInScreen id={(await params).id} />;
}
