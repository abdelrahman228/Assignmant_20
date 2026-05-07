import { type NextFunction, type Request, type Response, Router } from "express";
import { authentication, validation } from "../../middleware";
import { cloudFileUpload, fileFieldValidation } from "../../common/utils/multer";
import { successResponse } from "../../common/response";
import * as validators from "./comment.validation"
import { commentService } from "./comment.service";
import { CreateCommentParamsDto, CreateReplyOnCommentParamsDto, DeleteCommentParamsDto, ReactCommentParamsDto, ReactCommentQueryDto, UpdateCommentBodyDto, UpdateCommentParamsDto } from "./comment.dto";
import { IComment } from "../../common/interfaces";
const router = Router({ mergeParams: true });


router.post(
    "/",
    authentication(),
    cloudFileUpload({ validation: fileFieldValidation.image }).array("attachments", 2),
    validation(validators.createComment),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await commentService.createComment(req.params as CreateCommentParamsDto, { ...req.body, files: req.files }, req.user)
        return successResponse<IComment>({ res, status: 201, data })
    }
)

router.post(
    "/:commentId/reply",
    authentication(),
    cloudFileUpload({ validation: fileFieldValidation.image }).array("attachments", 2),
    validation(validators.replyOnComment),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await commentService.replyOnComment(req.params as CreateReplyOnCommentParamsDto, { ...req.body, files: req.files }, req.user)
        return successResponse<IComment>({ res, status: 201, data })
    }
)

/**** */

// Update comment
router.patch(
    "/:commentId",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await commentService.updateComment(req.params as UpdateCommentParamsDto, req.body as UpdateCommentBodyDto, req.user);
        return successResponse({ res, status: 200, data });
    }
);

//React on comment
router.patch(
    "/:commentId/react",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await commentService.reactComment(req.params as ReactCommentParamsDto, req.query as ReactCommentQueryDto, req.user);
        return successResponse({ res, status: 200, data });
    }
);

//Soft delete
router.delete(
    "/:commentId",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        await commentService.softDeleteComment(req.params as DeleteCommentParamsDto,req.user);
        return successResponse({ res, status: 200, data: "Comment deactivated successfully" });
    }
);

//Hard delete
router.delete(
    "/:commentId/hard-delete",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        await commentService.hardDeleteComment(req.params as DeleteCommentParamsDto,req.user);
        return successResponse({ res, status: 200, data: "Comment permanently deleted" });
    }
);

/****** */

export default router;