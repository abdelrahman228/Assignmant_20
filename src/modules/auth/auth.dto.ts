import { z } from "zod";
import { confirmEmail, login, resendConfirmEmail, signup } from "./auth.validation";
// export interface LoginDto {
//     email: string;
//     password: string;
// }

export type LoginDto = z.infer<typeof login.body>
export type ConfirmEmailDto = z.infer<typeof confirmEmail.body>
export type ResendConfirmEmailDto = z.infer<typeof resendConfirmEmail.body>
export type SignUpDto = z.infer<typeof signup.body>

// export interface SignUpDto extends LoginDto {
//     username: string;
// }