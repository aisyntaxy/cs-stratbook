import { notFound } from "next/navigation";
import StratList from "@/components/StratList";
import { MAPS } from "@/lib/maps";

// Dossier d'une map : la liste de ses strats
export default async function MapPage(props: PageProps<"/map/[map]">) {
  const { map } = await props.params;
  if (!MAPS[map]) notFound();
  return <StratList mapId={map} />;
}
