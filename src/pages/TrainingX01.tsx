import X01Arena from "@/components/training/X01Arena";
import { useAuth } from "@/hooks/useAuth";

export default function TrainingX01() {
  const { profile } = useAuth();
  return <X01Arena initialPlayerName={profile?.display_name ?? ""} />;
}
