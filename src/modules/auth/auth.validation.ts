import { z } from "zod";
import { generalValidationFields } from "../../common/validation";

export const resendConfirmEmail = {
    body: z.strictObject({
        email:generalValidationFields.email,
    })
}

export const confirmEmail = {
    body: resendConfirmEmail.body.safeExtend({
        otp:generalValidationFields.otp,
    })
}

export const resetForgotPasswordCode = {
    body: confirmEmail.body.safeExtend({
        Password: generalValidationFields.password,
        confirmPassword: generalValidationFields.confirmPassword
    }).refine((data)=>{
        return data.Password ===data.confirmPassword
    },{error:"Password Mismatch with confirmPassword"}),
}
export const login = {
    body: resendConfirmEmail.body.safeExtend({
        password: generalValidationFields.password,
        FCM:z.string().optional()
    })
}

export const signup = {
    body: login.body.safeExtend({
        username: generalValidationFields.username,
        phone: generalValidationFields.phone.optional(),
        confirmPassword: generalValidationFields.confirmPassword
    }).refine((date) => {
        return date.password === date.confirmPassword
    }, { error: "passwords mismatch with confirm password" }),

}
