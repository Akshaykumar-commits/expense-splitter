import { Link } from "react-router-dom";

const tools = [
  { path: "/tools/calculator", icon: "+−", title: "Calculator", detail: "Quick everyday calculations." },
  { path: "/tools/gst", icon: "%", title: "GST calculator", detail: "Add or remove GST from an amount." },
  { path: "/tools/emi", icon: "₹", title: "EMI calculator", detail: "Estimate a monthly loan payment." },
  { path: "/tools/bill-split", icon: "⇄", title: "Bill splitter", detail: "Share a bill and optional tip." },
  { path: "/tools/converter", icon: "↔", title: "Currency converter", detail: "Convert with a rate you provide." },
];

export function ToolsPage() {
  return <section className="tools-page">
    <p className="eyebrow">Handy things</p>
    <h1>Tools</h1>
    <div className="tools-grid">
      {tools.map((tool) => <Link className="tool-card" to={tool.path} key={tool.path}>
        <span className="tool-icon" aria-hidden="true">{tool.icon}</span>
        <span><strong>{tool.title}</strong><small>{tool.detail}</small></span>
        <span aria-hidden="true">›</span>
      </Link>)}
    </div>
  </section>;
}
