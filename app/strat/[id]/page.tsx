import StratEditor from "@/components/StratEditor";

export default async function StratPage(props: PageProps<"/strat/[id]">) {
  const { id } = await props.params;
  return <StratEditor id={id} />;
}
