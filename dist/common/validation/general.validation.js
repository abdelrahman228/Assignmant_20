"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.paginationValidationSchema = exports.generalValidationFields = void 0;
const mongoose_1 = require("mongoose");
const zod_1 = require("zod");
exports.generalValidationFields = {
    id: zod_1.z.string().refine((val) => { return mongoose_1.Types.ObjectId.isValid(val); }, "Invalid ObjectId"),
    email: zod_1.z.email(),
    phone: zod_1.z.string().regex((/^(02|2|\+2)?01[0-25]\d{8}$/)),
    otp: zod_1.z.string().regex((/^\d{6}$/)),
    password: zod_1.z.string().regex(/^(?=.*[a-z]){1,}(?=.*[A-Z]){1,}(?=.*\d){1,}(?=.*\w){1,}[\w\w\d].{8,25}$/, { error: "weak password" }),
    username: zod_1.z.string({ error: "username is mandatory" }).min(2, { error: "min is 2 characters" }).max(25, { error: "max is 25 characters" }),
    confirmPassword: zod_1.z.string(),
    file: function (mimeType) {
        return zod_1.z.strictObject({
            fieldname: zod_1.z.string(),
            originalname: zod_1.z.string(),
            encoding: zod_1.z.string(),
            mimetype: zod_1.z.enum(mimeType),
            buffer: zod_1.z.any().optional(),
            path: zod_1.z.string().optional(),
            size: zod_1.z.number()
        }).superRefine((args, ctx) => {
            if (!args.path && !args.buffer) {
                ctx.addIssue({
                    code: "custom",
                    message: "Buffer is required",
                    path: ["buffer"]
                });
            }
        });
    }
};
exports.paginationValidationSchema = {
    query: zod_1.z.strictObject({
        page: zod_1.z.coerce.number().optional(),
        size: zod_1.z.coerce.number().optional(),
        search: zod_1.z.string().optional(),
    })
};
