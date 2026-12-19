const {
  createStudent: createStudentService,
  enrollStudent: enrollStudentService,
  getStudents: getStudentsService,
  getEnrollments: getEnrollmentsService,
  getStudentSubjects: getStudentSubjectsService,
  getAvailableSubjects: getAvailableSubjectsService,
  enrollSubject: enrollSubjectService,
} = require("../service/student.service");

const createStudent = async (req, res) => {
  const student = await createStudentService(req);
  res.status(201).json({ student });
};

const enrollStudent = async (req, res) => {
  const enrollment = await enrollStudentService(req);
  res.status(201).json({ enrollment });
};

const getStudents = async (req, res) => {
  const { rows: students, pagination } = await getStudentsService(req);
  res.json({ students, pagination });
};
const getEnrollments = async (req, res) => {
  const { rows: enrollments, pagination } = await getEnrollmentsService(req);
  res.json({ enrollments, pagination });
};
const getStudentSubjects = async (req, res) => {
  const { rows: subjects, pagination } = await getStudentSubjectsService(req);
  res.json({ subjects, pagination });
};
const getAvailableSubjects = async (req, res) => {
  const { rows: subjects, pagination } = await getAvailableSubjectsService(req);
  res.json({ subjects, pagination });
};
const enrollSubject = async (req, res) => {
  await enrollSubjectService(req);
  res.status(204).end();
};

module.exports = {
  createStudent,
  enrollStudent,
  getStudents,
  getEnrollments,
  getStudentSubjects,
  getAvailableSubjects,
  enrollSubject,
};
