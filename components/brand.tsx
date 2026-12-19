import Link from "next/link";

export function Brand() {
  return (
    <Link href="/" className="brand">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M7 5h10.500a7.500 7.500 0 0 1 0 15H12.500v7H7zM12.500 10v5h4.500a2.500 2.500 0 0 0 0-5z" fill="currentColor" fillRule="evenodd" />
        <circle cx="23" cy="24" r="3.500" fill="#ffe25a" />
      </svg>
      Pehla Call
    </Link>
  );
}
