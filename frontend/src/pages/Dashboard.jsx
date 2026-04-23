import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";

export default function Dashboard() {
    const navigate = useNavigate();

    const [student, setStudent] = useState(null);
    const [grievances, setGrievances] = useState([]);
    const [form, setForm] = useState({ title: "", description: "", category: "Academic" });
    const [submitMsg, setSubmitMsg] = useState("");
    const [searchTitle, setSearchTitle] = useState("");
    const [searchResults, setSearchResults] = useState(null);
    const [editId, setEditId] = useState(null);
    const [editForm, setEditForm] = useState({ title: "", description: "", category: "Academic", status: "Pending" });
    const [error, setError] = useState("");

    /* ================= FETCH DATA ================= */
    useEffect(() => {
        const loadData = async () => {
            try {
                const dashRes = await API.get("/dashboard");
                setStudent(dashRes.data.student);

                const grRes = await API.get("/grievances");
                setGrievances(grRes.data.grievances);

            } catch (err) {
                console.error(err);
                setError(err.response?.data?.message || "Session expired");
                localStorage.removeItem("token");
                navigate("/login");
            }
        };
        loadData();
    }, [navigate]);

    /* ================= SUBMIT ================= */
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitMsg("");
        try {
            await API.post("/grievances", form);
            setForm({ title: "", description: "", category: "Academic" });
            setSubmitMsg("✅ Submitted successfully");
            const res = await API.get("/grievances");
            setGrievances(res.data.grievances);
        } catch (err) {
            console.error(err);
            setSubmitMsg("❌ " + (err.response?.data?.message || "Submit failed"));
        }
    };

    /* ================= SEARCH ================= */
    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchTitle.trim()) { setSearchResults(null); return; }
        try {
            const res = await API.get(`/grievances/search?title=${encodeURIComponent(searchTitle)}`);
            setSearchResults(res.data.grievances);
        } catch (err) {
            console.error(err);
            setSearchResults([]);
        }
    };

    const clearSearch = () => { setSearchTitle(""); setSearchResults(null); };

    /* ================= DELETE ================= */
    const handleDelete = async (id) => {
        if (!window.confirm("Delete this grievance?")) return;
        try {
            await API.delete(`/grievances/${id}`);
            const res = await API.get("/grievances");
            setGrievances(res.data.grievances);
        } catch (err) {
            console.error(err);
            alert("Delete failed");
        }
    };

    /* ================= EDIT ================= */
    const openEdit = (g) => {
        setEditId(g._id);
        setEditForm({ title: g.title, description: g.description, category: g.category, status: g.status });
    };

    const handleEditSave = async (e) => {
        e.preventDefault();
        try {
            await API.put(`/grievances/${editId}`, editForm);
            setEditId(null);
            const res = await API.get("/grievances");
            setGrievances(res.data.grievances);
        } catch (err) {
            console.error(err);
            alert("Update failed");
        }
    };

    /* ================= LOGOUT ================= */
    const handleLogout = () => {
        localStorage.removeItem("token");
        navigate("/login");
    };

    const list = searchResults !== null ? searchResults : grievances;

    return (
        <div className="dashboard-wrapper">

            {/* ── Navbar ── */}
            <div className="dashboard-navbar">
                <div>
                    <h2>📋 Student Grievance System</h2>
                    {student && <p>Welcome, {student.name}</p>}
                </div>
                <div className="navbar-right">
                    <button className="btn-logout" onClick={handleLogout}>Logout</button>
                </div>
            </div>

            <div className="dashboard-body">

                {error && <div className="error-msg">{error}</div>}

                {/* ── Submit Grievance ── */}
                <div className="section-card">
                    <h3>📝 Submit New Grievance</h3>
                    <form onSubmit={handleSubmit}>
                        <div className="form-group" style={{ marginBottom: "12px" }}>
                            <label>Title</label>
                            <input
                                placeholder="Brief title of your grievance"
                                value={form.title}
                                onChange={(e) => setForm({ ...form, title: e.target.value })}
                                required
                            />
                        </div>

                        <div className="form-group" style={{ marginBottom: "12px" }}>
                            <label>Description</label>
                            <textarea
                                placeholder="Describe your grievance in detail..."
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                required
                            />
                        </div>

                        <div className="form-group" style={{ marginBottom: "12px" }}>
                            <label>Category</label>
                            <select
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                            >
                                <option>Academic</option>
                                <option>Hostel</option>
                                <option>Transport</option>
                                <option>Other</option>
                            </select>
                        </div>

                        {submitMsg && (
                            <div className={submitMsg.startsWith("✅") ? "success-msg" : "error-msg"}>
                                {submitMsg}
                            </div>
                        )}

                        <button type="submit">Submit Grievance</button>
                    </form>
                </div>

                {/* ── Search ── */}
                <div className="section-card">
                    <h3>🔍 Search Grievances</h3>
                    <form onSubmit={handleSearch}>
                        <div className="search-row">
                            <input
                                placeholder="Search by title..."
                                value={searchTitle}
                                onChange={(e) => setSearchTitle(e.target.value)}
                            />
                            <button type="submit">Search</button>
                            <button type="button" onClick={clearSearch}>Clear</button>
                        </div>
                    </form>
                    {searchResults !== null && (
                        <p style={{ marginTop: "10px", color: "var(--text-muted)", fontSize: "0.85rem" }}>
                            {searchResults.length} result(s) for "{searchTitle}"
                        </p>
                    )}
                </div>

                {/* ── Grievances List ── */}
                <div className="section-card">
                    <h3>
                        {searchResults !== null ? "🔎 Search Results" : "📂 All My Grievances"}
                        {" "}
                        <span style={{
                            background: "var(--accent)",
                            color: "#fff",
                            fontSize: "0.75rem",
                            padding: "2px 10px",
                            borderRadius: "999px",
                            fontFamily: "DM Sans"
                        }}>
                            {list.length}
                        </span>
                    </h3>

                    {list.length === 0 ? (
                        <p style={{ color: "var(--text-muted)", textAlign: "center", padding: "30px 0" }}>
                            No grievances found.
                        </p>
                    ) : (
                        list.map((g) => (
                            <div className="grievance-item" key={g._id}>
                                <h4>{g.title}</h4>
                                <p>{g.description}</p>
                                <p className="meta">
                                    <span className={`badge badge-${g.category.toLowerCase()}`}>{g.category}</span>
                                    <span className={`badge badge-${g.status.toLowerCase()}`}>{g.status}</span>
                                    📅 {new Date(g.date || g.createdAt).toLocaleDateString()}
                                </p>
                                <div className="item-actions">
                                    <button className="action-btn-edit" onClick={() => openEdit(g)}>✏️ Edit</button>
                                    <button className="action-btn-delete" onClick={() => handleDelete(g._id)}>🗑️ Delete</button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* ── Edit Form ── */}
                {editId && (
                    <div className="section-card">
                        <h3>✏️ Edit Grievance</h3>
                        <form onSubmit={handleEditSave}>
                            <div className="form-group" style={{ marginBottom: "12px" }}>
                                <label>Title</label>
                                <input
                                    value={editForm.title}
                                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: "12px" }}>
                                <label>Description</label>
                                <textarea
                                    value={editForm.description}
                                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: "12px" }}>
                                <label>Category</label>
                                <select
                                    value={editForm.category}
                                    onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                                >
                                    <option>Academic</option>
                                    <option>Hostel</option>
                                    <option>Transport</option>
                                    <option>Other</option>
                                </select>
                            </div>

                            <div className="form-group" style={{ marginBottom: "12px" }}>
                                <label>Status</label>
                                <select
                                    value={editForm.status}
                                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                                >
                                    <option>Pending</option>
                                    <option>Resolved</option>
                                </select>
                            </div>

                            <div style={{ display: "flex", gap: "12px" }}>
                                <button type="submit" style={{ flex: 1 }}>Save Changes</button>
                                <button
                                    type="button"
                                    onClick={() => setEditId(null)}
                                    style={{ flex: 1, background: "transparent", color: "var(--text-muted)", border: "1px solid var(--border)" }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                )}

            </div>
        </div>
    );
}