import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import type { Group } from "../api/types";
import { Button } from "../components/Button";
import { ErrorMessage } from "../components/ErrorMessage";
import { Field } from "../components/Field";
import { Skeleton } from "../components/Skeleton";
import { useToast } from "../components/Toast";
import { filterBySearch } from "../lib/phase2";

export function GroupsPage() {
  const { showToast } = useToast();
  const [groups, setGroups] = useState<Group[]>([]);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      setGroups(await api.listGroups());
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load groups");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadGroups(); }, [loadGroups]);
  useEffect(() => {
    const refresh = () => { void loadGroups(); };
    window.addEventListener("expense-splitter:refresh", refresh);
    return () => window.removeEventListener("expense-splitter:refresh", refresh);
  }, [loadGroups]);

  const filteredGroups = filterBySearch(groups, search, (group) => group.name);

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.createGroup({
        name: name.trim(),
        currency: currency.trim().toUpperCase() || "INR",
        ...(description.trim() ? { description: description.trim() } : {}),
      });
      setName("");
      setDescription("");
      await loadGroups();
      showToast("Saved");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create group");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="page-heading">
        <div><h1>Your groups</h1><p className="muted">Shared tabs, sorted out.</p></div>
      </div>
      <section className="panel" id="create-group">
        <h2>Create a group</h2>
        <form onSubmit={createGroup} className="form-grid two-columns">
          <Field label="Group name">
            <input className="input" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <Field label="Currency" hint="Defaults to INR">
            <input className="input" maxLength={3} value={currency} onChange={(event) => setCurrency(event.target.value)} />
          </Field>
          <div className="field">
            <label className="field-label" htmlFor="group-description">Description (optional)</label>
            <textarea id="group-description" className="textarea" maxLength={1000} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          <div className="field"><span className="field-label">&nbsp;</span><Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create group"}</Button></div>
        </form>
        <ErrorMessage message={error} />
      </section>
      <section className="stack" aria-labelledby="groups-heading">
        <div className="section-title"><h2 id="groups-heading">Groups you belong to</h2></div>
        <label className="search-control"><span className="sr-only">Search groups</span><input className="input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search groups" /><button className="clear-search" type="button" aria-label="Clear search" onClick={() => setSearch("")}>×</button></label>
        {loading ? <Skeleton rows={4} /> : groups.length === 0 ? <div className="empty-state"><p>No groups yet. Create one to start sharing expenses.</p><a className="button button-primary" href="#create-group">Create a group</a></div> : filteredGroups.length === 0 ? <p className="muted">No groups match that search.</p> : (
          <div className="group-grid">
            {filteredGroups.map((group) => (
              <Link className="group-card" to={`/groups/${group.id}`} key={group.id}>
                <h2>{group.name}</h2>
                <p className="group-meta">{group.description || "No description"}</p>
                <span className="badge">{group.currency}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
