import Link from "next/link";

export default function NotFound() {
  return (
    <main className="blank">
      <h1>Nothing here</h1>
      <p>This page doesn't exist, or it belongs to someone else's browser. Roles are private to the browser that made them.</p>
      <Link href="/" className="button primary">Go to your roles</Link>
    </main>
  );
}
