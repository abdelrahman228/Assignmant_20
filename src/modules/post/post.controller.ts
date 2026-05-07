import { type NextFunction, type Request, type Response, Router } from "express";
import { authentication, validation } from "../../middleware";
import { cloudFileUpload, fileFieldValidation } from "../../common/utils/multer";
import { successResponse } from "../../common/response";
import * as validators from "./post.validation"
import { postService } from "./post.service";
import { paginateDto, paginationValidationSchema } from "../../common/validation";
import { DeletePostParamsDto, GetPostParamsDto, ReactPostParamsDto, ReactPostQueryDto, RestorePostParamsDto, UpdatePostBodyDto, UpdatePostParamsDto } from "./post.dto";
import { CommentRouter } from "../comment";
const router = Router();
router.use('/:postId/comments', CommentRouter)


router.get(
    "/",
    authentication(),
    validation(paginationValidationSchema),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.postList(req.query as paginateDto, req.user)
        return successResponse({ res, status: 200, data })
    }
)
router.post(
    "/",
    authentication(),
    cloudFileUpload({ validation: fileFieldValidation.image }).array("attachments", 2),
    validation(validators.createPost),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.createPost({ ...req.body, files: req.files }, req.user)
        return successResponse({ res, status: 201, data })
    }
)

router.patch(
    "/:postId",
    authentication(),
    cloudFileUpload({ validation: fileFieldValidation.image }).array("attachments", 2),
    validation(validators.updatePost),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.updatePost(req.params as UpdatePostParamsDto, req.body as UpdatePostBodyDto, req.user)
        return successResponse({ res, status: 200, data })
    }
)
router.patch(
    "/:postId/react",
    authentication(),
    validation(validators.reactPost),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.reactPost(req.params as ReactPostParamsDto, req.query as unknown as ReactPostQueryDto, req.user)
        return successResponse({ res, status: 200, data })
    }
)
/**** */
router.get(
        "/:postId",
        authentication(),
        async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
            const data = await postService.getPost(req.params as GetPostParamsDto, req.user);
            return successResponse({ res, status: 200, data });
        }
    );

// Soft delete post
router.delete(
    "/:postId",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        await postService.softDeletePost(req.params as DeletePostParamsDto, req.user);
        return successResponse({ res, status: 200, data: "Post deactivated successfully" });
    }
);

//Restore
router.patch(
    "/:postId/restore",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await postService.restorePost(req.params as RestorePostParamsDto, req.user);
        return successResponse({ res, status: 200, data });
    }
);

//Hard delete
router.delete(
    "/:postId/hard-delete",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        await postService.hardDeletePost(req.params as DeletePostParamsDto, req.user);
        return successResponse({ res, status: 200, data: "Post permanently deleted" });
    }
);

/**** */



export default router;