"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.storyParams = exports.createStory = void 0;
const zod_1 = require("zod");
const enums_1 = require("../../common/enums");
const validation_1 = require("../../common/validation");
const multer_1 = require("../../common/utils/multer");
exports.createStory = {
    body: zod_1.z.strictObject({
        content: zod_1.z.string().optional(),
        files: zod_1.z.array(validation_1.generalValidationFields.file(multer_1.fileFieldValidation.image)).optional(),
        availability: zod_1.z.coerce.number().default(enums_1.AvailabilityEnum.PUBLIC)
    }).superRefine((args, ctx) => {
        if (!args.files?.length && !args.content) {
            ctx.addIssue({
                code: "custom",
                path: ["content"],
                message: "content is required"
            });
        }
    })
};
exports.storyParams = {
    params: zod_1.z.strictObject({
        storyId: validation_1.generalValidationFields.id
    })
};
