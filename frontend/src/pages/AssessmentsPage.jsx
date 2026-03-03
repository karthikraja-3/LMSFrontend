import { useEffect, useRef, useState } from "react";
import client from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";

const StudentGlowBadge = ({ label }) => (
  <div className="student-glow-card" role="button" tabIndex={0}>
    <span className="glow" />
    <div>
      <span>cool</span>
      {label}
    </div>
  </div>
);

const AssessmentsPage = () => {
  const { auth } = useAuth();
  const [courses, setCourses] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [create, setCreate] = useState({ course: "", title: "", description: "", dueDate: "" });
  const [submit, setSubmit] = useState({ assessment: "", answerText: "" });
  const [submissionFile, setSubmissionFile] = useState(null);
  const fileInputRef = useRef(null);
  const isStudent = auth.user.role === "student";

  const loadData = async () => {
    const [cRes, aRes] = await Promise.all([client.get("/courses"), client.get("/assessments")]);
    setCourses(cRes.data);
    setAssessments(aRes.data);
  };

  useEffect(() => {
    loadData();
  }, []);

  const createAssessment = async (e) => {
    e.preventDefault();
    await client.post("/assessments", create);
    setCreate({ course: "", title: "", description: "", dueDate: "" });
    loadData();
  };

  const submitAssessment = async (e) => {
    e.preventDefault();
    const body = new FormData();
    body.append("assessment", submit.assessment);
    body.append("answerText", submit.answerText);
    if (submissionFile) {
      body.append("submissionFile", submissionFile);
    }

    await client.post("/submissions", body, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    setSubmit({ assessment: "", answerText: "" });
    setSubmissionFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    alert("Submitted");
  };

  return (
    <div className={`grid-2 ${isStudent ? "student-dashboard-layout" : ""}`}>
      {(auth.user.role === "teacher" || auth.user.role === "instructor") && (
        <div className="card">
          <h3>Create Assessment</h3>
          <form onSubmit={createAssessment} className="form-grid">
            <select value={create.course} onChange={(e) => setCreate((p) => ({ ...p, course: e.target.value }))} required>
              <option value="">Select course</option>
              {courses.map((course) => <option key={course._id} value={course._id}>{course.title}</option>)}
            </select>
            <input placeholder="Title" value={create.title} onChange={(e) => setCreate((p) => ({ ...p, title: e.target.value }))} required />
            <textarea placeholder="Description" value={create.description} onChange={(e) => setCreate((p) => ({ ...p, description: e.target.value }))} />
            <input type="datetime-local" value={create.dueDate} onChange={(e) => setCreate((p) => ({ ...p, dueDate: e.target.value }))} required />
            <button type="submit">Create</button>
          </form>
        </div>
      )}

      {auth.user.role === "student" && (
        <div className="card student-panel-card">
          <h3>Submit Assessment</h3>
          <StudentGlowBadge label="Assessments" />
          <form onSubmit={submitAssessment} className="form-grid">
            <select value={submit.assessment} onChange={(e) => setSubmit((p) => ({ ...p, assessment: e.target.value }))} required>
              <option value="">Select assessment</option>
              {assessments.map((a) => <option key={a._id} value={a._id}>{a.title}</option>)}
            </select>
            <textarea placeholder="Answer" value={submit.answerText} onChange={(e) => setSubmit((p) => ({ ...p, answerText: e.target.value }))} />
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => setSubmissionFile(e.target.files?.[0] || null)}
            />
            <button type="submit">Submit</button>
          </form>
        </div>
      )}

      <div className={`card ${isStudent ? "student-panel-card" : ""}`}>
        <h3>Assessment Schedule</h3>
        {isStudent && <StudentGlowBadge label="Schedule" />}
        <div className="list">
          {assessments.map((a, index) => (
            <div key={a._id} className="list-item media-list-item">
              <div className="media-thumb">
                <img
                  src={`https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=320&q=80&sig=${index}`}
                  alt="Assessment visual"
                  loading="lazy"
                />
              </div>
              <div>
                <strong>{a.title}</strong>
                <p>Due: {new Date(a.dueDate).toLocaleString()}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AssessmentsPage;
