import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useMatch } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { User } from "../api/types";

export function Layout() {
  const nestedGroupMatch = useMatch("/groups/:groupId/*");
  const groupMatch = useMatch("/groups/:groupId");
  const groupId = nestedGroupMatch?.params.groupId ?? groupMatch?.params.groupId;
  const [user, setUser] = useState<User | null>(null);
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [activeAddTab, setActiveAddTab] = useState<"personal" | "split">("personal");
  const isWelcome = Boolean(useMatch("/welcome"));

  useEffect(() => {
    if (!getCurrentUserId()) return;
    void api.getMe().then(setUser).catch(() => setUser(null));
  }, []);

  const firstName = user?.name.trim().split(/\s+/)[0] || "there";
  const initials = user?.name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0).toUpperCase()).join("") || "ES";
  return (
    <div className={`app-shell paytm-shell ${groupId ? "has-group-nav" : ""}`}>
      <nav className="paytm-rail" aria-label="Main sections">
        <Link to="/home" className="paytm-rail-brand"><img src="/splitter-brand-v2.svg" alt="" /><span>Expense Splitter</span></Link>
        <NavLink to="/home" end><span aria-hidden="true">⌂</span>Home</NavLink>
        <NavLink to="/groups"><span aria-hidden="true">◉</span>Split Groups</NavLink>
        <NavLink to="/money"><span aria-hidden="true">₹</span>My Money</NavLink>
      </nav>
      <div className="paytm-main-column">
        <header className="topbar paytm-topbar">
          <Link className="paytm-greeting" to="/home">
            <span className="header-avatar" aria-hidden="true">{initials}</span>
            <span><strong>Hi, {firstName}</strong><small>Guest Mode <i>·</i> Temp ID</small></span>
          </Link>
          <div className="header-profile-actions">
            <Link className="header-icon-link" to="/money" aria-label="Search spending" title="Search spending">
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
            </Link>
            <Link className="header-icon-link account-gear-link" to="/account" aria-label="Account settings" title="Account settings">
              <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.1.9-1.2 2.1-1.3-.5a7 7 0 0 1-1.5.9l-.2 1.4h-2.5l-.3-1.4a7 7 0 0 1-1.5-.9l-1.3.5-1.2-2.1 1.1-.9a6 6 0 0 1 0-1.8l-1.1-.9 1.2-2.1 1.3.5a7 7 0 0 1 1.5-.9l.3-1.4h2.5l.2 1.4a7 7 0 0 1 1.5.9l1.3-.5 1.2 2.1-1.1.9a6 6 0 0 1-.1 1.7Z" transform="translate(-2 -2)"/></svg>
            </Link>
          </div>
        </header>
        <main className="page-shell"><Outlet /></main>
      </div>
      {!isWelcome ? <nav className="bottom-nav module-nav paytm-bottom-nav" aria-label="Main sections">
        <NavLink className="bottom-nav-item" to="/home" end aria-label="Home"><span className="paytm-nav-icon" aria-hidden="true">⌂</span><span>Home</span></NavLink>
        <NavLink className="bottom-nav-item" to="/groups" aria-label="Split Groups"><span className="paytm-nav-icon" aria-hidden="true">◉</span><span>Groups</span></NavLink>
        <NavLink className="bottom-nav-item" to="/money" aria-label="My Money"><span className="paytm-nav-icon" aria-hidden="true">₹</span><span>My Money</span></NavLink>
      </nav> : null}
      <button className="paytm-add-fab" type="button" onClick={() => setShowAddSheet(true)}><span aria-hidden="true">＋</span> Add Expense / Split</button>
      {showAddSheet ? <div className="paytm-sheet-backdrop" role="presentation" onClick={() => setShowAddSheet(false)}>
        <section className="paytm-add-sheet" role="dialog" aria-modal="true" aria-labelledby="paytm-add-title" onClick={(event) => event.stopPropagation()}>
          <div className="paytm-sheet-handle" aria-hidden="true" />
          <button className="paytm-sheet-close" type="button" aria-label="Close" onClick={() => setShowAddSheet(false)}>×</button>
          <h2 id="paytm-add-title">What are we adding?</h2>
          <div className="paytm-sheet-tabs" role="tablist" aria-label="Expense type">
            <button role="tab" aria-selected={activeAddTab === "personal"} type="button" onClick={() => setActiveAddTab("personal")}>Personal Expense</button>
            <button role="tab" aria-selected={activeAddTab === "split"} type="button" onClick={() => setActiveAddTab("split")}>Split with Friends</button>
          </div>
          {activeAddTab === "personal" ? <Link className="paytm-sheet-cta" to="/money" state={{ openAddExpense: true }} onClick={() => setShowAddSheet(false)}>Add personal spending <span aria-hidden="true">→</span></Link>
            : <Link className="paytm-sheet-cta" to="/groups" onClick={() => setShowAddSheet(false)}>Choose a group <span aria-hidden="true">→</span></Link>}
        </section>
      </div> : null}
    </div>
  );
}
