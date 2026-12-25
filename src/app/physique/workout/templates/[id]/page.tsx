import { notFound } from "next/navigation";
import { loadTemplate } from "@/features/physique/workout/data";
import { TemplateEditor } from "@/features/physique/workout/template-editor";

export default async function TemplatePage({ params }: PageProps<"/physique/workout/templates/[id]">) {
  const data = await loadTemplate((await params).id);
  if (!data) notFound();
  return <TemplateEditor {...data} />;
}
