const { z } = require("zod");

const resultSchema = z
    .object({
        enrollment_id: z.number().int().positive(),
        subject_id: z.number().int().positive(),
        term: z.enum(['first', 'second', 'third']),
        exam_type: z.enum(['assignment', 'test', 'exam']),
        score: z.number().min(0).max(999.99),
        max_score: z.number().positive().max(999.99).default(100),
        remarks: z.string().trim().max(255).nullable().optional(),
        recorded_by: z.number().int().positive().nullable().optional(),
    })
    .refine((result) => result.score <= result.max_score, {
        message: 'Score cannot exceed max_score',
        path: ['score'],
    })
    .strict();

module.exports = { resultSchema };