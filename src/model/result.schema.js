const { z } = require("zod");

const resultSchema = z
    .object({
        enrollment_id: z.number().int().positive(),
        subject_id: z.number().int().positive(),
        term: z.enum(['first', 'second', 'third']),
        assignment_score: z.number().min(0).max(20).default(0),
        test_score: z.number().min(0).max(20).default(0),
        exam_score: z.number().min(0).max(60).default(0),
        total_score: z.number().min(0).max(100).optional(),
        grade: z.enum(['A', 'B', 'C', 'D', 'E', 'F']).optional(),
        remarks: z.string().trim().max(255).nullable().optional(),
        recorded_by: z.number().int().positive().nullable().optional(),
    })
    .strict();

module.exports = { resultSchema };