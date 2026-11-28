import Script from "next/script";
import { notFound } from "next/navigation";
import { getDrawView } from "@/lib/draws";
import { STAGE_MARKUP } from "@/lib/stage-markup";

export const dynamic = "force-dynamic";

// The draw screen: static markup plus public/stage.js, with this draw's saved state handed over as JSON.
export default async function DrawPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const view = await getDrawView(slug);
  if (!view) notFound();
  const json = JSON.stringify(view).replace(/</g, "\\u003c");
  return (
    <>
      {/* stage.js changes this markup, so React must not compare it with the server copy */}
      <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: STAGE_MARKUP }} />
      <script id="draw-data" type="application/json" dangerouslySetInnerHTML={{ __html: json }} />
      {/* runs after React has hydrated, so the two never touch the same DOM at the same time */}
      <Script src="/stage.js" strategy="afterInteractive" />
    </>
  );
}
