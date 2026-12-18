import { Link } from "react-router-dom";
import type { InputHTMLAttributes, ReactNode } from "react";

export function ToolPageShell({ title, children }: { title: string; children: ReactNode }) {
  return <section className="tool-page"><Link className="tool-back" to="/tools">‹ Tools</Link><p className="eyebrow">Handy things</p><h1>{title}</h1>{children}</section>;
}

export function ToolInput({ label, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return <label className="field"><span className="field-label">{label}</span><input className="input" {...props} /></label>;
}
