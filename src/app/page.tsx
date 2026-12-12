import { FaultlineWorkspace } from "@/components/FaultlineWorkspace";
import {
  getAmplifyBackendConfig,
  getServerSession,
  listIncidents
} from "@/lib/amplify-backend";

export default async function HomePage() {
  const cfg = getAmplifyBackendConfig();
  const session = await getServerSession();
  const { mode, incidents } = await listIncidents(session.accessToken);

  return (
    <FaultlineWorkspace
      initialIncidents={incidents}
      backendMode={mode}
      backendConfigured={cfg.configured}
      initialUser={session.user}
    />
  );
}

