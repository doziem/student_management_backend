const { z } = require("zod");

const subjectSchema = z
    .object({
        name: z.string().trim().min(1, "Subject name is required"),
        code: z.string().trim().min(1, "Subject code is required").transform((code) => code.toUpperCase()),
        term: z.enum(["first", "second", "third"], {})
    })
    .strict();

module.exports = { subjectSchema };