import GirisFormu from "./GirisFormu";

export default async function GirisSayfasi({ searchParams }: { searchParams: Promise<{ davet?: string }> }) {
  const { davet } = await searchParams;
  return <GirisFormu davetGecersiz={davet === "gecersiz"} />;
}
