const { z } = require("zod");

const classSchema = z
    .object({
        name: z.string().trim().min(1, "Class name is required"),
        academic_year: z.string().trim().min(1, "Academic year is required"),
        form_teacher_id: z.number().int().positive().nullable().optional(),
    })
    .strict();

module.exports = { classSchema };