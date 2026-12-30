import { useNavigate } from "react-router-dom";
import { Button } from "../components/Button";

const WELCOME_KEY = "expense-splitter-welcome-seen";

export function WelcomePage() {
  const navigate = useNavigate();
  function getStarted() {
    localStorage.setItem(WELCOME_KEY, "true");
    navigate("/home", { replace: true });
  }
  return <main className="narrow welcome-page">
    <img className="welcome-brand-mark" src="/splitter-brand-v2.svg" alt="" />
    <p className="eyebrow">A clearer way to keep track</p>
    <h1>Welcome to Expense Splitter</h1>
    <div className="welcome-cards">
      <article className="welcome-card"><span aria-hidden="true">⇄</span><h2>Split bills with friends</h2><p>Share group expenses and settle up together.</p></article>
      <article className="welcome-card"><span aria-hidden="true">₹</span><h2>Track your own spending</h2><p>Keep personal spending private and easy to follow.</p></article>
      <article className="welcome-card"><span aria-hidden="true">✦</span><h2>Use handy tools</h2><p>Find reminders and helpful ways to stay organized.</p></article>
    </div>
    <Button className="button-wide" onClick={getStarted}>Get started</Button>
  </main>;
}
