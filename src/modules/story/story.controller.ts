import { type NextFunction, type Request, type Response, Router } from "express";
import { authentication, validation } from "../../middleware";
import { cloudFileUpload, fileFieldValidation } from "../../common/utils/multer";
import { successResponse } from "../../common/response";
import { storyService } from "./story.service";
import * as validators from "./story.validation";
import { CreateStoryBodyDto, CreateStoryParamsDto } from "./story.dto";


const router = Router();

router.post(
  "/",
  authentication(),
  cloudFileUpload({ validation: fileFieldValidation.image }).array("attachments", 5),
  validation(validators.createStory),
  async (
    req: Request<{}, {}, CreateStoryBodyDto>, 
    res: Response, 
    next: NextFunction
  ): Promise<Response> => {
    const data = await storyService.createStory(
      { ...req.body, files: req.files as Express.Multer.File[] },
      req.user
    );
    return successResponse({ res, status: 201, data });
  }
);



router.get(
    "/",
    authentication(),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await storyService.getStories(req.user);
        return successResponse({ res, status: 200, data });
    }
)

router.patch(
    "/:storyId/view",
    authentication(),
    validation(validators.storyParams),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await storyService.viewStory(req.params as CreateStoryParamsDto, req.user);
        return successResponse({ res, status: 200, data });
    }
)

router.get(
    "/:storyId/viewers",
    authentication(),
    validation(validators.storyParams),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        const data = await storyService.getStoryViewers(req.params as CreateStoryParamsDto, req.user);
        return successResponse({ res, status: 200, data });
    }
)

router.delete(
    "/:storyId",
    authentication(),
    validation(validators.storyParams),
    async (req: Request, res: Response, next: NextFunction): Promise<Response> => {
        await storyService.deleteStory(req.params as CreateStoryParamsDto, req.user);
        return successResponse({ res, status: 200, data: "Story deleted successfully" });
    }
)
export default router;