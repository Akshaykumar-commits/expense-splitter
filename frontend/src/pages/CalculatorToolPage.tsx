import { useState } from "react";
import { ToolPageShell } from "../components/ToolPageShell";

function calculate(source: string): number {
  const tokens = source.match(/\d+(?:\.\d*)?|[+−×÷%]/g) ?? [];
  if (tokens.join("") !== source.replaceAll(" ", "") || tokens.length === 0) throw new Error("Invalid calculation");
  let index = 0;
  const factor = (): number => {
    let sign = 1;
    if (tokens[index] === "−") { sign = -1; index += 1; }
    const valueToken = tokens[index++];
    if (!valueToken || !/^\d/.test(valueToken)) throw new Error("Invalid calculation");
    let value = sign * Number(valueToken);
    while (tokens[index] === "%") { value /= 100; index += 1; }
    return value;
  };
  const term = (): number => {
    let value = factor();
    while (tokens[index] === "×" || tokens[index] === "÷") {
      const operator = tokens[index++];
      const right = factor();
      value = operator === "×" ? value * right : value / right;
    }
    return value;
  };
  const expression = (): number => {
    let value = term();
    while (tokens[index] === "+" || tokens[index] === "−") {
      const operator = tokens[index++];
      const right = term();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  };
  const result = expression();
  if (index !== tokens.length || !Number.isFinite(result)) throw new Error("Invalid calculation");
  return result;
}

const keys = ["AC", "±", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "⌫", "0", ".", "="];

export function CalculatorToolPage() {
  const [expression, setExpression] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [error, setError] = useState(false);
  const press = (key: string) => {
    setError(false);
    if (key === "AC") { setExpression(""); return; }
    if (key === "⌫") { setExpression((value) => value.slice(0, -1)); return; }
    if (key === "±") {
      setExpression((value) => value.replace(/(-?\d*\.?\d+)$/, (last) => last.startsWith("-") ? last.slice(1) : `−${last}`));
      return;
    }
    if (key === "=") {
      try {
        const result = calculate(expression);
        const formatted = Number(result.toPrecision(12)).toString();
        setHistory((items) => [`${expression} = ${formatted}`, ...items].slice(0, 10));
        setExpression(formatted.replace(/-/g, "−"));
      } catch { setError(true); }
      return;
    }
    setExpression((value) => {
      if (["+", "−", "×", "÷"].includes(key) && /[+−×÷]$/.test(value)) return value.slice(0, -1) + key;
      return value + key;
    });
  };
  return <ToolPageShell title="Calculator">
    <div className="panel calculator-panel">
      <output className={`calculator-display ${error ? "calculator-error" : ""}`} aria-live="polite">{error ? "Check your calculation" : expression || "0"}</output>
      <div className="calculator-keypad">{keys.map((key) => <button className={`calculator-key ${["÷", "×", "−", "+", "="].includes(key) ? "calculator-key-accent" : ""} ${key === "0" ? "calculator-key-zero" : ""}`} type="button" key={key} onClick={() => press(key)}>{key}</button>)}</div>
    </div>
    {history.length > 0 ? <div className="panel"><h2>Recent calculations</h2><ul className="calculator-history">{history.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul></div> : null}
  </ToolPageShell>;
}
