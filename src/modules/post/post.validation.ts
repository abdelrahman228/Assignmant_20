import { z } from "zod"
import { AvailabilityEnum, ReactEnum } from "../../common/enums"
import { Types } from "mongoose";
import { generalValidationFields } from "../../common/validation";
import { fileFieldValidation } from "../../common/utils/multer";

export const createPost = {
    body: z.strictObject({
        content: z.string().optional(),
        files: z.array(generalValidationFields.file(fileFieldValidation.image)).optional(),
        tags: z.array(z.string()).optional(),
        availability: z.coerce.number().default(AvailabilityEnum.PUBLIC)
    }).superRefine((args, ctx) => {
        if (!args.files?.length && !args.content) {
            ctx.addIssue({
                code: "custom",
                path: ["content"],
                message: "content is required"
            });
        }

        if (args.tags?.length) {
            const uniqueTags = [...new Set(args.tags)]
            if (uniqueTags.length != args.tags.length) {
                ctx.addIssue({
                    code: "custom",
                    path: ["tags"],
                    message: "Duplicate tags"
                });
            }

            for (const tag of args.tags) {
                if (!Types.ObjectId.isValid(tag)) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["tags"],
                        message: `Invalid taged ObjectId: ${tag}`
                    });
                }
            }
        }

    })
}
export const updatePost = {
    params: z.strictObject({
        postId:generalValidationFields.id
    }),
    body: z.strictObject({
        content: z.string().optional(),
        removeFiles: z.array(z.string()).optional(),
        removeTags: z.array(z.string()).optional(),
        files: z.array(generalValidationFields.file(fileFieldValidation.image)).optional(),
        tags: z.array(generalValidationFields.id).optional(),
        availability: z.coerce.number().optional()
    }).superRefine((args, ctx) => {
        if (!Object.values(args)?.length) {
            ctx.addIssue({
                code: "custom",
                message: "Insert data to update"
            });
        }

        if (args.tags?.length) {
            const uniqueTags = [...new Set(args.tags)]
            if (uniqueTags.length != args.tags.length) {
                ctx.addIssue({
                    code: "custom",
                    path: ["tags"],
                    message: "Duplicate tags"
                });
            }

           
        }

    })
}
export const reactPost = {
    params: z.strictObject({
        postId:generalValidationFields.id
    }),
    query: z.strictObject({
        react:z.coerce.number().refine(
            val => val === 0 || Object.values(ReactEnum).includes(val),"Invalid react type"
        ).optional()
    })

}
/** */
export const getPost = {
  params: z.strictObject({
    postId: generalValidationFields.id
  })
};

export const deletePost = {
  params: z.strictObject({
    postId: generalValidationFields.id
  })
};

export const restorePost = {
  params: z.strictObject({
    postId: generalValidationFields.id
  })
};
/**** */