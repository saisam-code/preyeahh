import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import PageHeader from "../ui/PageHeader.jsx";
import Card from "../ui/Card.jsx";
import Button from "../ui/Button.jsx";
import {
  fetchExperienceProfile,
  resetExperienceProfile,
  updateExperienceProfile,
} from "../services/experienceService.js";

export default function ExperienceSettings() {
  const [profile, setProfile] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchExperienceProfile()
      .then((data) => setProfile(data.profile))
      .catch(() => toast.error("Could not load experience settings"));
  }, []);

  const patch = async (values) => {
    setSaving(true);
    try {
      const data = await updateExperienceProfile(values);
      setProfile(data.profile);
      toast.success("Experience settings saved");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save settings");
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    try {
      const data = await resetExperienceProfile();
      setProfile(data.profile);
      toast.success("Recommended settings restored");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not reset settings");
    } finally {
      setSaving(false);
    }
  };

  if (!profile) return <p role="status">Loading experience settings...</p>;

  return (
    <main>
      <PageHeader
        eyebrow="Personalization"
        title="Experience settings"
        description="Choose how PREYEAHH presents your dashboard. Required safety and consent controls remain visible."
      />
      <Card style={{ padding: "1.25rem" }}>
        <div className="form-grid">
          <label>
            Theme
            <select value={profile.theme} onChange={(event) => patch({ theme: event.target.value })} disabled={saving}>
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label>
            Layout
            <select value={profile.layoutPreference} onChange={(event) => patch({ layoutPreference: event.target.value })} disabled={saving}>
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </label>
          <label>
            Visual intensity
            <select value={profile.visualIntensity} onChange={(event) => patch({ visualIntensity: event.target.value })} disabled={saving}>
              <option value="calm">Calm</option>
              <option value="standard">Standard</option>
              <option value="expressive">Expressive</option>
            </select>
          </label>
          <label>
            Motion
            <select value={profile.motionPreference} onChange={(event) => patch({ motionPreference: event.target.value })} disabled={saving}>
              <option value="full">Full</option>
              <option value="reduced">Reduced</option>
            </select>
          </label>
        </div>
        <div style={{ display: "flex", gap: "1rem", marginTop: "1.25rem", flexWrap: "wrap" }}>
          <label>
            <input
              type="checkbox"
              checked={profile.personalizationEnabled}
              onChange={(event) => patch({ personalizationEnabled: event.target.checked })}
              disabled={saving}
            />{" "}
            Personalize dashboard
          </label>
          <label>
            <input
              type="checkbox"
              checked={profile.aiSuggestionsEnabled}
              onChange={(event) => patch({ aiSuggestionsEnabled: event.target.checked })}
              disabled={saving}
            />{" "}
            Allow AI suggestions
          </label>
        </div>
        <Button variant="outline" onClick={reset} disabled={saving} style={{ marginTop: "1.25rem" }}>
          Reset to recommended
        </Button>
      </Card>
    </main>
  );
}
