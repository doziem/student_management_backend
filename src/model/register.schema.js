const { z } = require("zod");

const credentialsSchema = {
  email: z.string().trim().email("A valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
};

const teacherSchema = z
  .object({
    ...credentialsSchema,
    role: z.literal("teacher"),
    staff_no: z.string().trim().min(1, "Staff number is required"),
    first_name: z.string().trim().min(1, "First name is required"),
    last_name: z.string().trim().min(1, "Last name is required"),
    phone: z.string().trim().optional(),
    qualification: z.string().trim().optional(),
  })
  .strict();

const studentSchema = z
  .object({
    ...credentialsSchema,
    role: z.literal("student"),
    admission_no: z.string().trim().min(1, "Admission number is required"),
    first_name: z.string().trim().min(1, "First name is required"),
    last_name: z.string().trim().min(1, "Last name is required"),
    gender: z.enum(["male", "female", "others"]).optional(),
    date_of_birth: z.iso.date().optional(),
    guardian_name: z.string().trim().optional(),
    guardian_phone: z.string().trim().optional(),
    address: z.string().trim().optional(),
  })
  .strict();

const enrollmentSchema = z
  .object({
    class_id: z.number().int().positive(),
  })
  .strict();

const registrationSchema = z.discriminatedUnion("role", [
  teacherSchema,
  studentSchema,
]);

const loginSchema = z
  .object({
    email: credentialsSchema.email,
    password: z.string().min(8, "Password is required"),
  })
  .strict();

module.exports = {
  registrationSchema,
  teacherSchema,
  studentSchema,
  enrollmentSchema,
  loginSchema,
};
