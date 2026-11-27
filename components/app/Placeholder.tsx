import { Card, PageHeader } from "@/components/ui";

export function Placeholder({ title, subtitle, note }: { title: string; subtitle: string; note: string }) {
  return (
    <>
      <PageHeader title={title} subtitle={subtitle} />
      <Card>
        <p className="text-muted">{note}</p>
      </Card>
    </>
  );
}
