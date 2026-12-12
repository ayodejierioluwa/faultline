import { notFound } from "next/navigation";
import { ShareReportView } from "@/components/ShareReportView";
import { getIncidentBySlug, getServerSession } from "@/lib/amplify-backend";

export default async function ShareReportPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getServerSession();
  const { incident } = await getIncidentBySlug(slug, session.accessToken);

  if (!incident) {
    notFound();
  }

  return <ShareReportView incident={incident} />;
}

