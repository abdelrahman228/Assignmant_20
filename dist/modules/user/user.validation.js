"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateProfile = void 0;
const zod_1 = require("zod");
const validation_1 = require("../../common/validation");
const enums_1 = require("../../common/enums");
exports.updateProfile = {
    body: zod_1.z.strictObject({
        username: validation_1.generalValidationFields.username.optional(),
        phone: validation_1.generalValidationFields.phone.optional(),
        gender: zod_1.z.enum([enums_1.GenderEnum[enums_1.GenderEnum.MALE], enums_1.GenderEnum[enums_1.GenderEnum.FEMALE]]).optional(),
        DOB: zod_1.z.coerce.date().max(new Date()).optional(),
        password: zod_1.z.strictObject({
            oldPassword: validation_1.generalValidationFields.password,
            newPassword: validation_1.generalValidationFields.password,
            confirmPassword: validation_1.generalValidationFields.confirmPassword
        })
            .refine(data => data.newPassword === data.confirmPassword, {
            error: "Passwords do not match"
        })
            .optional()
    })
};
