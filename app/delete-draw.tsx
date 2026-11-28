"use client";

export default function DeleteDraw({ slug, name }: { slug: string; name: string }) {
  async function del() {
    if (!confirm(`Delete "${name}"? Its teams and leaders will be gone for good.`)) return;
    const res = await fetch(`/api/draws/${slug}`, { method: "DELETE" });
    if (res.ok) location.reload(); else alert("Could not delete. Try again.");
  }
  return <button type="button" className="link del" onClick={del} aria-label={`Delete ${name}`}>Delete</button>;
}
