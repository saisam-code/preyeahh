/**
 * GoogleCallback.jsx
 *
 * The backend redirects here after a successful Google OAuth callback:
 *   /google-callback#token=<accessToken>&role=student
 *
 * This page reads the token from the URL fragment (never hits the server),
 * stores it in the app's auth system, fetches the current user profile, then
 * redirects to the home page.
 */

import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { setAccessToken, setActiveRole } from "../services/api.js";
import api from "../services/api.js";
import { setAuthSessionOnly } from "../services/sessionState.js";

export default function GoogleCallback() {
  const navigate = useNavigate();
  const { setSession } = useAuth();
  const processed = useRef(false); // prevent double-run in StrictMode

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;

    async function handleCallback() {
      try {
        // Read fragment — note: location.hash starts with "#"
        const fragment = window.location.hash.slice(1);
        const params = new URLSearchParams(fragment);
        const token = params.get("token");
        const role = params.get("role") || "student";
        const sessionOnly = params.get("sessionOnly") === "1";

        if (!token) {
          // Clean up any stale token from a previous attempt
          setAccessToken(null);
          setActiveRole(null);
          const searchParams = new URLSearchParams(window.location.search);
          const googleError = searchParams.get("google_error");
          // Redirect to /login (not Home) so the error message is displayed
          navigate(`/login?google_error=${googleError || "unknown"}`, { replace: true });
          return;
        }

        // Store the application's access token temporarily to fetch /me
        setAuthSessionOnly(sessionOnly);
        setAccessToken(token);
        setActiveRole(role);

        // Clear the fragment from the URL immediately so the token is not visible
        window.history.replaceState(null, "", window.location.pathname);

        // Fetch the current user profile
        const mePath = role === "guide" ? "/guides/me" : "/students/me";
        const { data } = await api.get(mePath);
        const user = data.data;

        // Atomically set full authenticated session in AuthContext & localStorage
        setSession({ user, accessToken: token, role });

        // Redirect to role-specific workspace (not generic Home)
        const dest =
          role === "guide" ? "/guide-panel" :
          role === "parent" ? "/parent-portal" :
          role === "institution" ? "/institution-portal" :
          "/dashboard";
        navigate(dest, { replace: true });
      } catch (err) {
        console.error("[GoogleCallback] Error:", err);
        setAccessToken(null);
        setActiveRole(null);
        navigate("/login?google_error=session_error", { replace: true });
      }
    }

    handleCallback();
  }, [navigate, setSession]);

  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
      <p style={{ color: "var(--text-dim, var(--text-muted))" }}>Signing you in with Google…</p>
    </div>
  );
}
