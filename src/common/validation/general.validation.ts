import { Types } from "mongoose";
import { z } from "zod";

export const generalValidationFields = {
    id:z.string().refine((val) => {return Types.ObjectId.isValid(val)}, "Invalid ObjectId"),
    email: z.email(),
    phone: z.string().regex((/^(02|2|\+2)?01[0-25]\d{8}$/)),
    otp: z.string().regex((/^\d{6}$/)),
    password: z.string().regex(/^(?=.*[a-z]){1,}(?=.*[A-Z]){1,}(?=.*\d){1,}(?=.*\w){1,}[\w\w\d].{8,25}$/, { error: "weak password" }),
    username: z.string({ error: "username is mandatory" }).min(2, { error: "min is 2 characters" }).max(25, { error: "max is 25 characters" }),
    confirmPassword: z.string(),
    file:function(mimeType: string[]) {
        return z.strictObject({
            fieldname: z.string(),
            originalname: z.string(),
            encoding: z.string(),
            mimetype: z.enum(mimeType),
            buffer: z.any().optional(),
            path: z.string().optional(),
            size: z.number()
        }).superRefine((args, ctx) => {
            if (!args.path && !args.buffer) {
                ctx.addIssue({
                    code: "custom",
                    message: "Buffer is required",
                    path: ["buffer"]
                });
            }
        })
    }

}

export const paginationValidationSchema = {
    query: z.strictObject({
        page:z.coerce.number().optional(),
        size:z.coerce.number().optional(),
        search: z.string().optional(),

    })
}

export type paginateDto = z.infer<typeof paginationValidationSchema.query>
