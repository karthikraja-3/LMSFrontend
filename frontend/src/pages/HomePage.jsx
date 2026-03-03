import { useEffect, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";

const metricConfig = [
  { key: "students", label: "Students" },
  { key: "teachers", label: "Teachers" },
  { key: "instructors", label: "Instructors" },
  { key: "courses", label: "Courses" },
  { key: "contents", label: "Contents" },
  { key: "assessments", label: "Assessments" },
  { key: "submissions", label: "Submissions" },
];

const HomePage = () => {
  const { auth } = useAuth();
  const [summary, setSummary] = useState(null);
  const [sharedReports, setSharedReports] = useState([]);
  const [studentAlerts, setStudentAlerts] = useState([]);
  const [details, setDetails] = useState(null);
  const [activeMetric, setActiveMetric] = useState("students");

  useEffect(() => {
    if (!auth?.token || !auth?.user?.role) return undefined;

    let mounted = true;

    const load = async () => {
      const { data: notifications } = await client.get("/notifications/me");
      if (!mounted) return;

      if (auth.user?.role === "student") {
        const unreadDeadlineAlerts = notifications
          .filter((item) => item.type === "deadline" && !item.isRead)
          .slice(0, 6);
        setStudentAlerts(unreadDeadlineAlerts);
        return;
      }

      const { data: dashboard } = await client.get("/reports/dashboard");
      const { data: detailData } = await client.get("/reports/dashboard-details");
      if (!mounted) return;
      setSummary(dashboard);
      setDetails(detailData);
      if (auth.user?.role === "instructor") {
        const unreadSharedReports = notifications
          .filter((item) => item.type === "report" && !item.isRead)
          .slice(0, 8);
        setSharedReports(unreadSharedReports);
      }
    };

    load();
    const interval = setInterval(load, 5000);

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [auth?.token, auth.user?.role]);

  const markReportAsRead = async (id) => {
    await client.put(`/notifications/${id}/read`);
    setSharedReports((prev) => prev.filter((item) => item._id !== id));
    toast.success("Report marked as read");
  };

  const renderMetricItem = (item) => {
    if (activeMetric === "students" || activeMetric === "teachers" || activeMetric === "instructors") {
      return `${item.name} (${item.email})`;
    }
    if (activeMetric === "courses") return `${item.title}${item.description ? ` - ${item.description}` : ""}`;
    if (activeMetric === "contents") return `${item.title} [${item.type}]`;
    if (activeMetric === "assessments") {
      return `${item.title} | Due: ${new Date(item.dueDate).toLocaleString()}`;
    }
    if (activeMetric === "submissions") {
      return `${item.student?.name || "Student"} - ${item.assessment?.title || "Assessment"} | Status: ${item.status}`;
    }
    return JSON.stringify(item);
  };

  return (
    <div className="grid-2">
      <div className="card hero-card">
        <div className="hero-overlay">
          <h2>{auth.user?.role?.toUpperCase()} Dashboard</h2>
          {auth.user?.role === "student" && (
            <p>Track courses, submissions, deadlines, and progress from the menu.</p>
          )}
          {(auth.user?.role === "teacher" || auth.user?.role === "instructor") && (
            <p>Monitor learning health, deadlines, and performance in one place.</p>
          )}
        </div>
      </div>

      {(auth.user?.role === "teacher" || auth.user?.role === "instructor") && summary && (
        <div className="card snapshot-card">
          <h3>Live Academic Snapshot</h3>
          <div className="stats-grid snapshot-grid">
            {metricConfig.map((metric) => (
              <button
                key={metric.key}
                className={`stat metric-btn ${activeMetric === metric.key ? "metric-active" : ""}`}
                onClick={() => setActiveMetric(metric.key)}
                type="button"
              >
                <strong>{metric.label}</strong>
                <span>{summary[metric.key]}</span>
              </button>
            ))}
          </div>
          <div className="metric-list-card">
            <h4>{metricConfig.find((m) => m.key === activeMetric)?.label} List</h4>
            <div className="list">
              {(details?.[activeMetric] || []).length === 0 && <p>No data found.</p>}
              {(details?.[activeMetric] || []).map((item, index) => (
                <div key={item._id} className="list-item media-list-item">
                  <div className="media-thumb">
                    <img
                      src={`https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                      alt="Detail visual"
                      loading="lazy"
                    />
                  </div>
                  <span>{renderMetricItem(item)}</span>
                  <small>{new Date(item.createdAt || item.submittedAt || Date.now()).toLocaleString()}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {auth.user?.role === "instructor" && (
        <div className="card reports-card">
          <h3>Reports Shared By Teachers</h3>
          <div className="list">
            {sharedReports.length === 0 && <p>No unread shared reports right now.</p>}
            {sharedReports.map((item) => (
              <div key={item._id} className="list-item">
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <small>Status: Unread</small>
                </div>
                <div className="form-grid">
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                  <button onClick={() => markReportAsRead(item._id)}>Mark Read</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {auth.user?.role === "student" && (
        <div className="card">
          <h3>Deadline Alerts</h3>
          <div className="list">
            {studentAlerts.length === 0 && <p>No unread alerts right now.</p>}
            {studentAlerts.map((item) => (
              <div key={item._id} className="list-item">
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                </div>
                <small>{new Date(item.createdAt).toLocaleString()}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default HomePage;
