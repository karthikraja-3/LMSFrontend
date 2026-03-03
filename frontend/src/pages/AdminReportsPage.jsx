import { useEffect, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import toast from "react-hot-toast";

const AdminReportsPage = () => {
  const { auth } = useAuth();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [report, setReport] = useState(null);
  const [showAtRiskOnly, setShowAtRiskOnly] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data } = await client.get("/courses");
      setCourses(data);
    };
    load();
  }, []);

  const generate = async () => {
    if (!courseId) return;
    const { data } = await client.get(`/reports/course/${courseId}`);
    setReport(data);
  };

  const shareWithInstructors = async () => {
    if (!courseId) return;
    const { data } = await client.post(`/reports/course/${courseId}/share`);
    toast.success(`Report sent to ${data.sent} instructors`);
  };

  const getSelectedCourseTitle = () => {
    return courses.find((course) => course._id === courseId)?.title || "course-report";
  };

  const downloadTextFile = (filename, content, mime) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    if (!report) return;
    const header = [
      "Student Name",
      "Student Email",
      "Submitted",
      "Pending",
      "Inactive",
      "Viewed Videos",
      "Total Videos",
      "Video Completion (%)",
    ];
    const rows = report.studentStatus.map((item) => ([
      item.student.name,
      item.student.email,
      item.submitted,
      item.pending,
      item.inactive ? "Yes" : "No",
      item.viewedVideos,
      item.totalVideos,
      item.videoCompletionPercent,
    ]));
    const csv = [header, ...rows]
      .map((row) => row.map((col) => `"${String(col).replaceAll("\"", "\"\"")}"`).join(","))
      .join("\n");

    const prefix = [
      `Course,${getSelectedCourseTitle()}`,
      `Total Students,${report.totalStudents}`,
      `Total Assessments,${report.totalAssessments}`,
      `Total Videos,${report.totalVideos}`,
      `Submission Rate,${report.submissionRate}%`,
      `Average Performance,${report.averageScore}%`,
      "",
    ].join("\n");

    downloadTextFile(`${getSelectedCourseTitle()}-report.csv`, `${prefix}${csv}`, "text/csv;charset=utf-8");
    toast.success("CSV exported");
  };

  const exportTxt = () => {
    if (!report) return;
    const lines = [
      `Course: ${getSelectedCourseTitle()}`,
      `Total Students: ${report.totalStudents}`,
      `Total Assessments: ${report.totalAssessments}`,
      `Total Videos: ${report.totalVideos}`,
      `Submission Rate: ${report.submissionRate}%`,
      `Average Performance: ${report.averageScore}%`,
      `Late Submissions: ${report.lateSubmissions}`,
      `Inactive Students: ${report.inactiveStudents}`,
      `At-Risk Students: ${report.atRiskStudents}`,
      "",
      "Student Breakdown:",
      ...report.studentStatus.map(
        (item) =>
          `- ${item.student.name} (${item.student.email}) | Submitted: ${item.submitted}, Pending: ${item.pending}, Video: ${item.viewedVideos}/${item.totalVideos} (${item.videoCompletionPercent}%), Inactive: ${item.inactive ? "Yes" : "No"}`
      ),
    ];
    downloadTextFile(`${getSelectedCourseTitle()}-report.txt`, lines.join("\n"), "text/plain;charset=utf-8");
    toast.success("TXT exported");
  };

  return (
    <div className="card">
      <h3>Course-wise Academic Monitoring</h3>
      <div className="inline-form">
        <select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">Select course</option>
          {courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
        </select>
        <button onClick={generate}>Generate Report</button>
        {auth.user.role === "teacher" && <button onClick={shareWithInstructors}>Send To Instructor Dashboard</button>}
      </div>
      <label>
        <input
          type="checkbox"
          checked={showAtRiskOnly}
          onChange={(e) => setShowAtRiskOnly(e.target.checked)}
        />
        Show only at-risk students
      </label>

      {report && (
        <div>
          <div className="inline-form">
            <button onClick={exportCsv}>Download CSV</button>
            <button onClick={exportTxt}>Download TXT</button>
          </div>
          <p>Total Students: {report.totalStudents}</p>
          <p>Total Assessments: {report.totalAssessments}</p>
          <p>Total Videos: {report.totalVideos}</p>
          <p>Submission Rate: {report.submissionRate}%</p>
          <p>Average Performance: {report.averageScore}%</p>
          <p>Late Submissions: {report.lateSubmissions}</p>
          <p>Inactive Students: {report.inactiveStudents}</p>
          <p>At-Risk Students: {report.atRiskStudents}</p>
          <div className="list">
            {report.studentStatus
              .filter((item) => {
                if (!showAtRiskOnly) return true;
                return item.pending > 0 && item.videoCompletionPercent < 50;
              })
              .map((item, index) => (
              <div key={item.student._id} className="list-item media-list-item">
                <div className="media-thumb">
                  <img
                    src={`https://images.unsplash.com/photo-1523580846011-d3a5bc25702b?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                    alt="Student visual"
                    loading="lazy"
                  />
                </div>
                <span>{item.student.name}</span>
                <span>
                  Submitted: {item.submitted}, Pending: {item.pending}, Inactive: {item.inactive ? "Yes" : "No"}, Video:
                  {" "}{item.viewedVideos}/{item.totalVideos} ({item.videoCompletionPercent}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminReportsPage;
