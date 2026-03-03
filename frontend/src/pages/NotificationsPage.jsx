import { useEffect, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "framer-motion";

const StudentGlowBadge = ({ label }) => (
  <div className="student-glow-card" role="button" tabIndex={0}>
    <span className="glow" />
    <div>
      <span>cool</span>
      {label}
    </div>
  </div>
);

const NotificationsPage = () => {
  const { auth } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [courses, setCourses] = useState([]);
  const [flashForm, setFlashForm] = useState({ title: "Deadline Alert", message: "", courseId: "" });
  const isStudent = auth.user.role === "student";

  const loadNotifications = async () => {
    const { data } = await client.get("/notifications/me");
    setNotifications(data);
  };

  useEffect(() => {
    loadNotifications();
    if (auth.user.role === "instructor") {
      client.get("/courses").then(({ data }) => setCourses(data));
    }
    const interval = setInterval(loadNotifications, 5000);
    return () => clearInterval(interval);
  }, [auth.user.role]);

  const generateAlerts = async () => {
    try {
      const { data } = await client.post("/notifications/generate-reminders");
      toast.success(
        `${data.created} reminders created, ${data.emailsSent} emails sent, ${data.emailsFailed} failed`
      );
      loadNotifications();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to generate reminders");
    }
  };

  const sendTestMail = async () => {
    try {
      const { data } = await client.post("/notifications/test-email");
      toast.success(`Test mail sent to ${data.to}`);
    } catch (error) {
      toast.error(error.response?.data?.reason || error.response?.data?.message || "Test mail failed");
    }
  };

  const markRead = async (id) => {
    await client.put(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((item) => (item._id === id ? { ...item, isRead: true } : item)));
  };

  const sendFlashAlert = async (e) => {
    e.preventDefault();
    if (!flashForm.message.trim()) {
      toast.error("Alert message is required");
      return;
    }
    const payload = {
      title: flashForm.title,
      message: flashForm.message.trim(),
      courseId: flashForm.courseId || undefined,
    };
    try {
      const { data } = await client.post("/notifications/flash-alert", payload);
      const smtpHint = data.smtpConfigured ? "" : " (SMTP not configured)";
      toast.success(
        `Alerted ${data.sent} students | Email: ${data.emailsSent} sent, ${data.emailsFailed} failed${smtpHint}`
      );
      setFlashForm((prev) => ({ ...prev, message: "" }));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send flash alert");
    }
  };

  return (
    <div className={isStudent ? "student-dashboard-layout" : ""}>
      <div className={`card ${isStudent ? "student-panel-card" : ""}`}>
        <h3>Notifications & Alerts</h3>
        {isStudent && <StudentGlowBadge label="Notifications" />}
        {(auth.user.role === "teacher" || auth.user.role === "instructor") && (
          <div className="inline-form">
            <button onClick={generateAlerts}>Generate Deadline Reminders</button>
            <button onClick={sendTestMail}>Send Test Mail</button>
          </div>
        )}
        {auth.user.role === "instructor" && (
          <form onSubmit={sendFlashAlert} className="form-grid">
            <h4>Send Instant Student Flash Alert</h4>
            <input
              placeholder="Alert title"
              value={flashForm.title}
              onChange={(e) => setFlashForm((p) => ({ ...p, title: e.target.value }))}
            />
            <textarea
              placeholder="Type alert message"
              value={flashForm.message}
              onChange={(e) => setFlashForm((p) => ({ ...p, message: e.target.value }))}
              required
            />
            <select
              value={flashForm.courseId}
              onChange={(e) => setFlashForm((p) => ({ ...p, courseId: e.target.value }))}
            >
              <option value="">All students</option>
              {courses.map((course) => (
                <option key={course._id} value={course._id}>
                  {course.title}
                </option>
              ))}
            </select>
            <button type="submit">Send Flash Alert</button>
          </form>
        )}
        <div className="list">
          <AnimatePresence initial={false}>
            {notifications.map((item, index) => (
              <motion.div
                key={item._id}
                className="list-item media-list-item"
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.2) }}
              >
                <div className="media-thumb">
                  <img
                    src={`https://images.unsplash.com/photo-1513258496099-48168024aec0?auto=format&fit=crop&w=300&q=80&sig=${index}`}
                    alt="Notification visual"
                    loading="lazy"
                  />
                </div>
                <div>
                  <strong>{item.title}</strong>
                  <p>{item.message}</p>
                  <small>Status: {item.isRead ? "Read" : "Unread"}</small>
                </div>
                <div className="form-grid">
                  <small>{new Date(item.createdAt).toLocaleString()}</small>
                  {!item.isRead && <button onClick={() => markRead(item._id)}>Mark Read</button>}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default NotificationsPage;
