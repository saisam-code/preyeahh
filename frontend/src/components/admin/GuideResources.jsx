import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { searchResources, createResource, updateResource, deleteResource } from "../../services/resourceService.js";

const initialForm = { title: "", description: "", type: "article", url: "", technology: "", difficulty: "all", roleId: "" };

export default function GuideResources({ roles = [] }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    if (!form.roleId && roles.length) setForm((current) => ({ ...current, roleId: String(roles[0].id) }));
  }, [form.roleId, roles]);

  const load = useCallback(async () => {
    if (!roles.length) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const results = await Promise.all(roles.map((role) => searchResources({ role: role.id, limit: 50 })));
      const uniqueItems = new Map();
      results.forEach((result) => (result.data || []).forEach((item) => {
        uniqueItems.set(String(item.id || item._id), item);
      }));
      setItems([...uniqueItems.values()]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not load assigned-role resources");
    } finally {
      setLoading(false);
    }
  }, [roles]);

  useEffect(() => { load(); }, [load]);

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        roleIds: [form.roleId],
      };
      delete payload.roleId;
      if (editingId) {
        delete payload.roleIds;
        await updateResource(editingId, payload);
      } else {
        await createResource(payload);
      }
      setForm({ ...initialForm, roleId: String(roles[0]?.id || "") });
      setEditingId(null);
      toast.success(editingId ? "Resource updated" : "Resource added");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save resource");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(String(item.id || item._id));
    setForm({
      title: item.title,
      description: item.description,
      type: item.type,
      url: item.url,
      technology: item.technology || "",
      difficulty: item.difficulty || "all",
      roleId: String(item.roleIds?.find((id) => roles.some((role) => String(role.id) === String(id))) || roles[0]?.id || ""),
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this role resource?")) return;
    try {
      await deleteResource(id);
      toast.success("Resource deleted");
      await load();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete resource");
    }
  };

  return (
    <section>
      <div className="admin-header"><h2>Manage Resources for Assigned Roles</h2></div>
      <form className="role-form-section" onSubmit={handleSave}>
        <div className="form-group">
          <label>Assigned role</label>
          <select required value={form.roleId} disabled={Boolean(editingId)} onChange={(event) => setForm({ ...form, roleId: event.target.value })}>
            {roles.map((role) => <option key={role.id} value={role.id}>{role.title}</option>)}
          </select>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Title</label>
            <input required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </div>
          <div className="form-group">
            <label>Technology</label>
            <input required maxLength={50} value={form.technology} onChange={(event) => setForm({ ...form, technology: event.target.value })} placeholder="e.g. python" />
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Resource URL</label>
            <input required type="url" value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://..." />
          </div>
          <div className="form-group">
            <label>Type</label>
            <select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>
              {["video", "article", "documentation", "course", "github", "practice", "book"].map((type) => <option key={type} value={type}>{type}</option>)}
            </select>
          </div>
        </div>
        <div className="form-row">
          <div className="form-group">
            <label>Description</label>
            <textarea required maxLength={1000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </div>
          <div className="form-group">
            <label>Difficulty</label>
            <select value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value })}>
              {["all", "beginner", "intermediate", "advanced"].map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </div>
        </div>
        <button className="btn btn-primary" type="submit" disabled={saving || !roles.length || !form.roleId}>
          {saving ? "Saving..." : editingId ? "Save Changes" : "Add Resource"}
        </button>
        {editingId && <button className="btn btn-outline" type="button" onClick={() => { setEditingId(null); setForm({ ...initialForm, roleId: String(roles[0]?.id || "") }); }}>Cancel</button>}
      </form>
      {loading ? <div className="empty"><p>Loading...</p></div> : (
        <table className="admin-table">
          <thead><tr><th>Resource</th><th>Role</th><th>Type</th><th>Contributor</th><th>Actions</th></tr></thead>
          <tbody>
            {items.map((item) => {
              const id = String(item.id || item._id);
              const role = roles.find((assigned) => item.roleIds?.some((roleId) => String(roleId) === String(assigned.id)));
              return (
                <tr key={id}>
                  <td>{item.title}</td><td>{role?.title || "Assigned role"}</td><td>{item.type}</td>
                  <td>{item.createdBy?.name || "Original contributor not recorded"}{item.editHistory?.length > 0 && ` · Edited by ${[...new Set(item.editHistory.map((edit) => edit.name).filter(Boolean))].join(", ")}`}</td>
                  <td>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEdit(item)}>Edit</button>{" "}
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDelete(id)}>Delete</button>
                  </td>
                </tr>
              );
            })}
            {!items.length && <tr><td colSpan={5} style={{ textAlign: "center", color: "var(--muted)" }}>No resources linked to your assigned roles yet</td></tr>}
          </tbody>
        </table>
      )}
    </section>
  );
}
