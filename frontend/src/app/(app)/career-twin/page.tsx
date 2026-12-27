import type { Metadata } from "next";
import { CareerTwinWorkspace } from "@/components/career-twin/CareerTwinWorkspace";

export const metadata: Metadata = {
  title: "Career Twin AI",
  description:
    "Your Career. Your Future. Personalised AI career intelligence, interactive pathway graph, skills network, readiness timeline, and career simulations backed by verified Work Proof evidence.",
};

export default function CareerTwinPage() {
  return <CareerTwinWorkspace />;
}
