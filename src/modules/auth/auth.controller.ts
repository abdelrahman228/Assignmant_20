import type { Response, Request, NextFunction } from "express";
import { Router } from "express";
import authService from "./auth.service";
import { successResponse } from "../../common/response";
import * as validators from "./auth.validation";
import { validation } from "../../middleware";
import { ILoginResponse } from "./auth.entity";

const router = Router();

router.post(
    '/login',
    validation(validators.login),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await authService.login(req.body, `${req.protocol}://${req.host}`);
        return successResponse<ILoginResponse>({ res, data });
    });


router.post('/signup',
    validation(validators.signup),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {

        const data = await authService.signup(req.body);
        return successResponse<any>({ res, status: 201, data });
    });

router.patch(
    "/confirm-email",
    validation(validators.confirmEmail),
    async (req, res, next) => {

        await authService.confirmEmail(req.body)
        return successResponse({ res })
    })

router.patch(
    "/resend-confirm-email",
    validation(validators.resendConfirmEmail),
    async (req, res, next) => {

        await authService.reSendConfirmEmail(req.body)
        return successResponse({ res })
    })


router.post(
    "/request-forgot-password-code",
    validation(validators.resendConfirmEmail),
    async (req, res, next) => {

        await authService.requestForgotPasswordOTP(req.body)
        return successResponse({ res })
    })

router.patch(
    "/reset-forgot-password-code",
    validation(validators.resetForgotPasswordCode),
    async (req, res, next) => {

        await authService.resetForgotPasswordOtp(req.body)
        return successResponse({ res })
    })

router.post("/signup/gmail", async (req, res, next) => {
    const { status, Credentials } = await authService.signupWithGmail(req.body, `${req.protocol}://${req.host}`)
    return successResponse({ res, status, data: { Credentials } })
})
export default router;