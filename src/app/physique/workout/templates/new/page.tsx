import { TemplateEditor } from "@/features/physique/workout/template-editor";
import { requireUser } from "@/lib/db/server";

export default async function NewTemplatePage() {
  await requireUser();
  return <TemplateEditor template={null} exercises={{}} />;
}
