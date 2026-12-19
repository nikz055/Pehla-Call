import { Check, Phone } from "lucide-react";

/** The product in one picture: a line in a resume becomes a name on the call list. Fictional people. */
export function Showcase() {
  return (
    <div className="showcase" aria-hidden="true">
      <div className="page page-back" />
      <div className="page page-mid" />
      <div className="page page-front">
        <b>Sana Qureshi</b>
        <small>Computer science student, Hyderabad</small>
        <p>MessMate: a menu and feedback app for my hostel. <mark>430 students use it each week.</mark> Express, MongoDB, React.</p>
        <p>I write specs first, then <mark>pair with Copilot and ChatGPT.</mark></p>
        <i /><i /><i />
      </div>
      <div className="showcase-card">
        <span className="avatar">SQ</span>
        <span><b>Call Sana first</b><small>Shipped a product with real users</small></span>
        <span className="showcase-phone"><Phone /></span>
      </div>
      <div className="showcase-proof"><Check /> Quote found in resume</div>
    </div>
  );
}
