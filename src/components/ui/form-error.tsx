import { Icon } from "./icon";

/** A plain-word problem message with a peach border. */
export function FormError({ children }: { children: string | null }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-center gap-2 rounded-field border-2 border-peach px-3 py-2.5">
      <Icon name="warning" className="text-peach" /> {children}
    </p>
  );
}
