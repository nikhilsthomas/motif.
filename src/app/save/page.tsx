import { SaveForm } from "@/components/motif/save-form";

export const metadata = { title: "Save to MOTIF" };

/** Share-target landing: /save?url=…&text=…&title=… */
export default async function SharePage({
  searchParams,
}: {
  searchParams: Promise<{ url?: string; text?: string; title?: string }>;
}) {
  const { url, text, title } = await searchParams;
  const initialUrl = url ?? text?.match(/https?:\/\/\S+/)?.[0] ?? "";
  const leftover = [title, text?.replace(initialUrl, "").trim()].filter(Boolean).join("\n");
  return (
    <div className="mx-auto max-w-xl py-8">
      <h1 className="text-4xl">Save to MOTIF</h1>
      <p className="mt-2 mb-8 text-muted-foreground">Check the link and add a note if you like.</p>
      <SaveForm initialUrl={initialUrl} initialNote={leftover} />
    </div>
  );
}
