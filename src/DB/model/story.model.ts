import { model, models, Schema, Types } from "mongoose";
import { IStory } from "../../common/interfaces";
import { AvailabilityEnum } from "../../common/enums";

const storySchema = new Schema<IStory>({
    content: { type: String },
    attachments: { type: [String] },
    
    expiresAt: {
        type: Date,
        default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 ساعة
        index: { expireAfterSeconds: 0 }
    },

    views: [{
        viewedBy: { type: Types.ObjectId, ref: "User", required: true },
        viewedAt: { type: Date, default: Date.now }
    }],

    availability: {
        type: Number,
        enum: AvailabilityEnum,
        default: AvailabilityEnum.PUBLIC
    },

    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    deletedAt: { type: Date },

}, {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strict: true,
    collection: "SOCIAL_APP_STORIES"
});

storySchema.pre(["findOne", "find", "countDocuments"], function () {
    const query = this.getQuery()
    if (query.paranoid === false) {
        const { paranoid, ...rest } = query
        this.setQuery({ ...rest })
    } else {
        this.setQuery({ ...query, deletedAt: { $exists: false } })
    }
})

storySchema.pre(["deleteOne", "findOneAndDelete"], function () {
    const query = this.getQuery()
    if (query.force === true) {
        const { force, ...rest } = query
        this.setQuery({ ...rest })
    } else {
        this.setQuery({ deletedAt: { $exists: true }, ...query })
    }
})

export const StoryModel = models.Story || model<IStory>('Story', storySchema);