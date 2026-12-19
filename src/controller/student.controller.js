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

const getStudents = async (req, res) => res.json({ students: await getStudentsService(req) });
const getEnrollments = async (req, res) => res.json({ enrollments: await getEnrollmentsService(req) });
const getStudentSubjects = async (req, res) => res.json({ subjects: await getStudentSubjectsService(req) });
const getAvailableSubjects = async (req, res) =>
  res.json({ subjects: await getAvailableSubjectsService(req) });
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
