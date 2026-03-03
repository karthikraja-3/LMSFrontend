import Assessment from "../models/Assessment.js";
import Content from "../models/Content.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Notification from "../models/Notification.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import VideoProgress from "../models/VideoProgress.js";
import mongoose from "mongoose";

const canManageCourse = (user, course) => {
  if (user.role === "instructor") return true;
  if (!course.assignedTeacher) return false;
  return user.role === "teacher" && course.assignedTeacher.toString() === user._id.toString();
};

const calculateAveragePerformancePercent = (entries) => {
  const normalizedScores = entries
    .map((item) => {
      const score = item?.score;
      const maxScore = item?.maxScore;
      if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0) return null;
      return (score / maxScore) * 100;
    })
    .filter((value) => Number.isFinite(value));

  if (!normalizedScores.length) return 0;
  const average = normalizedScores.reduce((sum, value) => sum + value, 0) / normalizedScores.length;
  return Number(average.toFixed(2));
};

export const studentProgress = async (req, res) => {
  const studentId = req.params.studentId || req.user._id;

  const enrollments = await Enrollment.find({ student: studentId }).populate("course", "title");
  const submissions = await Submission.find({ student: studentId }).populate("assessment", "title dueDate maxScore");

  const totalEnrolledCourses = enrollments.length;
  const totalSubmissions = submissions.length;
  const averageScore = calculateAveragePerformancePercent(
    submissions.map((item) => ({
      score: item.score,
      maxScore: item.assessment?.maxScore,
    }))
  );

  res.json({
    studentId,
    totalEnrolledCourses,
    totalSubmissions,
    averageScore: Number(averageScore.toFixed(2)),
    submissions,
  });
};

const buildCourseReport = async ({ courseId, user }) => {
  if (!mongoose.isValidObjectId(courseId)) {
    return { error: { status: 400, message: "Invalid course id" } };
  }
  const course = await Course.findById(courseId);
  if (!course) return { error: { status: 404, message: "Course not found" } };
  if (!canManageCourse(user, course)) {
    return { error: { status: 403, message: "Only instructor or assigned teacher can view course report" } };
  }

  const [enrolled, assessments, videos, videoAgg] = await Promise.all([
    Enrollment.find({ course: courseId }).populate("student", "name email"),
    Assessment.find({ course: courseId }),
    Content.find({ course: courseId, type: "video" }).select("_id"),
    VideoProgress.aggregate([
      { $match: { course: new mongoose.Types.ObjectId(courseId) } },
      { $group: { _id: "$student", viewedVideos: { $sum: 1 } } },
    ]),
  ]);

  const assessmentIds = assessments.map((a) => a._id);
  const assessmentMaxScoreMap = new Map(
    assessments.map((assessment) => [assessment._id.toString(), assessment.maxScore])
  );
  const submissions = assessmentIds.length
    ? await Submission.find({ assessment: { $in: assessmentIds } })
    : [];
  const videoMap = new Map(videoAgg.map((row) => [row._id.toString(), row.viewedVideos]));
  const totalVideos = videos.length;

  const byStudent = enrolled.map((entry) => {
    const studentSubs = submissions.filter((s) => s.student.toString() === entry.student._id.toString());
    const pending = Math.max(assessments.length - studentSubs.length, 0);
    const viewedVideos = videoMap.get(entry.student._id.toString()) || 0;
    const videoCompletionPercent = totalVideos
      ? Number(((viewedVideos / totalVideos) * 100).toFixed(2))
      : 0;
    return {
      student: entry.student,
      submitted: studentSubs.length,
      pending,
      inactive: studentSubs.length === 0,
      viewedVideos,
      totalVideos,
      videoCompletionPercent,
    };
  });

  const totalExpectedSubmissions = enrolled.length * assessments.length;
  const submissionRate = totalExpectedSubmissions
    ? Number(((submissions.length / totalExpectedSubmissions) * 100).toFixed(2))
    : 0;
  const averageScore = calculateAveragePerformancePercent(
    submissions.map((item) => ({
      score: item.score,
      maxScore: assessmentMaxScoreMap.get(item.assessment.toString()),
    }))
  );
  const lateSubmissions = submissions.filter((item) => item.status === "late").length;
  const inactiveStudents = byStudent.filter((item) => item.inactive).length;
  const atRiskStudents = byStudent.filter(
    (item) => item.pending > 0 && item.videoCompletionPercent < 50
  ).length;

  return {
    course,
    totalStudents: enrolled.length,
    totalAssessments: assessments.length,
    totalVideos,
    submissionRate,
    averageScore,
    lateSubmissions,
    inactiveStudents,
    atRiskStudents,
    studentStatus: byStudent,
  };
};

export const courseReport = async (req, res) => {
  const { courseId } = req.params;
  const report = await buildCourseReport({ courseId, user: req.user });
  if (report.error) {
    return res.status(report.error.status).json({ message: report.error.message });
  }

  const { course, ...reportPayload } = report;
  return res.json(reportPayload);
};

export const shareCourseReportToInstructors = async (req, res) => {
  const { courseId } = req.params;
  const report = await buildCourseReport({ courseId, user: req.user });
  if (report.error) {
    return res.status(report.error.status).json({ message: report.error.message });
  }

  const instructors = await User.find({ role: "instructor", _id: { $ne: req.user._id } }).select("_id");
  if (!instructors.length) {
    return res.json({ message: "No instructors available to receive report", sent: 0 });
  }

  const title = `Course Report Shared: ${report.course.title}`;
  const message = [
    `Shared by ${req.user.name} (${req.user.role})`,
    `Students: ${report.totalStudents}`,
    `Submission Rate: ${report.submissionRate}%`,
    `At-Risk Students: ${report.atRiskStudents}`,
  ].join(" | ");

  const docs = instructors.map((ins) => ({
    user: ins._id,
    title,
    message,
    type: "report",
  }));
  await Notification.insertMany(docs);

  return res.json({ message: "Report shared with instructors", sent: docs.length });
};

export const dashboardSummary = async (_req, res) => {
  const [students, teachers, instructors, assessments, submissions, courses, contents, enrollments] = await Promise.all([
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "teacher" }),
    User.countDocuments({ role: "instructor" }),
    Assessment.countDocuments(),
    Submission.countDocuments(),
    Course.countDocuments(),
    Content.countDocuments(),
    Enrollment.countDocuments(),
  ]);

  res.json({ students, teachers, instructors, assessments, submissions, courses, contents, enrollments });
};

export const dashboardDetails = async (_req, res) => {
  const [students, teachers, instructors, courses, contents, assessments, submissions] = await Promise.all([
    User.find({ role: "student" }).select("name email createdAt").sort({ createdAt: -1 }).limit(100),
    User.find({ role: "teacher" }).select("name email createdAt").sort({ createdAt: -1 }).limit(100),
    User.find({ role: "instructor" }).select("name email createdAt").sort({ createdAt: -1 }).limit(100),
    Course.find().select("title description createdAt").sort({ createdAt: -1 }).limit(100),
    Content.find().select("title type resourceUrl createdAt").sort({ createdAt: -1 }).limit(100),
    Assessment.find().select("title dueDate maxScore createdAt").sort({ createdAt: -1 }).limit(100),
    Submission.find()
      .select("status score submittedAt createdAt")
      .populate("student", "name email")
      .populate("assessment", "title")
      .sort({ createdAt: -1 })
      .limit(100),
  ]);

  res.json({
    students,
    teachers,
    instructors,
    courses,
    contents,
    assessments,
    submissions,
  });
};
