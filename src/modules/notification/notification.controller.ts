import { type NextFunction, type Request, type Response, Router } from "express";
import { successResponse } from "../../common/response";
import notificationService from "./notification.service";
import { authentication } from "../../middleware";
import { Types } from "mongoose";
import { BadRequestException } from "../../common/exceptions";

const router = Router();

router.get("/",
    authentication(),
    async (req: Request, res: Response, next: NextFunction) => {
        const page = Number(req.query.page) || 1
        const limit = Number(req.query.limit) || 10
        const data = await notificationService.getMyNotifications(
            req.user._id,
            { page, limit }
        )
        return successResponse({ res, data })
    }
)

router.patch("/read-all",
    authentication(),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await notificationService.markAllAsRead(req.user._id)
        return successResponse({ res, data })
    }
)

router.patch("/:notificationId/read",
    authentication(),
    async (req: Request, res: Response, next: NextFunction) => {
        const { notificationId } = req.params as { notificationId: string }
        if (!Types.ObjectId.isValid(notificationId)) {
            throw new BadRequestException("Invalid notificationId format")
        }
        const data = await notificationService.markAsRead(
            new Types.ObjectId(notificationId),
            req.user._id
        )
        return successResponse({ res, data })
    }
)

export default router;