import { useState } from "react";
import { useForm } from "react-hook-form";
import { FaEye, FaEyeSlash } from "react-icons/fa6";
import { loginAdmin } from "../../services/adminService.js";
import { setAccessToken, setActiveRole } from "../../services/api.js";
import {
  isAuthSessionOnly,
  publishAuthChange,
  setAuthSessionOnly,
  setSessionValue,
} from "../../services/sessionState.js";

export default function AdminLogin({ onSuccess }) {
  const [showPass, setShowPass] = useState(false);
  const [sharedDevice, setSharedDevice] = useState(false);
  const { register, handleSubmit, formState, setError } = useForm({
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async ({ email, password }) => {
    try {
      setAuthSessionOnly(sharedDevice);
      const res = await loginAdmin(email.trim(), password, sharedDevice);
      setAccessToken(res.data.accessToken);
      setActiveRole("admin");
      setSessionValue("pp_admin_user", JSON.stringify(res.data.user));
      publishAuthChange("session", "admin", { sessionOnly: isAuthSessionOnly() });
      onSuccess(res.data.user);
    } catch (err) {
      setError("root", { message: err.response?.data?.message || "Invalid credentials" });
    }
  };

  return (
    <div className="login-wrap">
      <div className="login-card">
        <h2>Admin Login</h2>
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="form-group">
            <label>Email</label>
            <input type="email" placeholder="admin@example.com" {...register("email", { required: true })} />
          </div>
          <div className="form-group">
            <label>Password</label>
            <div className="pass-wrap">
              <input type={showPass ? "text" : "password"} placeholder="••••••••" {...register("password", { required: true })} />
              <button type="button" className="pass-eye" tabIndex={-1} onClick={() => setShowPass((s) => !s)}>
                {showPass ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>
          </div>
          <label style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem", marginBottom: "1rem", fontSize: "var(--font-size-sm)" }}>
            <input
              type="checkbox"
              checked={sharedDevice}
              onChange={(event) => setSharedDevice(event.target.checked)}
            />
            <span>This is a shared device. Keep this session only until the browser closes.</span>
          </label>
          {formState.errors.root && (
            <p style={{ color: "var(--danger)", fontSize: "var(--font-size-sm)", marginBottom: "0.75rem" }}>{formState.errors.root.message}</p>
          )}
          <button className="btn btn-primary" style={{ width: "100%" }} type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? "Signing in..." : "Login"}
          </button>
        </form>
        <p style={{ fontSize: "var(--font-size-sm)", color: "var(--muted)", marginTop: "1rem", textAlign: "center" }}>
          Contact your administrator for access.
        </p>
      </div>
    </div>
  );
}
