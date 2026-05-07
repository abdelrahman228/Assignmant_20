import {z} from "zod"
import { createPost, deletePost, getPost, reactPost, restorePost, updatePost } from "./post.validation"

export type CreatePostBodyDto = z.infer<typeof createPost.body>
export type ReactPostQueryDto = z.infer<typeof reactPost.query>
export type ReactPostParamsDto = z.infer<typeof reactPost.params>
export type UpdatePostBodyDto = z.infer<typeof updatePost.body>
export type UpdatePostParamsDto = z.infer<typeof updatePost.params>
/*** */
export type GetPostParamsDto = z.infer<typeof getPost.params>;
export type DeletePostParamsDto = z.infer<typeof deletePost.params>;
export type RestorePostParamsDto = z.infer<typeof restorePost.params>;
/*** */