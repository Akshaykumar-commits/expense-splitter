import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useMatch } from "react-router-dom";
import { api, getCurrentUserId } from "../api/client";
import type { User } from "../api/types";
import { AppIcon } from "./AppIcon";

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
        <Link to="/home" className="paytm-rail-brand"><img src="/splitter-brand-v3.svg" alt="" /><span>Expense Splitter</span></Link>
        <span className="workspace-label">Workspace</span>
        <NavLink to="/home" end><span><AppIcon name="home" /></span>Home</NavLink>
        <NavLink to="/groups"><span><AppIcon name="groups" /></span>Split Groups</NavLink>
        <NavLink to="/money"><span><AppIcon name="money" /></span>My Money</NavLink>
        <NavLink to="/scan"><span><AppIcon name="scan" /></span>Scan &amp; Pay</NavLink>
        <NavLink to="/tools"><span><AppIcon name="tools" /></span>Tools</NavLink>
        <span className="workspace-label workspace-label-secondary">Preferences</span>
        <NavLink to="/account"><span><AppIcon name="account" /></span>Account</NavLink>
      </nav>
      <div className="paytm-main-column">
        <header className="topbar paytm-topbar">
          <Link className="mobile-brand" to="/home"><img src="/splitter-brand-v3.svg" alt="" /><strong>Expense Splitter</strong></Link>
          <div className="paytm-greeting">
            <span className="header-avatar" aria-hidden="true">{initials}</span>
            <span><strong>{firstName}’s workspace</strong><small>Personal account</small></span>
          </div>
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
        <NavLink className="bottom-nav-item" to="/home" end aria-label="Home"><span className="paytm-nav-icon"><AppIcon name="home" /></span><span>Home</span></NavLink>
        <NavLink className="bottom-nav-item" to="/groups" aria-label="Split Groups"><span className="paytm-nav-icon"><AppIcon name="groups" /></span><span>Groups</span></NavLink>
        <NavLink className="bottom-nav-item" to="/money" aria-label="My Money"><span className="paytm-nav-icon"><AppIcon name="money" /></span><span>My Money</span></NavLink>
        <NavLink className="bottom-nav-item" to="/scan" aria-label="Scan and Pay"><span className="paytm-nav-icon"><AppIcon name="scan" /></span><span>Scan</span></NavLink>
      </nav> : null}
      <button className="paytm-add-fab" type="button" aria-label="Add expense" onClick={() => setShowAddSheet(true)}><span aria-hidden="true">＋</span><span className="fab-label">Add expense</span></button>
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
