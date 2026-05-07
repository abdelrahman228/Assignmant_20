// user.validation.ts
import { z } from "zod";
import { generalValidationFields } from "../../common/validation";
import { GenderEnum } from "../../common/enums";

export const updateProfile = {
    body: z.strictObject({
        username: generalValidationFields.username.optional(),
        phone: generalValidationFields.phone.optional(),
        gender: z.enum([GenderEnum[GenderEnum.MALE], GenderEnum[GenderEnum.FEMALE]]).optional(),
        DOB: z.coerce.date().max(new Date()).optional(),
        password: z.strictObject({
            oldPassword: generalValidationFields.password,
            newPassword: generalValidationFields.password,
            confirmPassword: generalValidationFields.confirmPassword
        })
            .refine(data => data.newPassword === data.confirmPassword, {
                error: "Passwords do not match"
            })
            .optional()
    })
}