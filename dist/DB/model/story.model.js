"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StoryModel = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("../../common/enums");
const storySchema = new mongoose_1.Schema({
    content: { type: String },
    attachments: { type: [String] },
    expiresAt: {
        type: Date,
        default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
        index: { expireAfterSeconds: 0 }
    },
    views: [{
            viewedBy: { type: mongoose_1.Types.ObjectId, ref: "User", required: true },
            viewedAt: { type: Date, default: Date.now }
        }],
    availability: {
        type: Number,
        enum: enums_1.AvailabilityEnum,
        default: enums_1.AvailabilityEnum.PUBLIC
    },
    createdBy: { type: mongoose_1.Types.ObjectId, ref: "User", required: true },
    deletedAt: { type: Date },
}, {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strict: true,
    collection: "SOCIAL_APP_STORIES"
});
storySchema.pre(["findOne", "find", "countDocuments"], function () {
    const query = this.getQuery();
    if (query.paranoid === false) {
        const { paranoid, ...rest } = query;
        this.setQuery({ ...rest });
    }
    else {
        this.setQuery({ ...query, deletedAt: { $exists: false } });
    }
});
storySchema.pre(["deleteOne", "findOneAndDelete"], function () {
    const query = this.getQuery();
    if (query.force === true) {
        const { force, ...rest } = query;
        this.setQuery({ ...rest });
    }
    else {
        this.setQuery({ deletedAt: { $exists: true }, ...query });
    }
});
exports.StoryModel = mongoose_1.models.Story || (0, mongoose_1.model)('Story', storySchema);
