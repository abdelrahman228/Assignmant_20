import { z } from "zod"
import { createStory, storyParams } from "./story.validation"

export type CreateStoryBodyDto = z.infer<typeof createStory.body>
export type CreateStoryParamsDto = z.infer<typeof storyParams.params>