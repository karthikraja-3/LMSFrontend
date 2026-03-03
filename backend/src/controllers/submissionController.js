import Assessment from "../models/Assessment.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Submission from "../models/Submission.js";

const canManageCourse = (user, course) => {
  if (user.role === "instructor") return true;
  if (!course.assignedTeacher) return false;
  return user.role === "teacher" && course.assignedTeacher.toString() === user._id.toString();
};

export const submitAssessment = async (req, res) => {
  const { assessment, answerText, fileUrl } = req.body;
  if (!assessment) return res.status(400).json({ message: "assessment is required" });

  const target = await Assessment.findById(assessment);
  if (!target) return res.status(404).json({ message: "Assessment not found" });
  const enrolled = await Enrollment.findOne({ course: target.course, student: req.user._id });
  if (!enrolled) {
    return res.status(403).json({ message: "Enroll in course before submitting assessments" });
  }

  const isLate = new Date() > new Date(target.dueDate);
  const uploadedFileUrl = req.file
    ? `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`
    : "";
  const finalFileUrl = uploadedFileUrl || fileUrl || "";

  const data = await Submission.findOneAndUpdate(
    { assessment, student: req.user._id },
    {
      assessment,
      student: req.user._id,
      answerText,
      fileUrl: finalFileUrl,
      submittedAt: new Date(),
      status: isLate ? "late" : "submitted",
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(201).json(data);
};

export const mySubmissions = async (req, res) => {
  const data = await Submission.find({ student: req.user._id }).populate("assessment");
  res.json(data);
};

export const listSubmissions = async (req, res) => {
  const { assessmentId } = req.query;
  const query = assessmentId ? { assessment: assessmentId } : {};
  const data = await Submission.find(query)
    .populate("student", "name email")
    .populate("assessment", "title dueDate course")
    .sort({ createdAt: -1 });

  const courseIds = [...new Set(data.map((item) => item.assessment?.course?.toString()).filter(Boolean))];
  const courses = await Course.find({ _id: { $in: courseIds } }).select("_id assignedTeacher");
  const courseMap = new Map(courses.map((course) => [course._id.toString(), course]));

  const filtered = data.filter((item) => {
    const course = courseMap.get(item.assessment?.course?.toString());
    return course && canManageCourse(req.user, course);
  });

  res.json(filtered);
};

export const gradeSubmission = async (req, res) => {
  const { id } = req.params;
  const { score, feedback } = req.body;
  const existing = await Submission.findById(id).populate("assessment");
  if (!existing) return res.status(404).json({ message: "Submission not found" });

  const course = await Course.findById(existing.assessment.course);
  if (!course) return res.status(404).json({ message: "Course not found" });
  if (!canManageCourse(req.user, course)) {
    return res.status(403).json({ message: "Only instructor or assigned teacher can grade" });
  }

  const parsedScore = Number(score);
  if (!Number.isFinite(parsedScore)) {
    return res.status(400).json({ message: "Score must be a valid number" });
  }
  if (parsedScore < 0 || parsedScore > existing.assessment.maxScore) {
    return res.status(400).json({
      message: `Score must be between 0 and ${existing.assessment.maxScore}`,
    });
  }

  const submission = await Submission.findByIdAndUpdate(
    id,
    { score: parsedScore, feedback, status: "graded" },
    { new: true }
  );
  res.json(submission);
};
