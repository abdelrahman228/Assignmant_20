import { type NextFunction, type Request, type Response, Router } from "express";
import { successResponse } from "../../common/response";
import userService from "./user.service";
import { authentication, authorization, validation } from "../../middleware";
import { endpoint } from "./user.authorization";
import { StorageApproachEnum, TokenTypeEnum } from "../../common/enums";
import { cloudFileUpload, fileFieldValidation } from "../../common/utils/multer";
import { Types } from "mongoose";
import { BadRequestException } from "../../common/exceptions";
import { updateProfile } from "./user.validation";
const router = Router();

router.patch("/profile-image",
    authentication(),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.profileImage(req.body, req.user)
        return successResponse({ res, data })
    })

router.patch("/profile-cover-image",
    authentication(),
    cloudFileUpload({
        validation: fileFieldValidation.image,
        storageApproach: StorageApproachEnum.DISK
    }).array("attachments", 2),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.profileCoverImages(req.files as Express.Multer.File[], req.user)
        return successResponse({ res, data })
    })

router.get("/",
    authentication(),
    authorization(endpoint.profile),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.profile(req.user)
        return successResponse({ res, data })
    })

/** */
router.get("/:userId",
    authentication(),
    async (req: Request, res: Response, next: NextFunction) => {
        const userId = req.params.userId as string;

        if (!Types.ObjectId.isValid(userId)) {
            throw new BadRequestException("Invalid userId format");
        }

        const data = await userService.getProfile(userId);
        return successResponse({ res, data });
    }
);

router.patch("/update-profile",
    authentication(),
    validation(updateProfile),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.updateProfile(req.body, req.user);
        return successResponse({ res, data });
    }
);

router.delete("/soft-delete",
    authentication(),
    authorization(endpoint.softDelete),
    async (req: Request, res: Response, next: NextFunction) => {
        await userService.softDelete(req.user);
        return successResponse({ res, data: "Account deactivated successfully" });
    }
);

router.delete("/hard-delete/:userId",
    authentication(),
    authorization(endpoint.hardDelete),
    async (req: Request, res: Response, next: NextFunction) => {
        const userId = req.params.userId as string;
        if (!Types.ObjectId.isValid(userId)) {
            throw new BadRequestException("Invalid userId format");
        }
        await userService.hardDelete(new Types.ObjectId(userId));
        return successResponse({ res, data: "Account permanently deleted" });
    }
);
/** */
router.post("/rotate-token", authentication(TokenTypeEnum.REFRESH), async (req, res, next) => {
    const credentials = await userService.rotateToken(req.user, req.decoded as { jti: string, iat: number, sub: string }, `${req.protocol}://${req.host}`)
    return successResponse({ res, status: 201, data: { ...credentials } })
})

router.post("/logout", authentication(), async (req, res, next) => {
    const status = await userService.logout(req.body, req.user, req.decoded as { jti: string, iat: number, sub: string })
    return successResponse({ res, status })
})

router.delete("/",
    authentication(),
    async (req: Request, res: Response, next: NextFunction) => {
        const data = await userService.deleteprofile(req.user)
        return successResponse({ res, data })
    })

    

export default router;
