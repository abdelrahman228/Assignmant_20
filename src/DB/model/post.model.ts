import { model, models, Schema, UpdateQuery } from "mongoose";
import { AvailabilityEnum } from "../../common/enums";
import { IPost } from "../../common/interfaces";
import { Types } from "mongoose";


const postSchema = new Schema<IPost>({

    folderId: { type: String, required: true },
    content: {
        type: String,
        required: function (this) {
            return !this.attachments?.length
        }
    },
    attachments: { type: [String] },
    availability: { type: Number, enum: AvailabilityEnum, default: AvailabilityEnum.PUBLIC },
    /** */
    likes: [{
        react: { type: Number, required: true },
        createdBy: { type: Types.ObjectId, ref: "User", required: true }
    }],//*** */
    tags: [{ type: Types.ObjectId, ref: "User" }],
    updatedBy: { type: Types.ObjectId, ref: "User" },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    deletedAt: { type: Date },
    restoredAt: { type: Date },

}, {
    timestamps: true,
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strict: true,
    collection: "SOCIAL_APP_POSTS"
});

//post._id => comment.postId
postSchema.virtual("comments", {
    localField: "_id",
    foreignField: "postId",
    ref: "Comment",
    justOne: true,
})

postSchema.pre(["findOne", "find", "countDocuments"], function () {
    console.log(this);
    console.log(this.getQuery());
    const query = this.getQuery()
    if (query.paranoid === false) {
        const { paranoid, ...rest } = query
        this.setQuery({ ...rest })
    } else {
        this.setQuery({ ...query, deletedAt: { $exists: false } })
    }
    console.log(this.getQuery());

})

postSchema.pre(["updateOne", "findOneAndUpdate"], function () {
    const update = this.getUpdate() as UpdateQuery<IPost>

    const directUpdate = update.$set ?? update
    
    if (directUpdate.deletedAt) {
        this.setUpdate({ ...update, $unset: { restoredAt: 1 } })
    }
    if (directUpdate.restoredAt) {
        this.setUpdate({ ...update, $unset: { deletedAt: 1 } })
        this.setQuery({ ...this.getQuery(), deletedAt: { $exists: true } })
    }
    
    const query = this.getQuery()
    if (query.paranoid === false) {
        const { paranoid, ...rest } = query
        this.setQuery({ ...rest })
    } else {
        this.setQuery({ deletedAt: { $exists: false }, ...query })
    }

})

postSchema.pre(["deleteOne", "findOneAndDelete"], function () {

    const query = this.getQuery()
    if (query.force === true) {
        const { force, ...rest } = query
        this.setQuery({ ...rest })
    } else {
        this.setQuery({ deletedAt: { $exists: true }, ...query })
    }
    console.log(this.getQuery());

})


export const PostModel = models.Post || model<IPost>('Post', postSchema);