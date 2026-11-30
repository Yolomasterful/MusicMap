import { createContext, useContext } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useLocalStorage("mm_user", null);

    // Mock auth for now — swap these bodies with fetch("/api/auth/...") later
    const login = ({ email, password, role }) => {
        if (!email.trim() || !password.trim()) {
            return { ok: false, error: "Email and password are required." };
        }
        const username = email.split("@")[0];
        setUser({
            id: "u-local-1",
            username,
            email: email.trim(),
            role, // "listener" | "contributor"
            approvedContributions: role === "contributor" ? 3 : 0, // tests Rule 4 (< 5 = pending review)
        });
        return { ok: true };
    };

    const register = ({ username, email, password, role }) => {
        if (!username.trim() || !email.trim() || !password.trim()) {
            return { ok: false, error: "All fields are required." };
        }
        setUser({
            id: `u-${Date.now()}`,
            username: username.trim(),
            email: email.trim(),
            role,
            approvedContributions: 0,
        });
        return { ok: true };
    };

    const logout = () => setUser(null);

    const switchRole = () => {
        if (!user) return;
        setUser({
            ...user,
            role: user.role === "listener" ? "contributor" : "listener",
        });
    };

    return (
        <AuthContext.Provider value={{ user, login, register, logout, switchRole }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used within AuthProvider");
    return ctx;
}